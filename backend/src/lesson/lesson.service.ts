import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { BaseService } from 'src/base/base.service';
import { QueryBuilderService, QueryOptions } from 'src/query-builder/query-builder.service';
import { DeepPartial, MongoRepository } from 'typeorm';
import { Lesson } from './entities/lesson.entity';
import { collectionOf, objectIds } from 'src/utils/collections';
import { toObjectId } from 'src/utils/object-id';
import {
  practiceProblems, isTyped,
  answersMatch, solvableProblems, solvedKey, solvedProblems, toAdminLesson, toPublicLesson, withProblemIds,
} from './lesson-public';
import { Entry, expectedOf, isRight, readEntry } from 'src/answers/answer-key';
import { UserEnrolledCourse } from 'src/user-enrolled-courses/entities/user-enrolled-course.entity';
import { followRemovedLesson, liveModules, settle } from 'src/user-enrolled-courses/progress-fit';
import { assertAddition, assertChapterChange, drafts, isAdmin, offeredCourses } from 'src/course/publish-gate';

@Injectable()
export class LessonService extends BaseService<Lesson> {
  constructor(
    @InjectRepository(Lesson) private lessonRepo: MongoRepository<Lesson>,
    private readonly lessonQueryBuilder: QueryBuilderService<Lesson>,
    @InjectRepository(UserEnrolledCourse) private enrolledRepo: MongoRepository<UserEnrolledCourse>,
  ) {
    super(lessonRepo,lessonQueryBuilder)
  }

  async createInChapter({ chapterId, ...createDto }: any) {
    createDto.practice = withProblemIds(createDto.practice);
    const chapter = chapterId ? toObjectId(chapterId) : undefined;
    if (chapter) {
      const current = await collectionOf(this.lessonRepo, 'chapters').findOne({ _id: chapter });
      createDto.sortNumber = (current?.lessons ?? []).length + 1;
      await assertAddition(this.lessonRepo, chapter.toHexString(), 'lessons', createDto);
    }
    const lesson = await super.create(createDto);
    if (chapter) {
      await collectionOf(this.lessonRepo, 'chapters').updateOne(
        { _id: chapter },
        { $addToSet: { lessons: lesson.id.toHexString() } },
      );
    }
    return toAdminLesson(lesson);
  }

  async findAdmin(id: string) {
    return toAdminLesson(await this.findOne(id));
  }

  async update(id: string, updateDto: DeepPartial<Lesson>): Promise<Lesson> {
    const lesson = await this.findOne(id);
    if (updateDto.practice !== undefined) updateDto.practice = withProblemIds(updateDto.practice as any, practiceProblems(lesson));
    await assertChapterChange(this.lessonRepo, 'lessons', lesson.id.toHexString(), updateDto);
    return toAdminLesson(await super.update(id, updateDto)) as Lesson;
  }

  async remove(id: string): Promise<boolean> {
    const lesson = await this.findOne(id);
    await assertChapterChange(this.lessonRepo, 'lessons', lesson.id.toHexString(), null);
    const key = lesson.id.toHexString();
    const chapters = await collectionOf(this.lessonRepo, 'chapters').find({ lessons: key }).toArray();
    await collectionOf(this.lessonRepo, 'chapters').updateMany({}, { $pull: { lessons: key } } as any);
    await collectionOf(this.lessonRepo, 'questions').updateMany({ lessonId: key }, { $set: { lessonId: null } });
    const removed = await super.remove(id);
    for (const chapter of chapters) {
      await followRemovedLesson(this.lessonRepo, chapter._id.toHexString(), chapter.lessons.indexOf(key) + 1);
    }
    return removed;
  }

  /** The modules of a course the caller may open. Without progress only the first is open. */
  private async openModules(courseId: string, order: string[], userId?: string): Promise<Set<string>> {
    const modules = await liveModules(this.lessonRepo, order);
    const first = new Set(modules.slice(0, 1).map((m) => m.id));
    if (!userId) return first;
    const enrollment = await this.enrolledRepo.findOneBy({ userId, courseId });
    if (enrollment) {
      const { completedChapters, currentChapter } = settle(enrollment, modules);
      return new Set([...completedChapters, ...(currentChapter ? [currentChapter] : [])]);
    }
    const passed = await collectionOf(this.lessonRepo, 'users-passed-courses').findOne({ userId, courseId });
    return passed ? new Set(modules.map((m) => m.id)) : first;
  }

  async findPage(options: QueryOptions<Lesson>, userId?: string) {
    const exclude = (await isAdmin(this.lessonRepo, userId)) ? [] : [...(await drafts(this.lessonRepo)).lessons];
    const page = await this.findAll({ ...options, exclude });
    return { ...page, data: await this.viewsFor(page.data, userId) };
  }

