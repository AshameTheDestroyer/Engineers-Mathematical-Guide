import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ExamAttempt, UserEnrolledCourse } from './entities/user-enrolled-course.entity';
import { QueryBuilderService } from 'src/query-builder/query-builder.service';
import { BaseService } from 'src/base/base.service';
import { MongoRepository } from 'typeorm';
import { CourseService } from 'src/course/course.service';
import { Course } from 'src/course/entities/course.entity';
import { Chapter } from 'src/chapter/entities/chapter.entity';
import { Lesson } from 'src/lesson/entities/lesson.entity';
import { Question } from 'src/question/entities/question.entity';
import { UserPassedCourse } from 'src/user-passed-courses/entities/user-passed-course.entity';
import { correctOptions, gradeExam, sanitizeFor, shareFor } from 'src/question/exam-grading';
import { EntryKind, expectedOf, hasEntry } from 'src/answers/answer-key';
import { copyQuestion, ExamQuestion, publicCopy, shuffleChoices } from 'src/question/exam-copy';
import { drawQuestions, ExamHistory, noHistory, recordAttempt } from 'src/question/exam-draw';
import { hasSolvedAll, lessonHasTeachingContent } from 'src/lesson/lesson-public';
import { LastMonthActivitiesService } from 'src/last-month-activities/last-month-activities.service';
import { isObjectId } from 'src/utils/object-id';
import { ObjectId } from 'mongodb';
import { advance, averageGrade, isSettled, settle, storedStanding, unchanged } from './progress-fit';
import { attemptToken, countEnd, countStart, findCounted, hasRetakeRules, standingUnder, uncountStart } from './retakes';
import { countAnswer, examKey } from 'src/statistics/counts';
import { CompleteLessonDto, StartExamDto, UpdateExamDto } from './dto/progress.dto';

const GRACE_MS = 15_000;

type ChapterPlan = { id: string; chapter: Chapter; lessons: number; hasExam: boolean; count: number };

async function findOrdered<T extends { id: ObjectId }>(
  repo: MongoRepository<T>,
  ids: string[] = [],
): Promise<T[]> {
  const valid = ids.filter(isObjectId);
  if (valid.length === 0) return [];
  const docs = await repo.find({ where: { _id: { $in: valid.map((id) => new ObjectId(id)) } } as any });
  const byId = new Map(docs.map((doc) => [doc.id.toHexString(), doc]));
  return valid.map((id) => byId.get(id)).filter((doc): doc is T => doc != null);
}

/** Enrollment data leaves out the stored copy of exam questions, which holds their keys. */
function withoutCopy<T extends Partial<UserEnrolledCourse>>(enrollment: T): T {
  if (!enrollment.exam?.questions) return enrollment;
  const { questions, ...exam } = enrollment.exam;
  return { ...enrollment, exam };
}

@Injectable()
export class UserEnrolledCoursesService extends BaseService<UserEnrolledCourse> {
  constructor(
    @InjectRepository(UserEnrolledCourse) private userEnrolledCourseRepo: MongoRepository<UserEnrolledCourse>,
    private readonly userEnrolledCourse: QueryBuilderService<UserEnrolledCourse>,
    private readonly courseService: CourseService,
    @InjectRepository(Chapter) private chapterRepo: MongoRepository<Chapter>,
    @InjectRepository(Lesson) private lessonRepo: MongoRepository<Lesson>,
    @InjectRepository(Question) private questionRepo: MongoRepository<Question>,
    @InjectRepository(UserPassedCourse) private passedRepo: MongoRepository<UserPassedCourse>,
    private readonly activitiesService: LastMonthActivitiesService,
  ) {
    super(userEnrolledCourseRepo,userEnrolledCourse)
  }

