import { dropSchedules } from 'src/releases/schedules';
import { BadRequestException, ConflictException, Injectable, NotFoundException, OnApplicationBootstrap } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ObjectId } from 'mongodb';
import { MongoRepository } from 'typeorm';
import { Chapter } from 'src/chapter/entities/chapter.entity';
import { kindOf, storedKey } from 'src/answers/answer-key';
import { Change, courseProblems } from 'src/course/publish-gate';
import { practiceProblems, withProblemIds } from 'src/lesson/lesson-public';
import { withoutKey } from 'src/question/exam-grading';
import { keepEarlierOrder } from 'src/question/keep-earlier-order';
import { withKey } from 'src/question/question.service';
import { anchor, isAnchored, isSettled, liveModules, ModuleSize, Position, settle, storedStanding } from 'src/user-enrolled-courses/progress-fit';
import { alone, repair } from 'src/utils/barrier';
import { collectionOf, defined, objectIds } from 'src/utils/collections';
import { withBothLanguages } from 'src/utils/localize';
import { toObjectId } from 'src/utils/object-id';
import { EDITS } from './direct-edits';

type Doc = Record<string, any>;
type Content = 'lessons' | 'questions';
type Step = { collection: string; id: string; before: Doc | null; after: Doc | null };
type Move = { id: string; before: Doc; cleared: string[]; after: Doc };

export type Edits = {
  _id: string;
  chapterId: string;
  courseId: string;
  /** Tells this set of edits from any later one. */
  opened?: string;
  /** Changes on every write, so that concurrent writes cannot overwrite each other. */
  revision: number;
  state: 'open' | 'applying';
  module: Doc;
  lessons: Doc[];
  questions: Doc[];
  /** The live content before applying began, kept until applying finishes. */
  undo?: Step[];
  moves?: Move[];
};

const SETTINGS = ['title', 'description', 'quizDuration', 'quizLength', 'quizXP', 'shuffleChoices', 'attemptLimit', 'retakeWait'];
const LIST = { lessons: 'lessons', questions: 'quizQuestions' } as const;

const missing = () => new NotFoundException('There is No Document');
const busy = () => new ConflictException('These draft edits changed meanwhile. Reload and try again.');
const newId = () => new ObjectId().toHexString();
/** A copy that shares nothing with its source. */
const copy = <T>(value: T): T => JSON.parse(JSON.stringify(withBothLanguages(value)));
const body = ({ _id, id, ...rest }: Doc): Doc => rest;
const pick = (value: Doc, fields: string[]) => Object.fromEntries(fields.filter((f) => value[f] !== undefined).map((f) => [f, value[f]]));

@Injectable()
export class ModuleEditsService implements OnApplicationBootstrap {
  constructor(
    @InjectRepository(Chapter) private repo: MongoRepository<Chapter>,
  ) {}

  private in(name: string): any {
    return collectionOf(this.repo, name);
  }

  /** Undoes any apply that a stopped server left unfinished, before requests are served. */
  async onApplicationBootstrap() {
    for (const edits of await this.in(EDITS).find({ state: 'applying' }).toArray()) await this.rollBack(edits);
  }

  private ordered = async (name: Content, ids: string[] = []): Promise<Doc[]> => {
    const docs: Doc[] = await this.in(name).find({ _id: { $in: objectIds(ids) } }).toArray();
    const found = new Map(docs.map((d) => [d._id.toHexString(), d]));
    return ids.flatMap((id) => (found.has(id) ? [{ ...body(found.get(id)!), id }] : []));
  };

  async list(courseId: string) {
    const found: Edits[] = await this.in(EDITS).find({ courseId, state: 'open' }).toArray();
    return found.map((e) => ({ chapterId: e.chapterId }));
  }

  async find(id: string): Promise<Edits> {
    const chapterId = toObjectId(id).toHexString();
    const edits: Edits | null = await this.in(EDITS).findOne({ _id: chapterId });
    if (!edits) throw new NotFoundException('This module has no draft edits');
    if (edits.state !== 'open') throw busy();
    return { ...edits, ...copy({ module: edits.module, lessons: edits.lessons, questions: edits.questions }) };
  }

