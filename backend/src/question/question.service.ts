import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { BaseService } from 'src/base/base.service';
import { QueryBuilderService, QueryOptions } from 'src/query-builder/query-builder.service';
import { DeepPartial, MongoRepository } from 'typeorm';
import { collectionOf } from 'src/utils/collections';
import { toObjectId } from 'src/utils/object-id';
import { Question } from './entities/question.entity';
import { assertAddition, assertChapterChange, drafts, isAdmin } from 'src/course/publish-gate';

@Injectable()
export class QuestionService extends BaseService<Question> {
  constructor(
    @InjectRepository(Question) private questionRepo: MongoRepository<Question>,
    private readonly questionQueryBuilder: QueryBuilderService<Question>
  ) {
    super(questionRepo,questionQueryBuilder)
  }


  /** Leaves out the questions of draft modules, unless an admin asks. */
  async findVisible(options: QueryOptions<Question>, userId?: string) {
    const hidden = (await isAdmin(this.questionRepo, userId)) ? null : await drafts(this.questionRepo);
    if (!hidden || hidden.chapters.size === 0) return await this.findAll({ ...options, exclude: [] });
    const owners = [...hidden.chapters];
    const owned = await collectionOf(this.questionRepo, 'questions').find({ chapterId: { $in: owners } }).toArray();
    for (const question of owned) hidden.questions.add(question._id.toHexString());
    return await this.findAll({ ...options, exclude: [...hidden.questions] });
  }

  /** Accepts only a lesson of the question's own module. Empty clears the link. */
  private async checkLink(dto: DeepPartial<Question>, filter: object) {
    if (dto.lessonId === undefined) return;
    if (!dto.lessonId) {
      dto.lessonId = null;
      return;
    }
    const chapter = await collectionOf(this.questionRepo, 'chapters').findOne({ ...filter, lessons: dto.lessonId });
    if (!chapter) throw new BadRequestException('An exam question can only link to a lesson of its own module');
  }

  async create(createDto: DeepPartial<Question>): Promise<Question> {
    const chapterId = toObjectId(createDto.chapterId as string);
    await this.checkLink(createDto, { _id: chapterId });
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
    await this.checkLink(changes, { quizQuestions: question.id.toHexString() });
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
