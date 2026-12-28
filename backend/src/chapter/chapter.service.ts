import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DeepPartial, MongoRepository } from 'typeorm';
import { collectionOf, objectIds } from 'src/utils/collections';
import { toObjectId } from 'src/utils/object-id';
import { QueryBuilderService } from 'src/query-builder/query-builder.service';
import { Chapter } from './entities/chapter.entity';
import { BaseService } from 'src/base/base.service';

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
    const chapter = await super.create(createDto);
    await collectionOf(this.chapterRepo, 'courses').updateOne(
      { _id: courseId },
      { $addToSet: { chapters: chapter.id.toHexString() } },
    );
    return chapter;
  }

  async remove(id: string): Promise<boolean> {
    const chapter = await this.findOne(id);
    const chapterId = chapter.id.toHexString();
    await collectionOf(this.chapterRepo, 'lessons').deleteMany({ _id: { $in: objectIds(chapter.lessons) } });
    await collectionOf(this.chapterRepo, 'questions').deleteMany({ chapterId });
    await collectionOf(this.chapterRepo, 'courses').updateMany({}, { $pull: { chapters: chapterId } } as any);
    return await super.remove(id);
  }
}
