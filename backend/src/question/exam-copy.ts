import { AnswerKey, storedKey } from 'src/answers/answer-key';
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

/** The copy without its key; graded attempts carry the key in their result. */
export const publicCopy = ({ lessonId, ...question }: ExamQuestion) => toPublicQuestion(question);