  async findForUser(id : string) : Promise<(Partial<UserEnrolledCourse>&{course:Course}[])> {
    const coursesInfo : UserEnrolledCourse[] = await this.userEnrolledCourseRepo.find({where:{userId:String(id)}});
    const courses : (Partial<UserEnrolledCourse>&{course:Course})[] = [];
    for(const courseInfo of coursesInfo) {
      const course = await this.courseService.withoutDrafts(await this.courseService.findOne(courseInfo.courseId) as Course);
      await this.fit(courseInfo, await this.plan(courseInfo.courseId));
      const { examReviews, ...info } = courseInfo;
      courses.push({ ...withoutCopy(info), course });
    }
    return courses;
  }

  private async plan(courseId: string): Promise<ChapterPlan[]> {
    const course = await this.courseService.findOne(courseId);
    const chapters = (await findOrdered(this.chapterRepo, course.chapters ?? [])).filter((c) => c.draft !== true);
    const lessons = await findOrdered(this.lessonRepo, chapters.flatMap((c) => c.lessons ?? []));
    const known = new Set(lessons.map((l) => l.id.toHexString()));
    return chapters.map((chapter) => {
      const count = (chapter.lessons ?? []).filter((id) => known.has(id)).length;
      const hasExam = (chapter.quizDuration ?? 0) > 0 && (chapter.quizQuestions ?? []).length > 0;
      return { id: chapter.id.toHexString(), chapter, lessons: count, hasExam, count: count + (hasExam ? 1 : 0) };
    });
  }

  /** Stores and applies the standing that fits the course as it is now. */
  private async fit(enrollment: UserEnrolledCourse, plan: ChapterPlan[]): Promise<UserEnrolledCourse> {
    const next = settle(enrollment, plan);
    if (isSettled(enrollment, plan, next)) {
      enrollment.completedChapters = next.completedChapters;
      enrollment.currentChapter = next.currentChapter;
      return enrollment;
    }
    const changes = storedStanding(enrollment, plan, next);
    const result = await this.userEnrolledCourseRepo.updateOne(
      unchanged(enrollment.id, enrollment),
      { $set: changes },
    );
    if (result.modifiedCount === 0) return enrollment;
    Object.assign(enrollment, next);
    if ('exam' in changes) enrollment.exam = null;
    else if ('exam.lessonNum' in changes) enrollment.exam!.lessonNum = next.lessonNum;
    return enrollment;
  }

  private advance(enrollment: UserEnrolledCourse, plan: ChapterPlan[]) {
    return { ...advance(enrollment, plan), lastStudied: new Date() };
  }

  private async recordPassedCourse(enrollment: UserEnrolledCourse, grades: Record<string, number>) {
    const { userId, courseId } = enrollment;
    const grade = averageGrade(grades);
    if (await this.passedRepo.findOneBy({ userId, courseId })) return;
    await this.passedRepo.save({ userId, courseId, grade, gradedDate: new Date(), certificateLink: '' });
  }

  async completeLesson(enrollment: UserEnrolledCourse, dto: CompleteLessonDto) {
    const plan = await this.plan(enrollment.courseId);
    await this.fit(enrollment, plan);
    const current = plan.find((c) => c.id === enrollment.currentChapter);
    const lessonNum = enrollment.lessonNum ?? 1;
    if (current?.id !== dto.chapterId || lessonNum !== dto.lessonNum) {
      throw new ConflictException('This is not the current lesson');
    }
    if (lessonNum > current.lessons) {
      throw new ForbiddenException('Pass the exam to complete this chapter');
    }
    const lessonId = current.chapter.lessons?.[lessonNum - 1];
    const lesson = lessonId ? await this.lessonRepo.findOneBy({ _id: new ObjectId(lessonId) }) : null;
    if (!lesson || !lessonHasTeachingContent(lesson)) {
      throw new ForbiddenException('This lesson is not ready to study');
    }
    if (!hasSolvedAll(lesson, enrollment.practicedLessons ?? [])) {
      throw new ForbiddenException('Solve every practice problem before completing this lesson');
    }
    const changes = this.advance(enrollment, plan);
    const result = await this.userEnrolledCourseRepo.updateOne(
      unchanged(enrollment.id, enrollment),
      { $set: changes },
    );
    if (result.modifiedCount === 0) throw new ConflictException('Progress has already changed');
    if (changes.currentChapter == null) {
      await this.recordPassedCourse(enrollment, enrollment.grades ?? {});
    }
    return withoutCopy(await this.findOne(enrollment.id.toHexString()));
  }

