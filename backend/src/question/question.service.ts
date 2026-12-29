import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { BaseService } from 'src/base/base.service';
import { QueryBuilderService, QueryOptions } from 'src/query-builder/query-builder.service';
import { DeepPartial, MongoRepository } from 'typeorm';
import { collectionOf, defined } from 'src/utils/collections';
import { toObjectId } from 'src/utils/object-id';
import { Question } from './entities/question.entity';
import { kindOf, storedKey } from 'src/answers/answer-key';
import { assertContentFree, assertNoEdits } from 'src/module-edits/direct-edits';
import { withoutKey } from './exam-grading';
import { keepEarlierOrder } from './keep-earlier-order';
import { assertAddition, assertChapterChange, drafts, isAdmin } from 'src/course/publish-gate';

/** Drops the fields that do not belong to the question's kind of answer. */
export function withKey<T extends object>(question: T): T {
  const key = storedKey(question as any);
  return { ...withoutKey(question), ...(key && { ...key, options: [], optionsAr: [], answer: [] }) };
}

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
    createDto = withKey(createDto);
    const chapterId = toObjectId(createDto.chapterId as string);
    await assertNoEdits(this.questionRepo, [chapterId.toHexString()]);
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
    await assertContentFree(this.questionRepo, 'quizQuestions', question.id.toHexString());
    const { chapterId, ...changes } = updateDto as any;
    if (chapterId !== undefined && chapterId !== question.chapterId) {
      throw new BadRequestException('A question cannot move to another module');
    }
    const key = question.id.toHexString();
    await this.checkLink(changes, { quizQuestions: key });
    const kind = changes.kind === undefined ? kindOf(question) : kindOf(changes);
    const before: any = { ...question };
    delete before.id;
    if (kind !== kindOf(question)) {
      const next = withKey({ ...withoutKey(defined(before)), options: [], optionsAr: [], answer: [], ...defined(changes) });
      return await this.replace(question, next);
    }
    // Only the key fields change along with the given ones.
    const cleaned = kind === 'choice' ? withoutKey(changes) : withKey({ ...storedKey(before), ...defined(changes), kind });
    await assertChapterChange(this.questionRepo, 'quizQuestions', key, cleaned);
    return await super.update(id, cleaned);
  }

  /** A question that changes its kind of answer is a new question in the same place. */
  private async replace(question: Question, next: any): Promise<Question> {
    const old = question.id.toHexString();
    await assertChapterChange(this.questionRepo, 'quizQuestions', old, { ...next, kind: kindOf(next) });
    const chapters = await collectionOf(this.questionRepo, 'chapters').find({ quizQuestions: old }).toArray();
    const created = await super.create({ ...defined(next), lessonId: next.lessonId ?? null });
    for (const chapter of chapters) {
      const quizQuestions = (chapter.quizQuestions as string[]).map((q) => (q === old ? created.id.toHexString() : q));
      await keepEarlierOrder(this.questionRepo, chapter._id.toHexString(), chapter.quizQuestions, quizQuestions);
      await collectionOf(this.questionRepo, 'chapters').updateOne({ _id: chapter._id }, { $set: { quizQuestions } });
    }
    await super.remove(old);
    return created;
  }

  async remove(id: string): Promise<boolean> {
    const question = await this.findOne(id);
    await assertContentFree(this.questionRepo, 'quizQuestions', question.id.toHexString());
    await assertChapterChange(this.questionRepo, 'quizQuestions', question.id.toHexString(), null);
    await collectionOf(this.questionRepo, 'chapters').updateMany({}, { $pull: { quizQuestions: question.id.toHexString() } } as any);
    return await super.remove(id);
  }
}
