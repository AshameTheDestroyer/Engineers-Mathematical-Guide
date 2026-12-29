import { dropSchedules } from 'src/releases/schedules';
import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { BaseService } from 'src/base/base.service';
import { QueryBuilderService, QueryOptions } from 'src/query-builder/query-builder.service';
import { DeepPartial, MongoRepository } from 'typeorm';
import { Course } from './entities/course.entity';
import { ObjectId } from 'mongodb';
import { deleteUpload } from 'src/config/multer.config';
import { collectionOf, defined, objectIds } from 'src/utils/collections';
import { assertNoEdits } from 'src/module-edits/direct-edits';
import { changeModules } from 'src/user-enrolled-courses/progress-fit';
import { drafts, TEXT_FIELDS, assertPublishable, courseProblems, courseTextProblems } from './publish-gate';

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
    delete createDto.showcase;
    delete createDto.showcaseNotice;
    if (createDto.published) await assertPublishable(this.courseRepo, createDto, 'create');
    return await super.create({
      prerequisites: [],
      postrequisites: [],
      chapters: [],
      published: false,
      ...defined(createDto),
    });
  }

  async update(id: string, updateDto: DeepPartial<Course>): Promise<Course> {
    // Only the seeder marks a course as showcase content.
    delete updateDto.showcase;
    if (updateDto.showcaseNotice !== undefined && (await this.findOne(id)).showcase !== true) {
      delete updateDto.showcaseNotice;
    }
    if (Array.isArray(updateDto.chapters)) {
      const kept = updateDto.chapters as string[];
      await assertNoEdits(this.courseRepo, ((await this.findOne(id)).chapters ?? []).filter((c) => !kept.includes(c)));
    }
    let publishing: string[] = [];
    const checked = ['chapters', ...TEXT_FIELDS].some((field) => (updateDto as any)[field] !== undefined);
    if (updateDto.published || checked) {
      const course = await this.findOne(id);
      if (updateDto.published ?? course.published) {
        const next = { ...course, ...defined(updateDto as object), chapters: updateDto.chapters ?? course.chapters };
        await assertPublishable(this.courseRepo, next, course.published ? 'edit' : 'publish');
        if (!course.published) publishing = (next.chapters ?? []) as string[];
      }
    }
    if(updateDto.image !== undefined) {
      const course = await this.findOne(id);
      if(course.image && course.image !== updateDto.image) {
        this.deleteFile(course.image);
      }
    }
    let updated: Course;
    const courseId = new ObjectId(id).toHexString();
    if (updateDto.chapters === undefined && publishing.length === 0) {
      updated = await super.update(id,updateDto);
      if (updateDto.published === false) await dropSchedules(this.courseRepo, { courseId });
      return updated;
    }
    updated = await changeModules(this.courseRepo, courseId, async () => {
      // Publishing a course makes every module in it live.
      if (publishing.length > 0) {
        await collectionOf(this.courseRepo, 'chapters').updateMany(
          { _id: { $in: objectIds(publishing) }, draft: true },
          { $set: { draft: false } },
        );
      }
      return await super.update(courseId, updateDto);
    });
    if (updateDto.published === false || publishing.length > 0) await dropSchedules(this.courseRepo, { courseId });
    if (updateDto.chapters === undefined) return updated;
    await Promise.all(
      objectIds(updated.chapters).map((_id, index) =>
        collectionOf(this.courseRepo, 'chapters').updateOne({ _id }, { $set: { sortNumber: index + 1 } }),
      ),
    );
    return updated;
  }

  async reorderChapters(id: string, chapters: string[]) {
    const course = await this.findOne(id);
    const current = new Set(course.chapters ?? []);
    if (!Array.isArray(chapters) || chapters.length !== current.size || new Set(chapters).size !== current.size || chapters.some((chapterId) => !current.has(chapterId))) {
      throw new BadRequestException('Module order must include each module of this course once');
    }
    return await this.update(id, { chapters });
  }

  /** The course as visitors and students see it, without draft modules. */
  async withoutDrafts(course: Course, hidden?: Set<string>): Promise<Course> {
    const draft = hidden ?? (await drafts(this.courseRepo)).chapters;
    if (!draft.size || !course.chapters) return course;
    return { ...course, chapters: course.chapters.filter((id) => !draft.has(id)) };
  }

  async isOffered(course: Course, admin = false) {
    if (admin) return true;
    return course.published === true && courseTextProblems(course).length === 0 && (await courseProblems(this.courseRepo, course.chapters ?? [])).length === 0;
  }

  /** Pages through complete published courses only, filtering before pagination. */
  async findOffered(options: QueryOptions<Course>) {
    const filter: any = { published: true };
    if (options.ids?.length) filter._id = { $in: objectIds(options.ids) };
    const published = await collectionOf(this.courseRepo, 'courses').find(filter).toArray();
    const offered: string[] = [];
    for (const course of published) {
      if (courseTextProblems(course).length === 0 && (await courseProblems(this.courseRepo, course.chapters ?? [])).length === 0) {
        offered.push(course._id.toHexString());
      }
    }
    if (offered.length === 0) {
      return { data: [], total: 0, page: options.page || 1, limit: options.limit || 10, totalPages: 0 };
    }
    const page = await super.findAll({ ...options, ids: offered });
    const hidden = (await drafts(this.courseRepo)).chapters;
    return { ...page, data: await Promise.all(page.data.map((course) => this.withoutDrafts(course, hidden))) };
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
      'exam-attempts',
      'question-stats',
      'module-edits',
      'releases',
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