  async start(id: string) {
    const _id = toObjectId(id);
    const chapterId = _id.toHexString();
    // Taken alone so that no direct edit lands between copying and locking.
    return alone(async () => {
      const chapter = await this.in('chapters').findOne({ _id });
      if (!chapter) throw missing();
      if (chapter.draft === true) throw new BadRequestException('This module is still a draft, so edit it directly');
      const lessons = (await this.ordered('lessons', chapter.lessons)).map((lesson) => {
        const { practiceQuestion, practiceOptions, practiceOptionsAr, practiceAnswer, practiceExplanation, ...rest } = lesson;
        return { ...rest, practice: practiceProblems(lesson) };
      });
      const edits: Edits = {
        _id: chapterId, chapterId, courseId: chapter.courseId, opened: newId(), revision: 1, state: 'open',
        module: copy({ ...body(chapter), quizLength: chapter.quizLength ?? null }),
        lessons: copy(lessons),
        questions: copy(await this.ordered('questions', chapter.quizQuestions)),
      };
      try {
        await this.in(EDITS).insertOne(edits);
      } catch (error) {
        if (error?.code === 11000) throw new ConflictException('This module already has draft edits');
        throw error;
      }
      return this.view(edits);
    });
  }

  view({ chapterId, module, lessons, questions }: Edits) {
    return { ...module, id: chapterId, lessons: lessons.map((l) => l.id), quizQuestions: questions.map((q) => q.id) };
  }

  async discard(id: string) {
    const { _id } = await this.find(id);
    if ((await this.in(EDITS).deleteOne({ _id, state: 'open' })).deletedCount === 0) throw busy();
    await dropSchedules(this.repo, { chapterId: _id });
    return true;
  }

  private async write(edits: Edits) {
    const { modifiedCount } = await this.in(EDITS).updateOne(
      { _id: edits._id, revision: edits.revision, state: 'open' },
      { $set: { module: edits.module, lessons: edits.lessons, questions: edits.questions, revision: edits.revision + 1 } },
    );
    if (modifiedCount === 0) throw busy();
  }

  private item(edits: Edits, kind: Content, id: string) {
    const found = edits[kind].find((d) => d.id === id);
    if (!found) throw missing();
    return found;
  }

  private checkLink(edits: Edits, changes: Doc) {
    if (changes.lessonId === undefined) return;
    if (!changes.lessonId) changes.lessonId = null;
    else if (!edits.lessons.some((l) => l.id === changes.lessonId)) {
      throw new BadRequestException('An exam question can only link to a lesson of its own module');
    }
  }

  /* The same operations the editors use on live content. Incomplete work is kept. */

  async updateModule(id: string, dto: Doc) {
    const edits = await this.find(id);
    edits.module = { ...edits.module, ...copy(pick(dto, SETTINGS)) };
    await this.write(edits);
    return this.view(edits);
  }

  async reorder(id: string, kind: Content, ids: unknown) {
    const edits = await this.find(id);
    const current = new Map(edits[kind].map((d) => [d.id, d]));
    if (!Array.isArray(ids) || ids.length !== current.size || new Set(ids).size !== current.size || ids.some((x) => !current.has(x))) {
      throw new BadRequestException(kind === 'lessons'
        ? 'Lesson order must include each lesson of this module once'
        : 'Question order must include each exam question of this module once');
    }
    edits[kind] = ids.map((x, i) => (kind === 'lessons' ? { ...current.get(x), sortNumber: i + 1 } : current.get(x)!));
    await this.write(edits);
    return this.view(edits);
  }

  async content(id: string, kind: Content) {
    return (await this.find(id))[kind];
  }

  async findContent(id: string, kind: Content, itemId: string) {
    return this.item(await this.find(id), kind, itemId);
  }

  async add(id: string, kind: Content, dto: Doc) {
    const edits = await this.find(id);
    const { chapterId, courseId, ...given } = copy(defined(dto));
    let added: Doc;
    if (kind === 'lessons') {
      added = { ...body(given), practice: withProblemIds(given.practice), sortNumber: edits.lessons.length + 1, id: newId() };
    } else {
      this.checkLink(edits, given);
      added = { ...withKey(body(given)), chapterId: edits.chapterId, courseId: edits.courseId, id: newId() };
    }
    edits[kind].push(copy(added));
    await this.write(edits);
    return added;
  }

