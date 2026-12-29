import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DeepPartial, MongoRepository } from 'typeorm';
import { collectionOf, objectIds } from 'src/utils/collections';
import { toObjectId } from 'src/utils/object-id';
import { QueryBuilderService } from 'src/query-builder/query-builder.service';
import { Chapter } from './entities/chapter.entity';
import { BaseService } from 'src/base/base.service';
import { UserRole } from 'src/utils/types';
import { changeModules } from 'src/user-enrolled-courses/progress-fit';
import { assertNewChapter, assertStaysComplete, offeredCourses } from 'src/course/publish-gate';

@Injectable()
export class ChapterService extends BaseService<Chapter> {
  constructor(
    @InjectRepository(Chapter) private chapterRepo: MongoRepository<Chapter>,
    private readonly chapterQueryBuilder: QueryBuilderService<Chapter>
  ) {
    super(chapterRepo,chapterQueryBuilder)
  }

  /** Drops the modules of courses that are not offered, unless an admin asks. */
  async visibleTo(chapters: Chapter[], userId?: string): Promise<Chapter[]> {
    if (chapters.length === 0) return chapters;
    if (userId) {
      const user = await collectionOf(this.chapterRepo, 'users').findOne({ _id: toObjectId(userId) });
      if (user?.role === UserRole.ADMIN) return chapters;
    }
    const offered = await offeredCourses(this.chapterRepo, [...new Set(chapters.map((c) => c.courseId))]);
    return chapters.filter((chapter) => offered.has(chapter.courseId));
  }

  async findVisible(id: string, userId?: string): Promise<Chapter> {
    const [chapter] = await this.visibleTo([await this.findOne(id)], userId);
    if (!chapter) throw new NotFoundException('There is No Document');
    return chapter;
  }

  async create(createDto: DeepPartial<Chapter>): Promise<Chapter> {
    const courseId = toObjectId(createDto.courseId as string);
    await assertNewChapter(this.chapterRepo, courseId, createDto);
    const chapter = await super.create(createDto);
    await changeModules(this.chapterRepo, courseId.toHexString(), () =>
      collectionOf(this.chapterRepo, 'courses').updateOne(
        { _id: courseId },
        { $addToSet: { chapters: chapter.id.toHexString() } },
      ),
    );
    return chapter;
  }

  async update(id: string, updateDto: DeepPartial<Chapter>): Promise<Chapter> {
    const chapter = await this.findOne(id);
    const chapterId = chapter.id.toHexString();
    const { courseId, ...changes } = updateDto as any;
    if (courseId !== undefined && courseId !== chapter.courseId) {
      throw new BadRequestException('A module cannot move to another course');
    }
    await assertStaysComplete(this.chapterRepo, { chapters: chapterId }, { chapters: { [chapterId]: changes } });
    return await super.update(id, changes);
  }

  async reorderLessons(id: string, lessons: string[]) {
    const chapter = await this.findOne(id);
    const current = new Set(chapter.lessons ?? []);
    if (lessons.length !== current.size || new Set(lessons).size !== current.size || lessons.some((lessonId) => !current.has(lessonId))) {
      throw new BadRequestException('Lesson order must include each lesson of this module once');
    }
    const key = chapter.id.toHexString();
    await assertStaysComplete(this.chapterRepo, { chapters: key }, { chapters: { [key]: { lessons } } });
    await this.chapterRepo.updateOne({ _id: toObjectId(id) }, { $set: { lessons } });
    await Promise.all(
      lessons.map((lessonId, index) =>
        collectionOf(this.chapterRepo, 'lessons').updateOne(
          { _id: toObjectId(lessonId) },
          { $set: { sortNumber: index + 1 } },
        ),
      ),
    );
    return await this.findOne(id);
  }

  async remove(id: string): Promise<boolean> {
    const chapter = await this.findOne(id);
    const chapterId = chapter.id.toHexString();
    await assertStaysComplete(this.chapterRepo, { chapters: chapterId }, { chapters: { [chapterId]: null } });
    await collectionOf(this.chapterRepo, 'lessons').deleteMany({ _id: { $in: objectIds(chapter.lessons) } });
    await collectionOf(this.chapterRepo, 'questions').deleteMany({ chapterId });
    const courses = collectionOf(this.chapterRepo, 'courses');
    for (const course of await courses.find({ chapters: chapterId }).toArray()) {
      await changeModules(this.chapterRepo, course._id.toHexString(), () =>
        courses.updateOne({ _id: course._id }, { $pull: { chapters: chapterId } } as any),
      );
    }
    return await super.remove(id);
  }
}
