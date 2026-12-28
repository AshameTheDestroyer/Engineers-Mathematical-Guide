import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { BaseService } from 'src/base/base.service';
import { QueryBuilderService } from 'src/query-builder/query-builder.service';
import { DeepPartial, MongoRepository } from 'typeorm';
import { collectionOf } from 'src/utils/collections';
import { toObjectId } from 'src/utils/object-id';
import { Question } from './entities/question.entity';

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
    const question = await super.create(createDto);
    await collectionOf(this.questionRepo, 'chapters').updateOne(
      { _id: chapterId },
      { $addToSet: { quizQuestions: question.id.toHexString() } },
    );
    return question;
  }

  async remove(id: string): Promise<boolean> {
    const question = await this.findOne(id);
    await collectionOf(this.questionRepo, 'chapters').updateMany({}, { $pull: { quizQuestions: question.id.toHexString() } } as any);
    return await super.remove(id);
  }
}
