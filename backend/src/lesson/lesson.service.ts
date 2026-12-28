import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { BaseService } from 'src/base/base.service';
import { QueryBuilderService } from 'src/query-builder/query-builder.service';
import { MongoRepository } from 'typeorm';
import { Lesson } from './entities/lesson.entity';
import { collectionOf } from 'src/utils/collections';
import { toObjectId } from 'src/utils/object-id';

@Injectable()
export class LessonService extends BaseService<Lesson> {
  constructor(
    @InjectRepository(Lesson) private lessonRepo: MongoRepository<Lesson>,
    private readonly lessonQueryBuilder: QueryBuilderService<Lesson>
  ) {
    super(lessonRepo,lessonQueryBuilder)
  }

  async createInChapter({ chapterId, ...createDto }: any): Promise<Lesson> {
    const chapter = chapterId ? toObjectId(chapterId) : undefined;
    const lesson = await super.create(createDto);
    if (chapter) {
      await collectionOf(this.lessonRepo, 'chapters').updateOne(
        { _id: chapter },
        { $addToSet: { lessons: lesson.id.toHexString() } },
      );
    }
    return lesson;
  }

  async remove(id: string): Promise<boolean> {
    const lesson = await this.findOne(id);
    await collectionOf(this.lessonRepo, 'chapters').updateMany({}, { $pull: { lessons: lesson.id.toHexString() } } as any);
    return await super.remove(id);
  }
}
