import { Lesson } from './entities/lesson.entity';

export function lessonHasTeachingContent(lesson: Pick<Lesson, 'content' | 'type' | 'video'>): boolean {
  const en = typeof lesson.content === 'string' ? lesson.content : lesson.content?.en;
  const ar = typeof lesson.content === 'string' ? '' : lesson.content?.ar;
  return Boolean((en ?? '').trim() || (ar ?? '').trim());
}

export function lessonHasPractice(lesson: Pick<Lesson, 'practiceQuestion' | 'practiceOptions' | 'practiceAnswer'>): boolean {
  const question = lesson.practiceQuestion;
  const text = typeof question === 'string' ? question : question?.en || question?.ar;
  return Boolean(text?.trim() && (lesson.practiceOptions ?? []).length >= 2 && (lesson.practiceAnswer ?? []).length > 0);
}

export function toPublicLesson(lesson: Lesson) {
  const { practiceAnswer, ...rest } = lesson;
  return {
    ...rest,
    practiceMultiple: (practiceAnswer ?? []).length > 1,
    ready: lessonHasTeachingContent(lesson),
  };
}

export function answersMatch(chosen: number[], correct: number[]): boolean {
  const a = [...new Set(chosen)].sort((x, y) => x - y);
  const b = [...new Set(correct)].sort((x, y) => x - y);
  return a.length === b.length && a.every((value, i) => value === b[i]);
}
