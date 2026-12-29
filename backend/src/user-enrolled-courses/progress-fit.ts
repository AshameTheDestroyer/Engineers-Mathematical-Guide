import { MongoRepository, ObjectLiteral } from 'typeorm';
import { collectionOf, objectIds } from 'src/utils/collections';

type Repo = MongoRepository<ObjectLiteral>;
export type ModuleSize = { id: string; count: number; hasExam: boolean };
export type Position = {
  chapterNum?: number;
  lessonNum?: number;
  completedChapters?: string[];
  currentChapter?: string | null;
  exam?: { chapterId: string; lessonNum: number; result?: unknown } | null;
};
export type Standing = {
  chapterNum: number;
  lessonNum: number;
  completedChapters: string[];
  currentChapter: string | null;
  canDoExam: boolean;
  progress: number;
};

const isTaking = (position: Position, module: ModuleSize | undefined) =>
  module != null && module.hasExam && position.exam?.chapterId === module.id && !position.exam.result;

/** Progress stored before modules could move names only a place in the list. */
const anchored = (position: Position) => Array.isArray(position.completedChapters);

/** The modules a student finished and the one they are on. */
export function anchor(position: Position, modules: { id: string }[]) {
  if (anchored(position)) {
    return { completedChapters: [...position.completedChapters!], currentChapter: position.currentChapter ?? null };
  }
  const chapterNum = Math.max(1, position.chapterNum ?? 1);
  return {
    completedChapters: modules.slice(0, chapterNum - 1).map((m) => m.id),
    currentChapter: modules[chapterNum - 1]?.id ?? null,
  };
}

const firstOpen = (modules: ModuleSize[], completed: string[]) =>
  modules.find((m) => !completed.includes(m.id));

function standing(modules: ModuleSize[], done: string[], current: ModuleSize | undefined, lessonNum: number): Standing {
  const completed = modules.map((m) => m.id).filter((id) => done.includes(id));
  const total = modules.reduce((sum, m) => sum + m.count, 0);
  const finished =
    modules.filter((m) => completed.includes(m.id)).reduce((sum, m) => sum + m.count, 0) + lessonNum - 1;
  return {
    chapterNum: current ? modules.indexOf(current) + 1 : modules.length + 1,
    lessonNum,
    completedChapters: completed,
    currentChapter: current?.id ?? null,
    canDoExam: current != null && current.hasExam && lessonNum === current.count,
    progress: total > 0 ? Math.round((finished / total) * 100) : 0,
  };
}

/**
 * Where a student stands among the modules as they are now. A student who has begun
 * their current module stays in it; any other goes to the first module left to do.
 */
export function settle(position: Position, modules: ModuleSize[], lessonNum = position.lessonNum ?? 1): Standing {
  const { completedChapters, currentChapter } = anchor(position, modules);
  const current = modules.find((m) => m.id === currentChapter && !completedChapters.includes(m.id));
  const taking = isTaking(position, current);
  if (current && (taking || (position.lessonNum ?? 1) > 1)) {
    if (current.count === 0) return standing(modules, completedChapters, current, position.lessonNum ?? 1);
    return standing(modules, completedChapters, current, taking ? current.count : Math.max(1, Math.min(lessonNum, current.count)));
  }
  return standing(modules, completedChapters, firstOpen(modules, completedChapters), 1);
}

/** The standing after finishing the current step. */
export function advance(position: Position, modules: ModuleSize[]): Standing {
  const now = settle(position, modules);
  const current = modules.find((m) => m.id === now.currentChapter);
  if (!current) return now;
  if (now.lessonNum < current.count) return standing(modules, now.completedChapters, current, now.lessonNum + 1);
  const completed = [...now.completedChapters, current.id];
  let next = firstOpen(modules, completed);
  while (next && next.count === 0) {
    completed.push(next.id);
    next = firstOpen(modules, completed);
  }
  return standing(modules, completed, next, 1);
}

/** Whether the stored values already describe this standing. */
export function isSettled(position: Position, modules: ModuleSize[], next: Standing) {
  const before = anchor(position, modules);
  const current = modules.find((m) => m.id === next.currentChapter);
  return (
    (position.chapterNum ?? 1) === next.chapterNum &&
    (position.lessonNum ?? 1) === next.lessonNum &&
    before.currentChapter === next.currentChapter &&
    before.completedChapters.length === next.completedChapters.length &&
    before.completedChapters.every((id, i) => id === next.completedChapters[i]) &&
    (!isTaking(position, current) || position.exam!.lessonNum === next.lessonNum)
  );
}

