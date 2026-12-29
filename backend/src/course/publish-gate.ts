import { nameInMessage as nameOf } from 'src/refusals/titles';
import { BadRequestException } from '@nestjs/common';
import { ObjectId } from 'mongodb';
import { MongoRepository, ObjectLiteral } from 'typeorm';
import { collectionOf, defined, objectIds } from 'src/utils/collections';
import { correctOptions } from 'src/question/exam-grading';
import { validLength } from 'src/question/exam-draw';
import { UserRole } from 'src/utils/types';
import { Chapter } from 'src/chapter/entities/chapter.entity';
import { validLimit, validWait } from 'src/user-enrolled-courses/retakes';
import { hasEntry, keyFaults } from 'src/answers/answer-key';
import { isTyped, practiceKeyFaults, MAX_CHOICES, MIN_CHOICES, practiceProblems, validChoiceCount } from 'src/lesson/lesson-public';
import { Lesson } from 'src/lesson/entities/lesson.entity';
import { Question } from 'src/question/entities/question.entity';

type Repo = MongoRepository<ObjectLiteral>;
type Text = { en?: string; ar?: string } | string | null | undefined;
type Kind = 'chapters' | 'lessons' | 'questions';

/** A change that has not been written yet. A null value removes the document. */
export type Change = Partial<Record<Kind, Record<string, object | null>>> & {
  /** Overrides may add documents under their own ids. */
  adding?: boolean;
};

const NEW_ID = '000000000000000000000000';

const filled = (value: unknown) => typeof value === 'string' && value.trim() !== '';
const both = (value: Text) =>
  value != null && typeof value === 'object' && filled(value.en) && filled(value.ar);
const list = <T>(value: T[] | undefined | null): T[] => (Array.isArray(value) ? value : []);

function plain<T extends object>(value: T): T {
  const { id, _id, ...rest } = value as any;
  return defined(rest) as T;
}

function hasOptions(en: string[], ar: string[]) {
  return validChoiceCount(en.length) && ar.length === en.length && en.every(filled) && ar.every(filled);
}

export function lessonProblems(lesson: Partial<Lesson>): string[] {
  const problems: string[] = [];
  if (!both(lesson.title)) problems.push('a title in English and Arabic');
  if (!both(lesson.content)) problems.push('teaching text in English and Arabic');
  const practice = practiceProblems(lesson);
  if (practice.length === 0) problems.push('at least one practice problem');
  practice.forEach((problem, n) => {
    const missing: string[] = [];
    if (!both(problem.question)) missing.push('a question in English and Arabic');
    if (isTyped(problem)) {
      missing.push(...practiceKeyFaults(problem));
    } else {
      const options = list(problem.options);
      if (!validChoiceCount(options.length)) {
        missing.push(`${MIN_CHOICES} to ${MAX_CHOICES} choices (it has ${options.length})`);
      } else if (!hasOptions(options, list(problem.optionsAr))) {
        missing.push('every choice in English and Arabic');
      }
      const answer = list(problem.answer);
      if (answer.length === 0 || answer.some((i) => !Number.isInteger(i) || i < 0 || i >= options.length)) {
        missing.push('a correct choice');
      }
    }
    if (!both(problem.explanation)) missing.push('an explanation in English and Arabic');
    if (missing.length) problems.push(`practice problem ${n + 1} to have ${missing.join(', ')}`);
  });
  return problems;
}

export function questionProblems(question: Partial<Question>): string[] {
  const problems: string[] = [];
  if (!both(question.question)) problems.push('question text in English and Arabic');
  const options = list(question.options);
  if (hasEntry(question)) {
    problems.push(...keyFaults(question));
  } else {
    if (!hasOptions(options, list(question.optionsAr)) || options.length > 4) {
      problems.push('two to four choices, each in English and Arabic');
    }
    const answer = list(question.answer);
    if (answer.length === 0 || correctOptions({ options, answer }).length !== new Set(answer).size) {
      problems.push('a correct choice');
    }
  }
  if (!both(question.explanation)) problems.push('an explanation in English and Arabic');
  if (!((question.XP ?? 0) >= 1)) problems.push('at least 1 point');
  return problems;
}

async function load<T>(repo: Repo, kind: Kind, ids: string[], change: Change): Promise<Map<string, T>> {
  const overrides = change[kind] ?? {};
  const docs = await collectionOf(repo, kind).find({ _id: { $in: objectIds(ids) } }).toArray();
  const byId = new Map<string, T>(docs.map(({ _id, ...doc }) => [(_id as ObjectId).toHexString(), doc as T]));
  for (const [id, override] of Object.entries(overrides)) {
    if (override === null) byId.delete(id);
    else if (byId.has(id) || id === NEW_ID || change.adding) byId.set(id, { ...byId.get(id), ...plain(override) } as T);
  }
  return byId;
}

