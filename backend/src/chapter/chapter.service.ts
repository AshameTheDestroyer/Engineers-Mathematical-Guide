import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DeepPartial, MongoRepository } from 'typeorm';
import { collectionOf, objectIds } from 'src/utils/collections';
import { toObjectId } from 'src/utils/object-id';
import { QueryBuilderService } from 'src/query-builder/query-builder.service';
import { Chapter } from './entities/chapter.entity';
import { BaseService } from 'src/base/base.service';
import { assertNewChapter, assertStaysComplete } from 'src/course/publish-gate';

@Injectable()
export class ChapterService extends BaseService<Chapter> {
  constructor(
    @InjectRepository(Chapter) private chapterRepo: MongoRepository<Chapter>,
    private readonly chapterQueryBuilder: QueryBuilderService<Chapter>
  ) {
    super(chapterRepo,chapterQueryBuilder)
  }

  async create(createDto: DeepPartial<Chapter>): Promise<Chapter> {
    const courseId = toObjectId(createDto.courseId as string);
    await assertNewChapter(this.chapterRepo, courseId, createDto);
    const chapter = await super.create(createDto);
    await collectionOf(this.chapterRepo, 'courses').updateOne(
      { _id: courseId },
      { $addToSet: { chapters: chapter.id.toHexString() } },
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
    await collectionOf(this.chapterRepo, 'courses').updateMany({}, { $pull: { chapters: chapterId } } as any);
    return await super.remove(id);
  }
}
