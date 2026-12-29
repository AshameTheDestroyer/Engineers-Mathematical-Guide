import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { BaseService } from 'src/base/base.service';
import { QueryBuilderService } from 'src/query-builder/query-builder.service';
import { DeepPartial, MongoRepository } from 'typeorm';
import { collectionOf } from 'src/utils/collections';
import { toObjectId } from 'src/utils/object-id';
import { Question } from './entities/question.entity';
import { assertAddition, assertChapterChange } from 'src/course/publish-gate';

@Injectable()
export class QuestionService extends BaseService<Question> {
  constructor(
    @InjectRepository(Question) private questionRepo: MongoRepository<Question>,
    private readonly questionQueryBuilder: QueryBuilderService<Question>
  ) {
    super(questionRepo,questionQueryBuilder)
  }


  async create(createDto: DeepPartial<Question>): Promise<Question> {
    const chapterId = toObjectId(createDto.chapterId as string);
    await assertAddition(this.questionRepo, chapterId.toHexString(), 'quizQuestions', createDto);
    const question = await super.create(createDto);
    await collectionOf(this.questionRepo, 'chapters').updateOne(
      { _id: chapterId },
      { $addToSet: { quizQuestions: question.id.toHexString() } },
    );
    return question;
  }

  async update(id: string, updateDto: DeepPartial<Question>): Promise<Question> {
    const question = await this.findOne(id);
    const { chapterId, ...changes } = updateDto as any;
    if (chapterId !== undefined && chapterId !== question.chapterId) {
      throw new BadRequestException('A question cannot move to another module');
    }
    await assertChapterChange(this.questionRepo, 'quizQuestions', question.id.toHexString(), changes);
    return await super.update(id, changes);
  }

  async remove(id: string): Promise<boolean> {
    const question = await this.findOne(id);
    await assertChapterChange(this.questionRepo, 'quizQuestions', question.id.toHexString(), null);
    await collectionOf(this.questionRepo, 'chapters').updateMany({}, { $pull: { quizQuestions: question.id.toHexString() } } as any);
    return await super.remove(id);
  }
}