  async edit(id: string, kind: Content, itemId: string, dto: Doc) {
    const edits = await this.find(id);
    const before = this.item(edits, kind, itemId);
    const { chapterId, courseId, ...given } = body(copy(defined(dto)));
    let after: Doc;
    if (kind === 'lessons') {
      if (given.practice !== undefined) {
        given.practice = withProblemIds(given.practice, before.practice ?? []);
        const live = await this.in('lessons').findOne({ _id: new ObjectId(itemId) });
        if (live) given.practice = withProblemIds(given.practice, practiceProblems(live));
      }
      after = { ...before, ...given };
    } else {
      this.checkLink(edits, given);
      const kindNow = given.kind === undefined ? kindOf(before) : kindOf(given);
      after = kindNow === kindOf(before)
        ? { ...before, ...withKey({ ...storedKey(before), ...given, kind: kindNow }) }
        : { ...withKey({ ...withoutKey(before), options: [], optionsAr: [], answer: [], ...given }), id: newId() };
    }
    edits[kind] = edits[kind].map((d) => (d === before ? copy(after) : d));
    await this.write(edits);
    return after;
  }

  async remove(id: string, kind: Content, itemId: string) {
    const edits = await this.find(id);
    this.item(edits, kind, itemId);
    edits[kind] = edits[kind].filter((d) => d.id !== itemId);
    if (kind === 'lessons') edits.questions = edits.questions.map((q) => (q.lessonId === itemId ? { ...q, lessonId: null } : q));
    await this.write(edits);
    return true;
  }

  /* Applying */

  private planned(edits: Edits, live: Doc) {
    const chapter = { ...body(live), ...pick(edits.module, SETTINGS) };
    for (const kind of ['lessons', 'questions'] as const) chapter[LIST[kind]] = edits[kind].map((d) => d.id);
    return chapter;
  }

  async check(edits: Edits) {
    const change: Change = {
      adding: true,
      chapters: { [edits.chapterId]: this.planned(edits, {}) },
      lessons: Object.fromEntries(edits.lessons.map((d) => [d.id, body(d)])),
      questions: Object.fromEntries(edits.questions.map((d) => [d.id, { kind: 'choice', ...body(d) }])),
    };
    const problems = await courseProblems(this.repo, [edits.chapterId], change, true);
    if (problems.length) throw new BadRequestException(['These draft edits cannot be applied yet.', ...problems]);
  }

  /** Shows every change of the draft to students together, once. */
  async apply(id: string, claim?: (edits: Edits) => Promise<void>) {
    const _id = toObjectId(id).toHexString();
    await alone(async () => {
      const stuck = await this.in(EDITS).findOne({ _id });
      if (stuck && stuck.state !== 'open') await this.rollBack(stuck);
      const edits = await this.find(_id);
      await claim?.(edits);
      const live = await this.in('chapters').findOne({ _id: new ObjectId(_id) });
      const course = await this.in('courses').findOne({ _id: new ObjectId(edits.courseId) });
      if (!live || !course) throw missing();
      await this.check(edits);

      const chapter = this.planned(edits, live);
      const steps: Step[] = [];
      for (const kind of ['lessons', 'questions'] as const) {
        const old: Doc[] = await this.in(kind).find({ _id: { $in: objectIds(live[LIST[kind]]) } }).toArray();
        const oldById = new Map(old.map((d) => [d._id.toHexString() as string, body(d)]));
        edits[kind].forEach((d, i) => steps.push({
          collection: kind, id: d.id, before: oldById.get(d.id) ?? null,
          after: kind === 'lessons' ? { ...body(d), sortNumber: i + 1 } : body(d),
        }));
        for (const [gone, before] of oldById) {
          if (!chapter[LIST[kind]].includes(gone)) steps.push({ collection: kind, id: gone, before, after: null });
        }
      }
      steps.push({ collection: 'chapters', id: _id, before: body(live), after: chapter });
      const moves = await this.moves(course.chapters ?? [], edits.courseId, _id, live.lessons ?? [], chapter);

      // Attempts without a stored copy keep what they were asked. This is harmless if applying fails.
      await keepEarlierOrder(this.repo, _id, live.quizQuestions ?? [], [], true);

      const claimed = await this.in(EDITS).updateOne(
        { _id, revision: edits.revision, state: 'open' },
        { $set: { state: 'applying', undo: steps, moves } },
      );
      if (claimed.modifiedCount === 0) throw busy();
      const applying: Edits = { ...edits, undo: steps, moves };
      try {
        for (const step of steps) await this.put(step, step.after);
        for (const move of moves) await this.move(move, move.after, []);
        // Removing the draft in one write commits everything and uses the draft up.
        if ((await this.in(EDITS).deleteOne({ _id, state: 'applying' })).deletedCount === 0) throw busy();
      } catch (error) {
        // If undoing fails too, no request gets through until a retry succeeds.
        await repair(() => this.rollBack(applying));
        throw error;
      }
      // Any schedule left behind no longer matches a set of edits and is ignored.
      await dropSchedules(this.repo, { chapterId: _id }).catch(() => undefined);
    });
    const live = await this.in('chapters').findOne({ _id: new ObjectId(_id) });
    return { ...body(live), id: _id } as Doc;
  }

