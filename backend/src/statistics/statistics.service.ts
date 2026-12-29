import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { MongoRepository } from 'typeorm';
import { Course } from 'src/course/entities/course.entity';
import { collectionOf, objectIds } from 'src/utils/collections';
import { toObjectId } from 'src/utils/object-id';
import { practiceProblems, solvedKey } from 'src/lesson/lesson-public';
import { liveModules, settle } from 'src/user-enrolled-courses/progress-fit';
import { ATTEMPTS, forgetAttempts, standingUnder } from 'src/user-enrolled-courses/retakes';
import { COUNTS, examKey } from './counts';

export type StatisticsQuery = { days?: unknown; minAttempts?: unknown; rows?: unknown };

const DAY = 86_400_000;
const whole = (value: unknown, fallback: number, max: number) => {
  const n = Number(value);
  return typeof value === 'string' && n >= 1 && Number.isInteger(n) ? Math.min(n, max) : fallback;
};
const byId = (docs: any[]) => new Map<string, any>(docs.map((doc) => [doc._id.toHexString(), doc]));
const time = (value: unknown) => {
  const t = value == null ? 0 : new Date(value as string).getTime();
  return Number.isFinite(t) ? t : 0;
};

/** When an enrollment was last active. Every study action updates `lastStudied`. */
export const lastActivity = (enrollment: any) =>
  time(enrollment.lastStudied) || time(enrollment.exam?.startedAt) || time(enrollment._id.getTimestamp?.());

@Injectable()
export class StatisticsService {
  constructor(@InjectRepository(Course) private repo: MongoRepository<Course>) {}

  private in(name: string) {
    return collectionOf(this.repo, name);
  }

  async forCourse(id: string, query: StatisticsQuery, now = Date.now()) {
    const course = await this.in('courses').findOne({ _id: toObjectId(id) });
    if (!course) throw new NotFoundException('There is No Document');
    const courseId = course._id.toHexString();
    const days = whole(query.days, 7, 3650);
    const minAttempts = whole(query.minAttempts, 5, 1_000_000);
    const rows = query.rows === '25' ? 25 : 10;

    const modules = await liveModules(this.repo, course.chapters ?? []);
    const load = async (name: string, ids: string[]) => byId(await this.in(name).find({ _id: { $in: objectIds(ids) } }).toArray());
    const chapters = await load('chapters', modules.map((m) => m.id));
    const all = [...chapters.values()];
    const lessons = await load('lessons', all.flatMap((c) => c.lessons ?? []));
    const questions = await load('questions', all.flatMap((c) => c.quizQuestions ?? []));
    const counts = new Map<string, any>((await this.in(COUNTS).find({ courseId }).toArray()).map((c: any) => [String(c._id), c]));

    // Walk the course as it is now, so that deleted items drop out.
    const items: any[] = [];
    const add = (key: string, chapterId: string, lessonId: string | null, question: unknown) => {
      const count = counts.get(key);
      if (!count || count.attempts < minAttempts) return;
      items.push({
        id: key, chapterId, module: chapters.get(chapterId).title, lesson: lessonId ? lessons.get(lessonId).title : null,
        question, attempts: count.attempts, misses: count.misses, rate: count.misses / count.attempts,
      });
    };
    for (const { id: chapterId } of modules) {
      const chapter = chapters.get(chapterId);
      for (const lessonId of chapter.lessons ?? []) {
        if (!lessons.has(lessonId)) continue;
        for (const problem of practiceProblems(lessons.get(lessonId))) add(solvedKey(lessonId, problem.id), chapterId, lessonId, problem.question);
      }
      for (const q of chapter.quizQuestions ?? []) if (questions.has(q)) add(examKey(q), chapterId, null, questions.get(q).question);
    }
    items.sort((a, b) => b.rate - a.rate || b.misses - a.misses);

    const enrollments = await this.in('users-enrolled-courses').find({ courseId }).toArray();
    const passed = await this.in('users-passed-courses').find({ courseId }).toArray();
    const finished = new Set<string>();
    const on = new Map<string, { total: number; idle: number }>();
    for (const enrollment of enrollments) {
      const { currentChapter, lessonNum } = settle(enrollment as any, modules);
      if (currentChapter == null) {
        if (modules.length) finished.add(enrollment.userId);
        continue;
      }
      const key = `${currentChapter}:${lessonNum}`;
      const step = on.get(key) ?? { total: 0, idle: 0 };
      step.total++;
      if (now - lastActivity(enrollment) >= days * DAY) step.idle++;
      on.set(key, step);
    }
    // Those who left after finishing still finished.
    const enrolled = new Set(enrollments.map((e) => e.userId));
    for (const { userId } of passed) if (!enrolled.has(userId)) finished.add(userId);

    const counted = (await this.in(ATTEMPTS).find({ courseId }).toArray())
      .filter((c: any) => chapters.has(c.chapterId) && standingUnder(chapters.get(c.chapterId), c, new Date(now)).blocked === 'limit')
      .filter((c: any) => {
        const mine = enrollments.find((e) => e.userId === c.userId);
        return !(mine?.exam?.counted && mine.exam.counted === c.open && !mine.exam.result && time(mine.exam.finishesAt) > now);
      });
    const users = await load('users', [...new Set<string>(counted.map((c) => c.userId))]);

    return {
      days, minAttempts, rows,
      mostMissed: items.slice(0, rows),
      finished: finished.size,
      enrolled: enrollments.length,
      modules: modules.map((m) => {
        const chapter = chapters.get(m.id);
        const ids: string[] = chapter.lessons ?? [];
        return {
          id: m.id,
          title: chapter.title,
          attemptLimit: chapter.attemptLimit ?? null,
          steps: Array.from({ length: m.count }, (_, i) => ({
            lessonNum: i + 1,
            lesson: i < ids.length ? (lessons.get(ids[i])?.title ?? { en: '', ar: '' }) : null,
            ...(on.get(`${m.id}:${i + 1}`) ?? { total: 0, idle: 0 }),
          })),
          blocked: counted.filter((c) => c.chapterId === m.id && users.has(c.userId)).map((c) => {
            const { name, surname, username } = users.get(c.userId);
            return { userId: c.userId, name: name ?? null, surname: surname ?? null, username, used: c.used };
          }),
        };
      }),
    };
  }

  /** Gives one blocked student a fresh set of attempts. History, reviews and XP stay. */
  async resetAttempts(id: string, chapterId: string, userId: string) {
    const { modules } = await this.forCourse(id, {});
    if (!modules.find((m) => m.id === chapterId)?.blocked.some((b) => b.userId === userId)) {
      throw new NotFoundException('This student is not blocked in this module');
    }
    await forgetAttempts(this.repo, { userId, chapterId });
    return true;
  }
}
