import { copyModule } from './copy-module';
import { dropSchedules } from 'src/releases/schedules';
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DeepPartial, MongoRepository } from 'typeorm';
import { collectionOf, objectIds } from 'src/utils/collections';
import { toObjectId } from 'src/utils/object-id';
import { QueryBuilderService, QueryOptions } from 'src/query-builder/query-builder.service';
import { Chapter } from './entities/chapter.entity';
import { BaseService } from 'src/base/base.service';
import { keepEarlierOrder } from 'src/question/keep-earlier-order';
import { ATTEMPTS } from 'src/user-enrolled-courses/retakes';
import { assertNoEdits } from 'src/module-edits/direct-edits';
import { changeModules } from 'src/user-enrolled-courses/progress-fit';
import { assertRetakeRules, assertReleasable, assertStaysComplete, drafts, isAdmin, offeredCourses } from 'src/course/publish-gate';

@Injectable()
export class ChapterService extends BaseService<Chapter> {
  constructor(
    @InjectRepository(Chapter) private chapterRepo: MongoRepository<Chapter>,
    private readonly chapterQueryBuilder: QueryBuilderService<Chapter>
  ) {
    super(chapterRepo,chapterQueryBuilder)
  }

  async findPage(options: QueryOptions<Chapter>, userId?: string) {
    const exclude = (await isAdmin(this.chapterRepo, userId)) ? [] : [...(await drafts(this.chapterRepo)).chapters];
    const page = await this.findAll({ ...options, exclude });
    return { ...page, data: await this.visibleTo(page.data, userId) };
  }

  /** Drops drafts and the modules of courses that are not offered, unless an admin asks. */
  async visibleTo(chapters: Chapter[], userId?: string): Promise<Chapter[]> {
    if (chapters.length === 0 || (await isAdmin(this.chapterRepo, userId))) return chapters;
    const offered = await offeredCourses(this.chapterRepo, [...new Set(chapters.map((c) => c.courseId))]);
    return chapters.filter((chapter) => chapter.draft !== true && offered.has(chapter.courseId));
  }

  async findVisible(id: string, userId?: string): Promise<Chapter> {
    const [chapter] = await this.visibleTo([await this.findOne(id)], userId);
    if (!chapter) throw new NotFoundException('There is No Document');
    return chapter;
  }

  async create(createDto: DeepPartial<Chapter>): Promise<Chapter> {
    const courseId = toObjectId(createDto.courseId as string);
    const course = await collectionOf(this.chapterRepo, 'courses').findOne({ _id: courseId });
    const data: any = { ...createDto };
    delete data.draft;
    assertRetakeRules(data);
    const chapter = await super.create(course?.published === true ? { ...data, draft: true } : data);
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
    const { courseId, draft, ...changes } = updateDto as any;
    if (courseId !== undefined && courseId !== chapter.courseId) {
      throw new BadRequestException('A module cannot move to another course');
    }
    await assertNoEdits(this.chapterRepo, [chapterId]);
    assertRetakeRules({ ...chapter, ...changes });
    if (chapter.draft !== true) {
      await assertStaysComplete(this.chapterRepo, { chapters: chapterId }, { chapters: { [chapterId]: changes } });
    }
    if (Array.isArray(changes.quizQuestions)) {
      await keepEarlierOrder(this.chapterRepo, chapterId, chapter.quizQuestions, changes.quizQuestions);
    }
    return await super.update(id, changes);
  }

  async copy(id: string, courseId?: unknown) {
    return await this.findOne(await copyModule(this.chapterRepo, id, courseId));
  }

  /** Opens a complete draft to students for good. */
  async release(id: string) {
    const chapter = await this.findOne(id);
    if (chapter.draft !== true) throw new BadRequestException('This module is already released');
    await assertReleasable(this.chapterRepo, chapter.id.toHexString());
    await changeModules(this.chapterRepo, chapter.courseId, () =>
      this.chapterRepo.updateOne({ _id: chapter.id }, { $set: { draft: false } }),
    );
    await dropSchedules(this.chapterRepo, { chapterId: chapter.id.toHexString() });
    return await this.findOne(id);
  }

  async reorderLessons(id: string, lessons: string[]) {
    const chapter = await this.findOne(id);
    await assertNoEdits(this.chapterRepo, [chapter.id.toHexString()]);
    const current = new Set(chapter.lessons ?? []);
    if (lessons.length !== current.size || new Set(lessons).size !== current.size || lessons.some((lessonId) => !current.has(lessonId))) {
      throw new BadRequestException('Lesson order must include each lesson of this module once');
    }
    const key = chapter.id.toHexString();
    if (chapter.draft !== true) {
      await assertStaysComplete(this.chapterRepo, { chapters: key }, { chapters: { [key]: { lessons } } });
    }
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

  async reorderQuestions(id: string, quizQuestions: string[]) {
    const chapter = await this.findOne(id);
    await assertNoEdits(this.chapterRepo, [chapter.id.toHexString()]);
    const current = new Set(chapter.quizQuestions ?? []);
    if (!Array.isArray(quizQuestions) || quizQuestions.length !== current.size || new Set(quizQuestions).size !== current.size || quizQuestions.some((questionId) => !current.has(questionId))) {
      throw new BadRequestException('Question order must include each exam question of this module once');
    }
    return await this.update(id, { quizQuestions });
  }

  async remove(id: string): Promise<boolean> {
    const chapter = await this.findOne(id);
    const chapterId = chapter.id.toHexString();
    await assertNoEdits(this.chapterRepo, [chapterId]);
    if (chapter.draft !== true) {
      await assertStaysComplete(this.chapterRepo, { chapters: chapterId }, { chapters: { [chapterId]: null } });
    }
    await collectionOf(this.chapterRepo, 'lessons').deleteMany({ _id: { $in: objectIds(chapter.lessons) } });
    await collectionOf(this.chapterRepo, 'questions').deleteMany({ chapterId });
    await collectionOf(this.chapterRepo, ATTEMPTS).deleteMany({ chapterId });
    await dropSchedules(this.chapterRepo, { chapterId });
    const courses = collectionOf(this.chapterRepo, 'courses');
    for (const course of await courses.find({ chapters: chapterId }).toArray()) {
      await changeModules(this.chapterRepo, course._id.toHexString(), () =>
        courses.updateOne({ _id: course._id }, { $pull: { chapters: chapterId } } as any),
      );
    }
    return await super.remove(id);
  }
}
