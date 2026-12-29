import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { BaseService } from 'src/base/base.service';
import { QueryBuilderService } from 'src/query-builder/query-builder.service';
import { DeepPartial, MongoRepository } from 'typeorm';
import { Lesson } from './entities/lesson.entity';
import { collectionOf } from 'src/utils/collections';
import { toObjectId } from 'src/utils/object-id';
import { answersMatch, lessonHasPractice, toPublicLesson } from './lesson-public';
import { UserEnrolledCourse } from 'src/user-enrolled-courses/entities/user-enrolled-course.entity';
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
    await collectionOf(this.lessonRepo, 'chapters').updateMany({}, { $pull: { lessons: lesson.id.toHexString() } } as any);
    return await super.remove(id);
  }

  publicView(lesson: Lesson) {
    return toPublicLesson(lesson);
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

    const correct = lesson.practiceAnswer ?? [];
    const isCorrect = answersMatch(chosen, correct);
    const practiced = new Set(enrollment.practicedLessons ?? []);
    practiced.add(lesson.id.toHexString());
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