  /** Where each student in the module stands afterwards. Removed lessons shift them as direct deletion does. */
  private async moves(order: string[], courseId: string, chapterId: string, before: string[], chapter: Doc): Promise<Move[]> {
    const now = await liveModules(this.repo, order);
    const hasExam = chapter.quizDuration > 0 && chapter.quizQuestions.length > 0;
    const after: ModuleSize[] = now.map((m) => (m.id === chapterId ? { id: m.id, hasExam, count: chapter.lessons.length + (hasExam ? 1 : 0) } : m));
    const moves: Move[] = [];
    for (const enrollment of await this.in('users-enrolled-courses').find({ courseId }).toArray()) {
      const position = enrollment as Position;
      if (anchor(position, now).currentChapter !== chapterId) continue;
      const stored = position.lessonNum ?? 1;
      const removedBefore = before.slice(0, stored - 1).filter((lesson) => !chapter.lessons.includes(lesson)).length;
      const fixed = { ...position, ...anchor(position, now) };
      // Settling decides from the stored number whether a student has begun, as after a direct deletion.
      const next = settle(fixed, after, stored - removedBefore);
      if (!isAnchored(position) || !isSettled(position, after, next)) {
        const changes = storedStanding(fixed, after, next);
        const value = (key: string) => key.split('.').reduce((v: any, k) => v?.[k], enrollment);
        const keys = Object.keys(changes);
        moves.push({
          id: enrollment._id.toHexString(),
          after: changes,
          before: Object.fromEntries(keys.filter((k) => value(k) !== undefined).map((k) => [k, value(k)])),
          cleared: keys.filter((k) => value(k) === undefined),
        });
      }
    }
    return moves;
  }

  private async put({ collection, id }: Step, value: Doc | null) {
    const target = this.in(collection);
    const _id = new ObjectId(id);
    if (value === null) await target.deleteOne({ _id });
    else if ((await target.replaceOne({ _id }, value)).matchedCount === 0) await target.insertOne({ _id, ...value });
  }

  private async rollBack(edits: Edits) {
    // A draft that is gone was applied after all.
    if (!(await this.in(EDITS).findOne({ _id: edits._id, state: 'applying' }))) return;
    for (const move of edits.moves ?? []) await this.move(move, move.before, move.cleared);
    for (const step of [...(edits.undo ?? [])].reverse()) await this.put(step, step.before);
    await this.in(EDITS).updateOne({ _id: edits._id, state: 'applying' }, { $set: { state: 'open', revision: edits.revision + 1 }, $unset: { undo: '', moves: '' } });
  }

  private async move({ id }: Move, values: Doc, cleared: string[]) {
    const update: Doc = Object.keys(values).length ? { $set: values } : {};
    if (cleared.length) update.$unset = Object.fromEntries(cleared.map((key) => [key, '']));
    await this.in('users-enrolled-courses').updateOne({ _id: new ObjectId(id) }, update);
  }
}