/** Refuses retake rules outside their range. */
export function retakeFaults(chapter: Pick<Chapter, 'attemptLimit' | 'retakeWait'>, where = `Module "${nameOf((chapter as Chapter).title, '…')}"`) {
  const faults: string[] = [];
  if (chapter.attemptLimit != null && !validLimit(chapter.attemptLimit)) faults.push(`${where} needs an attempt limit that is a whole number from 1 to 1000.`);
  if (chapter.retakeWait != null && !validWait(chapter.retakeWait)) faults.push(`${where} needs a waiting period that is a whole number of minutes from 1 to 525600.`);
  return faults;
}

export function assertRetakeRules(chapter: Partial<Chapter>) {
  const faults = retakeFaults(chapter);
  if (faults.length) throw new BadRequestException(faults);
}

/** Lists everything a course still needs before students can take it. Drafts count only when asked for. */
export async function courseProblems(repo: Repo, chapterIds: string[] = [], change: Change = {}, withDrafts = false): Promise<string[]> {
  const removed = change.chapters ?? {};
  const stored = list(chapterIds).filter((id) => removed[id] !== null);
  const chapters = await load<Chapter>(repo, 'chapters', stored, change);
  const ids = withDrafts ? stored : stored.filter((id) => chapters.get(id)?.draft !== true);
  if (!withDrafts) for (const [id, chapter] of chapters) if (chapter.draft === true) chapters.delete(id);
  if (ids.length === 0) return ['Add at least one module.'];

  const all = [...chapters.values()];
  const [lessons, questions] = await Promise.all([
    load<Lesson>(repo, 'lessons', all.flatMap((c) => list(c.lessons)), change),
    load<Question>(repo, 'questions', all.flatMap((c) => list(c.quizQuestions)), change),
  ]);
  const kept = (kind: Kind, values: string[] | undefined) =>
    list(values).filter((id) => change[kind]?.[id] !== null);

  const problems: string[] = [];
  ids.forEach((id, index) => {
    const chapter = chapters.get(id);
    if (!chapter) {
      problems.push(`Module ${index + 1} does not exist.`);
      return;
    }
    const where = `Module "${nameOf(chapter.title, String(index + 1))}"`;
    if (!both(chapter.title) || !both(chapter.description)) {
      problems.push(`${where} needs a title and description in English and Arabic.`);
    }
    const lessonIds = kept('lessons', chapter.lessons);
    if (lessonIds.length === 0) problems.push(`${where} needs at least one lesson.`);
    lessonIds.forEach((lessonId, i) => {
      const lesson = lessons.get(lessonId);
      if (!lesson) {
        problems.push(`${where}: lesson ${i + 1} does not exist.`);
        return;
      }
      const missing = lessonProblems(lesson);
      if (missing.length) problems.push(`${where}, lesson "${nameOf(lesson.title, String(i + 1), 'lesson')}" needs ${missing.join('; ')}.`);
    });
    if (!((chapter.quizDuration ?? 0) > 0)) problems.push(`${where} needs an exam duration above 0 minutes.`);
    problems.push(...retakeFaults(chapter, where));
    const questionIds = kept('questions', chapter.quizQuestions);
    if (questionIds.length === 0) problems.push(`${where} needs at least one exam question.`);
    const length = chapter.quizLength;
    if (length != null && !validLength(length, questionIds.length)) {
      const left = questionIds.length;
      if (left > 0 && left < list(chapter.quizQuestions).length && Number.isInteger(length) && length > left) {
        problems.push(`${where} asks ${length} questions per attempt, and deleting this question would leave only ${left}. Lower questions per attempt to ${left} or fewer first.`);
        return;
      }
      const range = questionIds.length ? `from 1 to ${questionIds.length}` : 'only once the module has questions';
      problems.push(`${where} needs questions per attempt to be a whole number ${range}, no more than its ${questionIds.length} exam question(s). It is set to ${length}.`);
    }
    questionIds.forEach((questionId, i) => {
      const question = questions.get(questionId);
      if (!question) problems.push(`${where}: exam question ${i + 1} does not exist.`);
      const missing = question ? questionProblems(question) : [];
      if (missing.length) problems.push(`${where}, exam question ${i + 1} needs ${missing.join('; ')}.`);
    });
  });
  return problems;
}

export const TEXT_FIELDS = ['title', 'description', 'detailedDescription', 'showcaseNotice'] as const;
type CourseText = { title?: any; description?: any; detailedDescription?: any; [key: string]: any };

const has = (value: Text, language: 'en' | 'ar') =>
  value != null && typeof value === 'object' && filled(value[language]);

