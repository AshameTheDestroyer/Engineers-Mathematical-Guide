import { Question } from './entities/question.entity';

export type ExamAnswer = number | number[] | null;

export const PASSING_GRADE = 70;

/** The exam screen shows at most four options. */
export function correctOptions(question: Pick<Question, 'options' | 'answer'>): number[] {
  const options = (question.options ?? []).slice(0, 4);
  const correct = (question.answer ?? [])
    .map((answer) => options.indexOf(answer))
    .filter((index) => index >= 0);
  return [...new Set(correct)];
}

export function toPublicQuestion<T extends Pick<Question, 'options' | 'answer' | 'explanation'>>(question: T) {
  const { answer, explanation, ...rest } = question;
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

export function gradeExam(questions: Pick<Question, 'options' | 'answer' | 'XP'>[], answers: ExamAnswer[]) {
  if (questions.length === 0) {
    return { grade: 0, XP: 0, passed: false };
  }
  let possible = 0;
  let gained = 0;
  questions.forEach((question, i) => {
    const points = Math.max(0, Math.round(question.XP ?? 0));
    const correct = correctOptions(question);
    const answer = answers[i];
    const chosen = Array.isArray(answer) ? answer : [answer];
    const hits = chosen.filter((c) => c != null && correct.includes(c)).length;
    const misses = chosen.length - hits;
    possible += points;
    gained += points * Math.max(0, (hits - misses) / (correct.length || 1));
  });
  const grade = Number((possible > 0 ? (gained / possible) * 100 : 0).toFixed(2));
  return {
    grade,
    XP: Math.ceil(Number(gained.toFixed(2))),
    passed: grade >= PASSING_GRADE,
  };
}
