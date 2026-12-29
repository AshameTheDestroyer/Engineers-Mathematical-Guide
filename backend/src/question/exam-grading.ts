import { AnswerKey, Entry, hasEntry, isRight, readEntry, shapeOf } from 'src/answers/answer-key';
import { Question } from './entities/question.entity';

export type ExamAnswer = number | number[] | Entry | null;

const KEY_FIELDS = ['kind', 'expected', 'tolerance', 'rows', 'columns', 'entries', 'rejected'] as const;

export function withoutKey<T extends object>(value: T): T {
  const rest = { ...value } as any;
  for (const field of KEY_FIELDS) delete rest[field];
  return rest;
}

export const PASSING_GRADE = 70;

/** The exam screen shows at most four options. */
export function correctOptions(question: Pick<Question, 'options' | 'answer'>): number[] {
  const options = (question.options ?? []).slice(0, 4);
  const correct = (question.answer ?? [])
    .map((answer) => options.indexOf(answer))
    .filter((index) => index >= 0);
  return [...new Set(correct)];
}

export function toPublicQuestion<T extends Pick<Question, 'options' | 'answer' | 'explanation'> & AnswerKey>(question: T) {
  const { answer, explanation, ...rest } = withoutKey(question);
  delete (rest as any).keepOrder;
  if (hasEntry(question)) return { ...rest, ...shapeOf(question), options: [], optionsAr: [], multiple: false };
  return { ...rest, multiple: correctOptions(question).length > 1 };
}

export function sanitizeAnswer(value: unknown, multiple: boolean): ExamAnswer {
  const valid = (v: unknown): v is number =>
    Number.isInteger(v) && (v as number) >= 0 && (v as number) <= 3;
  if (multiple) {
    return Array.isArray(value) ? [...new Set(value.filter(valid))] : [];
  }
  return valid(value) ? value : null;
}

type Gradable = Pick<Question, 'options' | 'answer'> & AnswerKey;

/** Keeps a storable answer. An unreadable typed entry leaves its question unanswered. */
export function sanitizeFor(question: Gradable, value: unknown): ExamAnswer {
  return hasEntry(question) ? readEntry(question, value) : sanitizeAnswer(value, correctOptions(question).length > 1);
}

/** The share of a question's points that an answer earns. */
export function shareFor(question: Gradable, answer: ExamAnswer): number {
  if (hasEntry(question)) return isRight(question, answer) ? 1 : 0;
  const correct = correctOptions(question);
  const chosen = Array.isArray(answer) ? answer : [answer];
  const hits = chosen.filter((c) => c != null && correct.includes(c as number)).length;
  const misses = chosen.length - hits;
  return Math.max(0, (hits - misses) / (correct.length || 1));
}

export function gradeExam(questions: (Gradable & { XP: number })[], answers: ExamAnswer[]) {
  if (questions.length === 0) {
    return { grade: 0, XP: 0, passed: false };
  }
  let possible = 0;
  let gained = 0;
  questions.forEach((question, i) => {
    const points = Math.max(0, Math.round(question.XP ?? 0));
    possible += points;
    gained += points * shareFor(question, answers[i]);
  });
  const grade = Number((possible > 0 ? (gained / possible) * 100 : 0).toFixed(2));
  return {
    grade,
    XP: Math.ceil(Number(gained.toFixed(2))),
    passed: grade >= PASSING_GRADE,
  };
}