/** Lists the text of the course itself that is still missing. */
export function courseTextProblems(course: CourseText): string[] {
  const problems: string[] = [];
  for (const field of ['title', 'description'] as const) {
    if (!has(course[field], 'en')) problems.push(`The course needs an English ${field}.`);
    if (!has(course[field], 'ar')) problems.push(`The course needs an Arabic ${field}.`);
  }
  if (has(course.detailedDescription, 'en') && !has(course.detailedDescription, 'ar')) {
    problems.push('The course needs an Arabic detailed description because the English one is filled in.');
  }
  if (course.showcase === true) {
    if (!has(course.showcaseNotice, 'en')) problems.push('This showcase course needs an English showcase notice.');
    if (!has(course.showcaseNotice, 'ar')) problems.push('This showcase course needs an Arabic showcase notice.');
  }
  return problems;
}

export async function assertPublishable(
  repo: Repo,
  course: CourseText & { chapters?: any },
  mode: 'create' | 'publish' | 'edit' = 'publish',
) {
  const problems = [...courseTextProblems(course), ...(await courseProblems(repo, course.chapters ?? [], {}, mode !== 'edit'))];
  if (problems.length === 0) return;
  if (mode === 'edit') {
    throw new BadRequestException([
      'This change was not saved because the course is published.',
      ...problems,
      'To make this change, unpublish the course first.',
    ]);
  }
  if (mode === 'create') problems.push('Create the course as unpublished, add its content, then publish it.');
  throw new BadRequestException(['This course cannot be published yet.', ...problems]);
}

/** Refuses a change that would leave a published course incomplete. */
export async function assertStaysComplete(repo: Repo, filter: object, change: Change) {
  const courses = await collectionOf(repo, 'courses').find({ ...filter, published: true }).toArray();
  for (const course of courses) {
    const ids: string[] = list<string>(course.chapters);
    const problems = await courseProblems(repo, ids, change);
    if (problems.length > 0) {
      const fixable = problems.every((problem) => problem.includes('Lower questions per attempt'));
      throw new BadRequestException([
        'This change was not saved because the course is published.',
        ...problems,
        ...(fixable ? [] : ['To make this change, unpublish the course first.']),
      ]);
    }
  }
}

export async function assertChapterChange(
  repo: Repo,
  field: 'lessons' | 'quizQuestions',
  id: string,
  value: object | null,
) {
  const chapters = (await collectionOf(repo, 'chapters').find({ [field]: id }).toArray()).filter((c) => c.draft !== true);
  if (chapters.length === 0) return;
  await assertStaysComplete(
    repo,
    { chapters: { $in: chapters.map((c) => c._id.toHexString()) } },
    { [field === 'lessons' ? 'lessons' : 'questions']: { [id]: value } },
  );
}

export async function assertAddition(repo: Repo, chapterId: string, field: 'lessons' | 'quizQuestions', value: object) {
  const chapter = await collectionOf(repo, 'chapters').findOne({ _id: new ObjectId(chapterId) });
  if (!chapter || chapter.draft === true) return;
  await assertStaysComplete(repo, { chapters: chapterId }, {
    chapters: { [chapterId]: { [field]: [...list<string>(chapter[field]), NEW_ID] } },
    [field === 'lessons' ? 'lessons' : 'questions']: { [NEW_ID]: value },
  });
}

export async function assertReleasable(repo: Repo, chapterId: string) {
  const problems = await courseProblems(repo, [chapterId], {}, true);
  if (problems.length > 0) throw new BadRequestException(['This module cannot be released yet.', ...problems]);
}

/** Draft modules with what they hold, which only admins may read. */
export async function drafts(repo: Repo) {
  const found = await collectionOf(repo, 'chapters').find({ draft: true }).toArray();
  return {
    chapters: new Set<string>(found.map((c) => c._id.toHexString())),
    lessons: new Set<string>(found.flatMap((c) => list<string>(c.lessons))),
    questions: new Set<string>(found.flatMap((c) => list<string>(c.quizQuestions))),
  };
}

export async function isAdmin(repo: Repo, userId?: string) {
  if (!userId) return false;
  const user = await collectionOf(repo, 'users').findOne({ _id: { $in: objectIds([userId]) } });
  return user?.role === UserRole.ADMIN;
}

/** A published showcase catalog entry may be listed before it has modules. */
export async function courseIsOffered(repo: Repo, course: { published?: boolean; showcase?: boolean; chapters?: string[] } & CourseText): Promise<boolean> {
  if (course.published !== true || courseTextProblems(course).length > 0) return false;
  const chapters = list(course.chapters);
  if (course.showcase === true && chapters.length === 0) return true;
  return (await courseProblems(repo, chapters)).length === 0;
}

/** Ids of the given courses whose content non-admins may read. */
export async function offeredCourses(repo: Repo, ids: string[]): Promise<Set<string>> {
  const offered = new Set<string>();
  if (ids.length === 0) return offered;
  const courses = await collectionOf(repo, 'courses').find({ _id: { $in: objectIds(ids) }, published: true }).toArray();
  for (const course of courses) {
    if (await courseIsOffered(repo, course)) offered.add(course._id.toHexString());
  }
  return offered;
}