  /** Only attempts that are not graded yet are in progress; graded ones live in examReviews. */
  private async findExamEnrollment(userId: string) {
    return await this.userEnrolledCourseRepo.findOneBy({ userId, exam: { $ne: null }, 'exam.result': null } as any);
  }

  private view(enrollment: UserEnrolledCourse, exam: ExamAttempt) {
    return {
      courseId: enrollment.courseId,
      ...exam,
      questions: (exam.questions ?? []).map(publicCopy),
      result: exam.result,
    };
  }

  private async historyOf({ examHistory, examReviews }: UserEnrolledCourse, chapterId: string): Promise<ExamHistory> {
    if (examHistory?.[chapterId]) return examHistory[chapterId];
    const earlier = examReviews?.[chapterId];
    return earlier ? recordAttempt(noHistory(), (await this.questionsOf(earlier)).map((q) => q.id)) : noHistory();
  }

  /** Attempts begun before copies existed asked the whole bank in its stored order. */
  private async questionsOf(exam: ExamAttempt): Promise<ExamQuestion[]> {
    if (exam.questions) return exam.questions;
    const chapter = await this.chapterRepo.findOneBy({ _id: new ObjectId(exam.chapterId) });
    const bank = await findOrdered(this.questionRepo, chapter?.quizQuestions ?? []);
    // Questions added to the bank since then sit after the ones it asked.
    return bank.slice(0, (exam.answers ?? []).length).map(copyQuestion);
  }

  private async keepCopy(enrollment: UserEnrolledCourse): Promise<ExamAttempt> {
    const exam = enrollment.exam!;
    if (exam.questions) return exam;
    const questions = await this.questionsOf(exam);
    if (questions.length > 0) {
      exam.questions = questions;
      await this.userEnrolledCourseRepo.updateOne(
        { _id: enrollment.id, 'exam.chapterId': exam.chapterId, 'exam.result': null } as any,
        { $set: { 'exam.questions': questions } },
      );
    }
    return exam;
  }

  private async reviewView(enrollment: UserEnrolledCourse, exam: ExamAttempt) {
    const chapter = await this.chapterRepo.findOneBy({ _id: new ObjectId(exam.chapterId) });
    const lessons = chapter ? await findOrdered(this.lessonRepo, chapter.lessons ?? []) : [];
    const copies = await this.questionsOf(exam);
    // A deleted lesson leaves its questions in the review without a link.
    const linked = copies.map((question) => {
      const index = lessons.findIndex((lesson) => lesson.id.toHexString() === question.lessonId);
      return index < 0 ? null : { lessonNum: index + 1, title: lessons[index].title };
    });
    const view = this.view(enrollment, {
      ...exam,
      // The exam follows the module's lessons, whose number may have changed.
      lessonNum: chapter ? lessons.length + 1 : exam.lessonNum,
      questions: copies,
    });
    return { ...view, questions: view.questions.map((question, i) => ({ ...question, lesson: linked[i] })) };
  }

  async findExam(userId: string) {
    const enrollment = await this.findExamEnrollment(userId);
    if (enrollment) await this.fit(enrollment, await this.plan(enrollment.courseId));
    return { exam: enrollment?.exam ? this.view(enrollment, await this.keepCopy(enrollment)) : null };
  }

  async findReview(userId: string, chapterId: string) {
    if (!isObjectId(chapterId)) return { exam: null };
    const key = `examReviews.${chapterId}`;
    const saved = await this.userEnrolledCourseRepo.findOneBy({ userId, [key]: { $exists: true } } as any);
    if (saved) return { exam: await this.reviewView(saved, saved.examReviews![chapterId]) };
    const legacy = await this.legacyAttempt(userId, chapterId);
    return { exam: legacy?.exam ? await this.reviewView(legacy, legacy.exam) : null };
  }