/** The values to store for a standing. A running exam follows its module and ends when that module is gone. */
export function storedStanding(position: Position, modules: ModuleSize[], next: Standing): Record<string, unknown> {
  const current = modules.find((m) => m.id === next.currentChapter);
  if (isTaking(position, current)) return { ...next, 'exam.lessonNum': next.lessonNum };
  if (position.exam && !position.exam.result && !modules.some((m) => m.id === position.exam!.chapterId)) {
    return { ...next, exam: null };
  }
  return next;
}

/** Matches an enrollment only while its progress is still the one that was read. */
export const unchanged = (id: unknown, position: Position): any => ({
  _id: id,
  chapterNum: position.chapterNum ?? null,
  lessonNum: position.lessonNum ?? null,
});

/** The modules students can study, in their present order. */
export async function liveModules(repo: Repo, order: string[] = []): Promise<ModuleSize[]> {
  const docs = await collectionOf(repo, 'chapters').find({ _id: { $in: objectIds(order) } }).toArray();
  return order.flatMap((id) => {
    const doc = docs.find((candidate) => candidate._id.toHexString() === id);
    if (!doc || doc.draft === true) return [];
    const hasExam = (doc.quizDuration ?? 0) > 0 && (doc.quizQuestions ?? []).length > 0;
    return [{ id, hasExam, count: (doc.lessons ?? []).length + (hasExam ? 1 : 0) }];
  });
}

export function averageGrade(grades: Record<string, number> = {}) {
  const values = Object.values(grades);
  return values.length ? Number((values.reduce((a, b) => a + b, 0) / values.length).toFixed(2)) : 100;
}

/** Applies a change to a course's list of modules and keeps each student's progress on its modules. */
export async function changeModules<T>(repo: Repo, courseId: string, change: () => Promise<T>): Promise<T> {
  const courses = collectionOf(repo, 'courses');
  const enrollments = collectionOf(repo, 'users-enrolled-courses');
  const load = async () => {
    const course = await courses.findOne({ _id: { $in: objectIds([courseId]) } });
    return liveModules(repo, course?.chapters ?? []);
  };
  const before = await load();
  for (const enrollment of await enrollments.find({ courseId }).toArray()) {
    const position = enrollment as Position;
    if (!anchored(position)) {
      await enrollments.updateOne(unchanged(enrollment._id, position), { $set: anchor(position, before) });
    }
  }
  const result = await change();
  const after = await load();
  if (after.length === before.length && after.every((m, i) => m.id === before[i].id)) return result;
  const passed = collectionOf(repo, 'users-passed-courses');
  for (const enrollment of await enrollments.find({ courseId }).toArray()) {
    const position = enrollment as Position;
    if (!anchored(position)) continue;
    const next = settle(position, after);
    const update = await enrollments.updateOne(unchanged(enrollment._id, position), {
      $set: storedStanding(position, after, next),
    });
    // Removing the only module left finishes the course.
    if (update.modifiedCount > 0 && position.currentChapter && !next.currentChapter && after.length > 0) {
      const owner = { userId: enrollment.userId, courseId };
      if (!(await passed.findOne(owner))) {
        await passed.insertOne({ ...owner, grade: averageGrade(enrollment.grades), gradedDate: new Date(), certificateLink: '' });
      }
    }
  }
  return result;
}

export const isAnchored = anchored;

/** Keeps each student on the same lesson, or on the exam, after lesson `removed` (from 1) went. */
export async function followRemovedLesson(repo: Repo, chapterId: string, removed: number) {
  const courses = await collectionOf(repo, 'courses').find({ chapters: chapterId }).toArray();
  const enrollments = collectionOf(repo, 'users-enrolled-courses');
  for (const course of courses) {
    const modules = await liveModules(repo, course.chapters ?? []);
    const module = modules.find((m) => m.id === chapterId);
    if (!module || module.count === 0) continue;
    for (const enrollment of await enrollments.find({ courseId: course._id.toHexString() }).toArray()) {
      const position = enrollment as Position;
      if (anchor(position, modules).currentChapter !== chapterId) continue;
      const stored = enrollment.lessonNum ?? 1;
      const next = settle(position, modules, stored > removed ? stored - 1 : stored);
      if (!isSettled(position, modules, next)) {
        await enrollments.updateOne(unchanged(enrollment._id, position), { $set: storedStanding(position, modules, next) });
      }
    }
  }
}
