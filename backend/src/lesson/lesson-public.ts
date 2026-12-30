import { randomBytes } from 'crypto';
import { hasEntry, keyFaults, kindOf, shapeOf, storedKey } from 'src/answers/answer-key';
import { generatedFaults, isGenerated, storedParameters } from 'src/answers/generated';
import { Lesson, PracticeProblem } from './entities/lesson.entity';

export function lessonHasTeachingContent(lesson: Pick<Lesson, 'content' | 'type' | 'video'>): boolean {
  const en = typeof lesson.content === 'string' ? lesson.content : lesson.content?.en;
  const ar = typeof lesson.content === 'string' ? '' : lesson.content?.ar;
  return Boolean((en ?? '').trim() || (ar ?? '').trim());
}

/** The id of the one problem a lesson had before lessons held a list. */
export const FIRST_PROBLEM = '1';

/** The range of choices allowed in a practice problem, shared with exam questions. */
export const MIN_CHOICES = 2;
export const MAX_CHOICES = 4;
export const validChoiceCount = (count: number) => count >= MIN_CHOICES && count <= MAX_CHOICES;

const textOf = (value: any): string => (typeof value === 'string' ? value : value?.en || value?.ar) ?? '';
const listOf = <T>(value: T[] | null | undefined): T[] => (Array.isArray(value) ? value : []);

export function practiceProblems(lesson: Partial<Lesson>): PracticeProblem[] {
  if (Array.isArray(lesson.practice)) return lesson.practice.filter((problem) => problem != null);
  const legacy: PracticeProblem = {
    id: FIRST_PROBLEM,
    question: lesson.practiceQuestion,
    options: lesson.practiceOptions,
    optionsAr: lesson.practiceOptionsAr,
    answer: lesson.practiceAnswer,
    explanation: lesson.practiceExplanation,
  };
  const used = textOf(legacy.question).trim() || textOf(legacy.explanation).trim() ||
    listOf(legacy.options).length || listOf(legacy.optionsAr).length;
  return used ? [legacy] : [];
}

export const isTyped = (problem: Partial<PracticeProblem>) => hasEntry(problem);
export const practiceKeyFaults = (problem: PracticeProblem) => (isGenerated(problem) ? generatedFaults(problem) : keyFaults(problem));
const validKey = (problem: PracticeProblem) => practiceKeyFaults(problem).length === 0;

/**
 * Gives every saved problem a stable id, so solved problems survive edits and reordering.
 * A problem that changes kind becomes a new one.
 */
export function withProblemIds(problems: Partial<PracticeProblem>[] | null, saved: PracticeProblem[] = []): PracticeProblem[] {
  const seen = new Set<string>();
  const before = new Map(saved.map((problem) => [problem.id, kindOf(problem)]));
  return listOf(problems).filter((problem) => problem != null).map((problem) => {
    const kind = kindOf(problem);
    const id = problem.id && /^[\w-]{1,40}$/.test(problem.id) && !seen.has(problem.id) &&
      (before.get(problem.id) ?? kind) === kind
      ? problem.id
      : randomBytes(6).toString('hex');
    seen.add(id);
    const key = storedKey(problem);
    if (key) {
      return {
          id,
          ...key,
          ...(isGenerated(problem) ? { parameters: storedParameters(problem.parameters!) } : {}),
          question: { en: problem.question?.en ?? '', ar: problem.question?.ar ?? '' },
          explanation: { en: problem.explanation?.en ?? '', ar: problem.explanation?.ar ?? '' },
      };
    }
    return {
      id,
      question: { en: problem.question?.en ?? '', ar: problem.question?.ar ?? '' },
      options: listOf(problem.options),
      optionsAr: listOf(problem.optionsAr),
      answer: listOf(problem.answer),
      explanation: { en: problem.explanation?.en ?? '', ar: problem.explanation?.ar ?? '' },
    };
  });
}

/** The problems a student can answer. */
export function solvableProblems(lesson: Partial<Lesson>): PracticeProblem[] {
  return practiceProblems(lesson).filter((problem) => {
    if (isTyped(problem)) return textOf(problem.question).trim() !== '' && validKey(problem);
    const options = listOf(problem.options);
    const answer = listOf(problem.answer);
    return textOf(problem.question).trim() !== '' && validChoiceCount(options.length) &&
      answer.length > 0 && answer.every((i) => Number.isInteger(i) && i >= 0 && i < options.length);
  });
}

export const solvedKey = (lessonId: string, problemId: string) => `${lessonId}:${problemId}`;

export function solvedProblems(lesson: Lesson, solved: string[] = []): string[] {
  const id = lesson.id.toHexString();
  return solvableProblems(lesson)
    .map((problem) => problem.id)
    .filter((problem) => solved.includes(solvedKey(id, problem)) || (problem === FIRST_PROBLEM && solved.includes(id)));
}

export function hasSolvedAll(lesson: Lesson, solved: string[] = []): boolean {
  return solvedProblems(lesson, solved).length === solvableProblems(lesson).length;
}

const withoutLegacy = ({ practiceQuestion, practiceOptions, practiceOptionsAr, practiceAnswer, practiceExplanation, ...rest }: Lesson) => rest;

export function toAdminLesson(lesson: Lesson) {
  return { ...withoutLegacy(lesson), practice: practiceProblems(lesson) };
}

export function toPublicLesson(lesson: Lesson) {
  return {
    ...withoutLegacy(lesson),
    practice: solvableProblems(lesson).map((problem) => {
      const { id, question, options, optionsAr, answer } = problem;
      if (isTyped(problem)) return { id, ...shapeOf(problem), ...(isGenerated(problem) ? { generated: true } : {}), question, options: [], optionsAr: [], multiple: false };
      return {
        id,
        question,
        options,
        optionsAr: optionsAr ?? [],
        multiple: (answer ?? []).length > 1,
      };
    }),
    ready: lessonHasTeachingContent(lesson),
  };
}

export function answersMatch(chosen: number[], correct: number[]): boolean {
  const a = [...new Set(chosen)].sort((x, y) => x - y);
  const b = [...new Set(correct)].sort((x, y) => x - y);
  return a.length === b.length && a.every((value, i) => value === b[i]);
}