  async findAccess(userId: string, chapterId: string) {
    const now = new Date();
    const free = { ...standingUnder({}, null), now };
    if (!isObjectId(chapterId)) return free;
    const chapter = await this.chapterRepo.findOneBy({ _id: new ObjectId(chapterId) });
    if (!chapter || chapter.draft === true || !hasRetakeRules(chapter)) return free;
    const enrollment = await this.userEnrolledCourseRepo.findOneBy({ userId, courseId: chapter.courseId });
    if (!enrollment) return free;
    await this.fit(enrollment, await this.plan(enrollment.courseId));
    if (enrollment.currentChapter !== chapterId) return free;
    const standing = standingUnder(chapter, await findCounted(this.userEnrolledCourseRepo, { userId, chapterId }), now);
    // A running attempt can always be resumed, until its time is up.
    const exam = enrollment.exam;
    const running = exam?.chapterId === chapterId && !exam.result && new Date(exam.finishesAt).getTime() > now.getTime();
    return { ...standing, ...(running ? { blocked: null, retryAt: null } : {}), now };
  }

  async remove(id: string): Promise<boolean> {
    const enrollment = await this.findOne(id);
    await countEnd(this.userEnrolledCourseRepo, enrollment.userId, enrollment.exam);
    return await super.remove(id);
  }

  /** Older graded attempts stayed in the current exam slot. */
  private async legacyAttempt(userId: string, chapterId?: string) {
    return await this.userEnrolledCourseRepo.findOneBy({
      userId,
      'exam.result': { $ne: null },
      ...(chapterId ? { 'exam.chapterId': chapterId } : {}),
    } as any);
  }

  async startExam(userId: string, dto: StartExamDto) {
    const enrollment = await this.userEnrolledCourseRepo.findOneBy({ userId, courseId: dto.courseId });
    if (!enrollment) throw new ForbiddenException('Enroll in this course first');
    const plan = await this.plan(enrollment.courseId);
    await this.fit(enrollment, plan);
    const target = plan.find((c) => c.id === dto.chapterId);
    if (target && (await findOrdered(this.questionRepo, target.chapter.quizQuestions ?? [])).length === 0) {
      throw new ForbiddenException('This exam has no questions');
    }
    const existing = await this.findExamEnrollment(userId);
    if (existing?.exam) {
      if (existing.exam.chapterId === dto.chapterId) return this.view(existing, await this.keepCopy(existing));
      throw new ConflictException('Another exam is in progress');
    }
    const current = plan.find((c) => c.id === enrollment.currentChapter);
    if (current?.id !== dto.chapterId || !current.hasExam || (enrollment.lessonNum ?? 1) !== current.count) {
      throw new ForbiddenException('Finish the chapter lessons before taking this exam');
    }
    const bank = (await findOrdered(this.questionRepo, current.chapter.quizQuestions ?? [])).map((question) =>
      current.chapter.shuffleChoices === true ? shuffleChoices(question, copyQuestion(question)) : copyQuestion(question),
    );
    const questions = drawQuestions(
      bank,
      current.chapter.lessons ?? [],
      current.chapter.quizLength,
      await this.historyOf(enrollment, current.id),
    );
    const ruled = hasRetakeRules(current.chapter);
    const owner = { userId, chapterId: current.id };
    const counted = ruled ? await findCounted(this.userEnrolledCourseRepo, owner) : null;
    if (ruled) {
      const standing = standingUnder(current.chapter, counted);
      if (standing.blocked) {
        throw new ForbiddenException({
          statusCode: 403,
          code: standing.blocked === 'limit' ? 'no-attempts-left' : 'retake-wait',
          message: standing.blocked === 'limit' ? 'No attempts are left for this exam' : 'Wait before retaking this exam',
          access: { ...standing, now: new Date() },
        });
      }
    }
    const exam: ExamAttempt = {
      chapterId: current.id,
      lessonNum: current.count,
      startedAt: new Date(),
      finishesAt: new Date(Date.now() + current.chapter.quizDuration * 60_000),
      finalizedAt: null,
      questions,
      answers: questions.map((q) => sanitizeFor(q, null)),
      tab: 0,
      result: null,
      ...(ruled ? { counted: attemptToken() } : {}),
    };
    if (ruled && !(await countStart(this.userEnrolledCourseRepo, { ...owner, courseId: enrollment.courseId }, exam, counted))) {
      throw new ConflictException('Progress has already changed');
    }
    const { modifiedCount } = await this.userEnrolledCourseRepo.updateOne(unchanged(enrollment.id, enrollment), {
      $set: { exam, lastStudied: exam.startedAt, completedChapters: enrollment.completedChapters, currentChapter: current.id },
    });
    if (modifiedCount === 0) {
      if (ruled) await uncountStart(this.userEnrolledCourseRepo, userId, exam, counted);
      throw new ConflictException('Progress has already changed');
    }
    return this.view(enrollment, exam);
  }

