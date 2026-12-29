import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { BaseService } from 'src/base/base.service';
import { QueryBuilderService } from 'src/query-builder/query-builder.service';
import { DeepPartial, MongoRepository } from 'typeorm';
import { Lesson } from './entities/lesson.entity';
import { UserRole } from 'src/utils/types';
import { collectionOf, objectIds } from 'src/utils/collections';
import { toObjectId } from 'src/utils/object-id';
import { answersMatch, lessonHasPractice, toPublicLesson } from './lesson-public';
import { UserEnrolledCourse } from 'src/user-enrolled-courses/entities/user-enrolled-course.entity';
import { followRemovedLesson } from 'src/user-enrolled-courses/progress-fit';
import { assertAddition, assertChapterChange } from 'src/course/publish-gate';

@Injectable()
export class LessonService extends BaseService<Lesson> {
  constructor(
    @InjectRepository(Lesson) private lessonRepo: MongoRepository<Lesson>,
    private readonly lessonQueryBuilder: QueryBuilderService<Lesson>,
    @InjectRepository(UserEnrolledCourse) private enrolledRepo: MongoRepository<UserEnrolledCourse>,
  ) {
    super(lessonRepo,lessonQueryBuilder)
  }

  async createInChapter({ chapterId, ...createDto }: any): Promise<Lesson> {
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
    return lesson;
  }

  async update(id: string, updateDto: DeepPartial<Lesson>): Promise<Lesson> {
    const lesson = await this.findOne(id);
    await assertChapterChange(this.lessonRepo, 'lessons', lesson.id.toHexString(), updateDto);
    return await super.update(id, updateDto);
  }

  async remove(id: string): Promise<boolean> {
    const lesson = await this.findOne(id);
    await assertChapterChange(this.lessonRepo, 'lessons', lesson.id.toHexString(), null);
    const key = lesson.id.toHexString();
    const chapters = await collectionOf(this.lessonRepo, 'chapters').find({ lessons: key }).toArray();
    await collectionOf(this.lessonRepo, 'chapters').updateMany({}, { $pull: { lessons: key } } as any);
    const removed = await super.remove(id);
    for (const chapter of chapters) {
      await followRemovedLesson(this.lessonRepo, chapter._id.toHexString(), chapter.lessons.indexOf(key) + 1);
    }
    return removed;
  }

  /** How many modules of a course the caller has reached. Without progress only the first is open. */
  private async reached(courseId: string, userId: string | undefined, total: number): Promise<number> {
    if (!userId) return 1;
    const enrollment = await this.enrolledRepo.findOneBy({ userId, courseId });
    if (enrollment) return enrollment.chapterNum ?? 1;
    const passed = await collectionOf(this.lessonRepo, 'users-passed-courses').findOne({ userId, courseId });
    return passed ? total : 1;
  }

  private async assertUnlocked(chapterId: string, courseId: string, userId: string) {
    const course = await collectionOf(this.lessonRepo, 'courses').findOne({ _id: { $in: objectIds([courseId]) } });
    const chapters: string[] = course?.chapters ?? [];
    const index = chapters.indexOf(chapterId);
    if (index < 0 || index >= (await this.reached(courseId, userId, chapters.length))) {
      throw new ForbiddenException('Pass the previous module exam to unlock this module');
    }
  }

  /** Public lessons, keeping only the title of those in modules the caller has not unlocked. */
  async viewsFor(lessons: Lesson[], userId?: string) {
    if (userId) {
      const user = await collectionOf(this.lessonRepo, 'users').findOne({ _id: toObjectId(userId) });
      if (user?.role === UserRole.ADMIN) return lessons.map((lesson) => toPublicLesson(lesson));
    }
    const ids = lessons.map((lesson) => lesson.id.toHexString());
    const chapters = await collectionOf(this.lessonRepo, 'chapters').find({ lessons: { $in: ids } }).toArray();
    const courses = await collectionOf(this.lessonRepo, 'courses')
      .find({ _id: { $in: objectIds([...new Set(chapters.map((c) => c.courseId as string))]) } })
      .toArray();
    const locked = new Set<string>();
    for (const course of courses) {
      const order: string[] = course.chapters ?? [];
      const open = await this.reached(course._id.toHexString(), userId, order.length);
      for (const chapter of chapters) {
        if (order.indexOf(chapter._id.toHexString()) >= open) {
          (chapter.lessons as string[]).forEach((id) => locked.add(id));
        }
      }
    }
    return lessons.map((lesson) =>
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

  async checkPractice(lessonId: string, userId: string, chosen: number[]) {
    const lesson = await this.findOne(lessonId);
    if (!lessonHasPractice(lesson)) {
      throw new NotFoundException('This lesson has no practice problem');
    }
    const chapter = await collectionOf(this.lessonRepo, 'chapters').findOne({
      lessons: lesson.id.toHexString(),
    });
    if (!chapter) throw new NotFoundException('There is No Document');
    const enrollment = await this.enrolledRepo.findOneBy({
      userId,
      courseId: chapter.courseId,
    });
    if (!enrollment) throw new ForbiddenException('Enroll in this course first');

    await this.assertUnlocked(chapter._id.toHexString(), chapter.courseId, userId);

    const correct = lesson.practiceAnswer ?? [];
    const isCorrect = answersMatch(chosen, correct);
    const practiced = new Set(enrollment.practicedLessons ?? []);
    // Matches the lesson page, which waits for a correct answer.
    if (isCorrect) practiced.add(lesson.id.toHexString());
    await this.enrolledRepo.updateOne(
      { _id: enrollment.id },
      { $set: { practicedLessons: [...practiced] } },
    );
    return {
      correct: isCorrect,
      correctOptions: correct,
      explanation: lesson.practiceExplanation ?? { en: '', ar: '' },
    };
  }
}
