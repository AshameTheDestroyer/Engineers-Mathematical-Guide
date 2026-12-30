import { drawQuestions } from 'src/question/exam-draw';
import { gradeExam } from 'src/question/exam-grading';
import { questionProblems } from './publish-gate';
const { modules } = require('../../seed/linear-algebra');

describe('seeded exam bank', () => {
  const [first, _second, ...rest] = modules;
  const lessons: string[] = first.lessons.map((l: any) => l.key);
  const bank = first.questions.map((q: any, i: number) => ({ ...q, id: String(i), lessonId: q.lesson, answer: q.answer.map((a: number) => q.options[a]) }));

  it('links two publishable questions to each lesson of the first module', () => {
    expect(bank).toHaveLength(8);
    for (const lesson of lessons) expect(bank.filter((q: any) => q.lessonId === lesson)).toHaveLength(2);
    for (const q of bank) {
      expect(questionProblems(q)).toEqual([]);
      expect(q.XP).toBe(2);
    }
  });

  it('draws one question per lesson, worth 8 XP', () => {
    const drawn: any[] = drawQuestions(bank, lessons, first.quizLength);
    expect(drawn.map((q) => q.lessonId)).toEqual(lessons);
    const keys = first.questions.slice(0, 4).map((q: any) => q.answer[0]);
    const miss = (n: number) => keys.map((k: number, i: number) => (i < n ? (k + 1) % 4 : k));
    expect(gradeExam(drawn, miss(0)).XP).toBe(8);
    expect(gradeExam(drawn, miss(1))).toEqual({ grade: 75, XP: 6, passed: true });
    expect(gradeExam(drawn, miss(2)).passed).toBe(false);
  });

  it('leaves the other modules with four unlinked questions', () => {
    for (const module of rest) {
      expect(module.quizLength).toBeUndefined();
      expect(module.questions).toHaveLength(4);
      expect(module.questions.every((q: any) => q.lesson === undefined)).toBe(true);
    }
  });
});
