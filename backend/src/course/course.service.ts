import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { BaseService } from 'src/base/base.service';
import { QueryBuilderService } from 'src/query-builder/query-builder.service';
import { DeepPartial, MongoRepository } from 'typeorm';
import { Course } from './entities/course.entity';
import { ObjectId } from 'mongodb';
import { deleteUpload } from 'src/config/multer.config';
import { collectionOf, defined, objectIds } from 'src/utils/collections';
import { BadRequestException } from '@nestjs/common';
import { Lesson } from 'src/lesson/entities/lesson.entity';
import { Chapter } from 'src/chapter/entities/chapter.entity';
import { Question } from 'src/question/entities/question.entity';
import { lessonHasPractice, lessonHasTeachingContent } from 'src/lesson/lesson-public';

@Injectable()
export class CourseService extends BaseService<Course> {
  constructor(
    @InjectRepository(Course) private courseRepo: MongoRepository<Course>,
    private readonly courseQueryBuilder: QueryBuilderService<Course>
  ) {
    super(courseRepo,courseQueryBuilder)
  }

  async assertPublishable(courseId: string) {
    const course = await this.findOne(courseId);
    const chapters = await collectionOf(this.courseRepo, 'chapters')
      .find({ _id: { $in: objectIds(course.chapters ?? []) } })
      .toArray() as unknown as Chapter[];
    if (chapters.length === 0) {
      throw new BadRequestException('A published course needs at least one module');
    }
    for (const chapter of chapters) {
      const lessons = await collectionOf(this.courseRepo, 'lessons')
        .find({ _id: { $in: objectIds(chapter.lessons ?? []) } })
        .toArray() as unknown as Lesson[];
      if (lessons.length === 0) {
        throw new BadRequestException('Every published module needs lessons');
      }
      for (const lesson of lessons) {
        if (!lessonHasTeachingContent(lesson) || !lesson.content?.ar?.trim()) {
          throw new BadRequestException('Every published lesson needs English and Arabic teaching text');
        }
        if (!lessonHasPractice(lesson) || !lesson.practiceQuestion?.ar?.trim()) {
          throw new BadRequestException('Every published lesson needs a practice problem in English and Arabic');
        }
      }
      if ((chapter.quizDuration ?? 0) > 0) {
        const questions = await collectionOf(this.courseRepo, 'questions')
          .find({ _id: { $in: objectIds(chapter.quizQuestions ?? []) } })
          .toArray() as unknown as Question[];
        if (questions.length === 0) {
          throw new BadRequestException('A module exam needs questions before the course is published');
        }
        for (const question of questions) {
          if (!question.question?.ar?.trim() || (question.optionsAr ?? []).some((option) => !option?.trim())) {
            throw new BadRequestException('Every published exam question needs Arabic text and Arabic options');
          }
          if (!question.explanation?.en?.trim() || !question.explanation?.ar?.trim()) {
            throw new BadRequestException('Every published exam question needs an explanation in English and Arabic');
          }
        }
      }
    }
  }

  private deleteFile(filePath: string): void {
    deleteUpload(filePath);
  }

  async create(createDto: DeepPartial<Course>): Promise<Course> {
    return await super.create({
      prerequisites: [],
      postrequisites: [],
      chapters: [],
      published: false,
      ...defined(createDto),
    });
  }

  async update(id: string, updateDto: DeepPartial<Course>): Promise<Course> {
    if (updateDto.published) {
      await this.assertPublishable(id);
    }
    if(updateDto.image !== undefined) {
      const course = await this.findOne(id);
      if(course.image && course.image !== updateDto.image) {
        this.deleteFile(course.image);
      }
    }
    return await super.update(id,updateDto);
  }

  isOffered(course: Course, admin = false) {
    return admin || (course.published === true && (course.chapters ?? []).length > 0);
  }

  async remove(id: string): Promise<boolean> {
    const course = await this.findOne(id);
    const courseId = course.id.toHexString();
    const collection = (name: string) => collectionOf(this.courseRepo, name);
    const chapters = await collection('chapters').find({ courseId }).toArray();
    await collection('lessons').deleteMany({
      _id: { $in: objectIds(chapters.flatMap((chapter) => chapter.lessons ?? [])) },
    });
    const links = await collection('courses-tags').find({ courseId }).toArray();
    await collection('tags').updateMany(
      { _id: { $in: objectIds(links.map((link) => link.tagId)) }, counter: { $gt: 0 } },
      { $inc: { counter: -1 } },
    );
    for (const name of [
      'chapters',
      'questions',
      'courses-tags',
      'course-ratings',
      'users-enrolled-courses',
      'users-bookmarked-courses',
      'users-passed-courses',
    ]) {
      await collection(name).deleteMany({ courseId });
    }
    await collection('courses').updateMany({}, { $pull: { prerequisites: courseId, postrequisites: courseId } } as any);
    await collection('learning-tracks').updateMany({}, { $pull: { courses: courseId } } as any);
    await collection('math-equations').updateMany({}, { $pull: { relatedCourses: courseId } } as any);
    if(course.image) {
      this.deleteFile(course.image);
    }
    return await super.remove(id);
  }

  async increaseEnrollmentCount(courseId: string) {
    await this.courseRepo.updateOne({_id: new ObjectId(courseId)},{$inc:{enrollmentCount:1}})
  }

  async decreaseEnrollmentCount(courseId: string) {
    await this.courseRepo.updateOne({_id: new ObjectId(courseId), enrollmentCount: {$gt: 0}},{$inc:{enrollmentCount:-1}})
  }

  async addRating(courseId:string, newRate: number) {
    let course = await this.findOne(courseId);
    let ratingsSum = course.ratingsSum + newRate;
    let ratingsCount = course.ratingsCount + 1;
    let averageRate = ratingsSum / ratingsCount;
    let ratingsTotalNumber = course.ratingsTotalNumber + 1;
    await this.update(courseId,{ratingsSum,ratingsCount,averageRate,ratingsTotalNumber});
  }

  async changeRating(courseId:string, oldRate: number, newRate: number) {
    let course = await this.findOne(courseId);
    let ratingsSum = course.ratingsSum - oldRate + newRate;
    let ratingsCount = course.ratingsCount;
    let averageRate = ratingsSum / ratingsCount;
    await this.update(courseId,{ratingsSum,ratingsCount,averageRate});
  }
  
  async deleteRating(courseId:string, rate: number) {
    let course = await this.findOne(courseId);
    let ratingsSum = course.ratingsSum - rate;
    let ratingsCount = (course.ratingsCount - 1);
    let averageRate = ratingsSum / (ratingsCount||1);
    let ratingsTotalNumber = course.ratingsTotalNumber - 1;
    await this.update(courseId,{ratingsSum,ratingsCount,averageRate,ratingsTotalNumber});
  }
}