  private async requireExam(userId: string) {
    const enrollment = await this.findExamEnrollment(userId);
    if (!enrollment?.exam) throw new NotFoundException('No exam is in progress');
    return { enrollment, exam: await this.keepCopy(enrollment) };
  }

  private async refuseEmptyExam(enrollment: UserEnrolledCourse): Promise<never> {
    await countEnd(this.userEnrolledCourseRepo, enrollment.userId, enrollment.exam);
    await this.userEnrolledCourseRepo.updateOne({ _id: enrollment.id }, { $set: { exam: null } });
    throw new ForbiddenException('This exam has no questions');
  }

  async updateExam(userId: string, dto: UpdateExamDto) {
    const { enrollment, exam } = await this.requireExam(userId);
    const changes: Record<string, unknown> = {};
    if (dto.tab !== undefined) changes['exam.tab'] = Math.min(dto.tab, Math.max(0, exam.answers.length - 1));
    const isOpen = !exam.finalizedAt && !exam.result;
    if (isOpen && (dto.answers !== undefined || dto.finalized)) {
      if (Date.now() > new Date(exam.finishesAt).getTime() + GRACE_MS) {
        throw new ForbiddenException('The exam time is over');
      }
      if (dto.answers !== undefined) {
        const questions = exam.questions ?? [];
        if (questions.length === 0) await this.refuseEmptyExam(enrollment);
        changes['exam.answers'] = questions.map((q, i) => sanitizeFor(q, dto.answers![i]));
      }
      if (dto.finalized) changes['exam.finalizedAt'] = new Date();
    }
    if (Object.keys(changes).length > 0) {
      const filter: any = { _id: enrollment.id, 'exam.chapterId': exam.chapterId };
      if (isOpen) filter['exam.finalizedAt'] = null;
      await this.userEnrolledCourseRepo.updateOne(filter, { $set: changes });
    }
    const updated = await this.requireExam(userId);
    return this.view(updated.enrollment, updated.exam);
  }