  private async assertUnlocked(chapterId: string, courseId: string, userId: string) {
    const course = await collectionOf(this.lessonRepo, 'courses').findOne({ _id: { $in: objectIds([courseId]) } });
    const chapters: string[] = course?.chapters ?? [];
    const index = chapters.indexOf(chapterId);
    if (index < 0 || (await offeredCourses(this.lessonRepo, [courseId])).size === 0) {
      throw new NotFoundException('There is No Document');
    }
    if (!(await this.openModules(courseId, chapters, userId)).has(chapterId)) {
      throw new ForbiddenException('Pass the exam of your current module to unlock this module');
    }
  }

  /** Public lessons, keeping only the title of those in modules the caller has not unlocked. */
  async viewsFor(lessons: Lesson[], userId?: string) {
    if (await isAdmin(this.lessonRepo, userId)) return lessons.map((lesson) => toPublicLesson(lesson));
    const ids = lessons.map((lesson) => lesson.id.toHexString());
    const chapters = await collectionOf(this.lessonRepo, 'chapters').find({ lessons: { $in: ids } }).toArray();
    const courses = await collectionOf(this.lessonRepo, 'courses')
      .find({ _id: { $in: objectIds([...new Set(chapters.map((c) => c.courseId as string))]) } })
      .toArray();
    const offered = await offeredCourses(this.lessonRepo, courses.map((c) => c._id.toHexString()));
    const hidden = new Set<string>(chapters.filter((c) => c.draft === true || !offered.has(c.courseId)).flatMap((c) => c.lessons ?? []));
    const locked = new Set<string>();
    for (const course of courses) {
      const order: string[] = course.chapters ?? [];
      const open = await this.openModules(course._id.toHexString(), order, userId);
      for (const chapter of chapters) {
        if (chapter.courseId === course._id.toHexString() && !open.has(chapter._id.toHexString())) {
          (chapter.lessons as string[]).forEach((id) => locked.add(id));
        }
      }
    }
    return lessons.filter((lesson) => !hidden.has(lesson.id.toHexString())).map((lesson) =>
      locked.has(lesson.id.toHexString())
        ? {
            id: lesson.id,
            title: lesson.title,
            type: lesson.type,
            sortNumber: lesson.sortNumber,
            duration: lesson.duration,
            content: { en: '', ar: '' },
            ready: false,
            locked: true,
          }
        : toPublicLesson(lesson),
    );
  }

  private async enrollmentFor(lesson: Lesson, userId: string) {
    const chapter = await collectionOf(this.lessonRepo, 'chapters').findOne({ lessons: lesson.id.toHexString() });
    return { chapter, enrollment: chapter && (await this.enrolledRepo.findOneBy({ userId, courseId: chapter.courseId })) };
  }

  private async assertNoDraft(chapter: Record<string, any> | null, userId: string) {
    if (chapter?.draft === true && !(await isAdmin(this.lessonRepo, userId))) throw new NotFoundException('There is No Document');
  }

  async practiceStatus(lessonId: string, userId: string) {
    const lesson = await this.findOne(lessonId);
    const { chapter, enrollment } = await this.enrollmentFor(lesson, userId);
    await this.assertNoDraft(chapter, userId);
    return { solved: solvedProblems(lesson, enrollment?.practicedLessons ?? []) };
  }

  async checkPractice(lessonId: string, userId: string, chosen: number[], problemId?: string, typed?: Entry) {
    const lesson = await this.findOne(lessonId);
    const { chapter, enrollment } = await this.enrollmentFor(lesson, userId);
    await this.assertNoDraft(chapter, userId);
    const problems = solvableProblems(lesson);
    const problem = problemId === undefined ? problems[0] : problems.find((p) => p.id === problemId);
    if (!problem) {
      throw new NotFoundException('This lesson has no such practice problem');
    }
    if (!chapter) throw new NotFoundException('There is No Document');
    if (!enrollment) throw new ForbiddenException('Enroll in this course first');

    await this.assertUnlocked(chapter._id.toHexString(), chapter.courseId, userId);

    const correct = problem.answer ?? [];
    let isCorrect = answersMatch(chosen, correct);
    if (isTyped(problem)) {
      if (readEntry(problem, typed) === null) {
        const [code, message] = problem.kind === 'expression'
          ? ['invalid-expression', 'Enter a valid mathematical expression.']
          : problem.kind === 'typed'
            ? ['invalid-number', 'Enter a whole number, a decimal or a fraction.']
            : ['invalid-grid', 'Fill every box with a whole number, a decimal or a fraction.'];
        throw new BadRequestException({ statusCode: 400, code, message });
      }
      isCorrect = isRight(problem, typed);
    }
    const solved = [...(enrollment.practicedLessons ?? [])];
    // Matches the lesson page, which waits for a correct answer.
    if (isCorrect) {
      const key = solvedKey(lesson.id.toHexString(), problem.id);
      solved.push(key);
      await this.enrolledRepo.updateOne({ _id: enrollment.id }, { $addToSet: { practicedLessons: key } } as any);
    }
    return {
      correct: isCorrect,
      correctOptions: correct,
      ...(isTyped(problem) ? { expected: expectedOf(problem) } : {}),
      explanation: problem.explanation ?? { en: '', ar: '' },
      solved: solvedProblems(lesson, solved),
    };
  }
}
