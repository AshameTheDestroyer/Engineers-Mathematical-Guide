import { randomInt } from 'crypto';
import { AnswerKey, hasEntry, storedKey } from 'src/answers/answer-key';
import { LocalString } from 'src/utils/local-string';
import { toPublicQuestion } from './exam-grading';
import { Question } from './entities/question.entity';

/** An exam question as it was when a student drew it. */
export type ExamQuestion = AnswerKey & {
  id: string;
  question: LocalString;
  options: string[];
  optionsAr: string[];
  answer: string[];
  explanation: LocalString;
  XP: number;
  lessonId?: string | null;
};

const both = (value: LocalString | undefined): LocalString =>
  typeof value === 'string' ? value : { en: value?.en ?? '', ar: value?.ar ?? '' };

export function copyQuestion(question: Question): ExamQuestion {
  return {
    ...storedKey(question),
    id: question.id.toHexString(),
    question: both(question.question),
    options: [...(question.options ?? [])],
    optionsAr: [...(question.optionsAr ?? [])],
    answer: [...(question.answer ?? [])],
    explanation: both(question.explanation),
    XP: question.XP ?? 0,
    lessonId: question.lessonId ?? null,
  };
}

/** Moves each choice together with its Arabic text. The key names choices by text, so it still holds. */
export function shuffleChoices(question: Question, copy: ExamQuestion): ExamQuestion {
  const count = copy.options.length;
  if (question.keepOrder === true || hasEntry(copy) || count < 2 || count > 4) return copy;
  const order = copy.options.map((_, i) => i);
  for (let i = count - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [order[i], order[j]] = [order[j], order[i]];
  }
  return {
    ...copy,
    options: order.map((i) => copy.options[i]),
    optionsAr: copy.optionsAr.length ? order.map((i) => copy.optionsAr[i] ?? '') : [],
  };
}

/** The copy without its key; graded attempts carry the key in their result. */
export const publicCopy = ({ lessonId, ...question }: ExamQuestion) => toPublicQuestion(question);