  async submitExam(userId: string) {
    if (!(await this.findExamEnrollment(userId))) {
      const graded = await this.legacyAttempt(userId);
      if (graded?.exam) return await this.reviewView(graded, graded.exam);
    }
    const { enrollment, exam } = await this.requireExam(userId);
    if (!exam.finalizedAt) throw new ConflictException('Finish the exam first');

    const plan = await this.plan(enrollment.courseId);
    await this.fit(enrollment, plan);
    const current = plan.find((c) => c.id === enrollment.currentChapter);
    if (current?.id !== exam.chapterId) throw new ConflictException('Progress has already changed');

    const questions = exam.questions ?? [];
    if (questions.length === 0 || (exam.answers ?? []).length === 0) await this.refuseEmptyExam(enrollment);
    const graded = gradeExam(questions, exam.answers);
    const result = {
      ...graded,
      XP: graded.passed ? graded.XP : 0,
      solutions: questions.map(correctOptions),
      ...(questions.some(hasEntry) ? {
        keys: questions.map((q, i) => hasEntry(q)
          ? { kind: q.kind as EntryKind, expected: expectedOf(q), correct: shareFor(q, exam.answers[i]) === 1 }
          : null),
      } : {}),
      explanations: questions.map((question) => question.explanation ?? { en: '', ar: '' }),
    };
    const reviewKey = `examReviews.${exam.chapterId}`;
    const changes: Record<string, unknown> = {
      'exam.result': result,
      lastStudied: new Date(),
      [reviewKey]: { ...exam, tab: 0, result },
      [`examHistory.${exam.chapterId}`]: recordAttempt(await this.historyOf(enrollment, exam.chapterId), questions.map((q) => q.id)),
    };
    let grades = enrollment.grades ?? {};
    let finishedCourse = false;
    if (result.passed) {
      grades = { ...grades, [exam.chapterId]: result.grade };
      const next = this.advance(enrollment, plan);
      Object.assign(changes, next, { grades });
      finishedCourse = next.currentChapter == null;
    }
    const update = await this.userEnrolledCourseRepo.updateOne(
      { _id: enrollment.id, 'exam.chapterId': exam.chapterId, 'exam.result': null } as any,
      { $set: changes },
    );
    if (update.modifiedCount === 0) {
      const latest = await this.requireExam(userId);
      return this.view(latest.enrollment, latest.exam);
    }
    await countEnd(this.userEnrolledCourseRepo, userId, exam, result.passed, true);
    // Partial credit is a miss too.
    await Promise.all(questions.map((q, i) => countAnswer(this.userEnrolledCourseRepo, enrollment.courseId, examKey(q.id), shareFor(q, exam.answers[i]) < 1)));
    if (result.passed) {
      const earned = await this.activitiesService.award(userId, exam.chapterId, graded.XP);
      if (earned !== result.XP) {
        result.XP = earned;
        await this.userEnrolledCourseRepo.updateOne(
          { _id: enrollment.id, 'exam.chapterId': exam.chapterId } as any,
          { $set: { 'exam.result.XP': earned, [`${reviewKey}.result.XP`]: earned } },
        );
      }
    }
    if (finishedCourse) await this.recordPassedCourse(enrollment, grades);
    return await this.reviewView(enrollment, { ...exam, result });
  }

  async endExam(userId: string) {
    const graded = await this.legacyAttempt(userId);
    if (graded?.exam && !graded.examReviews?.[graded.exam.chapterId]) {
      await this.userEnrolledCourseRepo.updateOne(
        { _id: graded.id },
        { $set: { [`examReviews.${graded.exam.chapterId}`]: { ...graded.exam, tab: 0 } } },
      );
    }
    // An attempt dropped after its time ran out still counts toward the next draw.
    const open = await this.findExamEnrollment(userId);
    // Leaving a counted attempt ends it, even before its time is up.
    await countEnd(this.userEnrolledCourseRepo, userId, open?.exam);
    if (open?.exam) {
      const ended = new Date(Math.min(Date.now(), new Date(open.exam.finishesAt).getTime() || Date.now()));
      await this.userEnrolledCourseRepo.updateOne({ _id: open.id }, { $set: { lastStudied: ended } });
    }
    if (open?.exam && Date.now() >= new Date(open.exam.finishesAt).getTime() - GRACE_MS) {
      const { chapterId } = open.exam;
      const ids = (await this.questionsOf(open.exam)).map((q) => q.id);
      await this.userEnrolledCourseRepo.updateOne(
        { _id: open.id },
        { $set: { [`examHistory.${chapterId}`]: recordAttempt(await this.historyOf(open, chapterId), ids) } },
      );
    }
    await this.userEnrolledCourseRepo.updateMany({ userId }, { $set: { exam: null } });
    return true;
  }
}
