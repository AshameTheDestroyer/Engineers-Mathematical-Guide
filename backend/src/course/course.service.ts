import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { BaseService } from 'src/base/base.service';
import { QueryBuilderService } from 'src/query-builder/query-builder.service';
import { DeepPartial, MongoRepository } from 'typeorm';
import { Course } from './entities/course.entity';
import { ObjectId } from 'mongodb';
import { deleteUpload } from 'src/config/multer.config';
import { collectionOf, defined, objectIds } from 'src/utils/collections';

@Injectable()
export class CourseService extends BaseService<Course> {
  constructor(
    @InjectRepository(Course) private courseRepo: MongoRepository<Course>,
    private readonly courseQueryBuilder: QueryBuilderService<Course>
  ) {
    super(courseRepo,courseQueryBuilder)
  }

  private deleteFile(filePath: string): void {
    deleteUpload(filePath);
  }

  async create(createDto: DeepPartial<Course>): Promise<Course> {
    return await super.create({
      prerequisites: [],
      postrequisites: [],
      chapters: [],
      ...defined(createDto),
    });
  }

  async update(id: string, updateDto: DeepPartial<Course>): Promise<Course> {
    if(updateDto.image !== undefined) {
      const course = await this.findOne(id);
      if(course.image && course.image !== updateDto.image) {
        this.deleteFile(course.image);
      }
    }
    return await super.update(id,updateDto);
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
