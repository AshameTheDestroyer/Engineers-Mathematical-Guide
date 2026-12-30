import { gradeExam, sanitizeAnswer, toPublicQuestion } from './exam-grading';

const question = (answer: string[], XP = 10) =>
  ({ options: ['a', 'b', 'c', 'd'], answer, XP }) as any;

describe('exam grading', () => {
  it('scores single and multiple answers', () => {
    const questions = [question(['a']), question(['a', 'b'])];
    expect(gradeExam(questions, [0, [0]])).toEqual({ grade: 75, XP: 15, passed: true });
    expect(gradeExam(questions, [1, []])).toEqual({ grade: 0, XP: 0, passed: false });
  });

  it('does not pass an exam with no questions', () => {
    expect(gradeExam([], [])).toEqual({ grade: 0, XP: 0, passed: false });
  });

  it('drops invalid and duplicate answers', () => {
    expect(sanitizeAnswer([1, 1, 9, 'x'], true)).toEqual([1]);
    expect(sanitizeAnswer([1], false)).toBeNull();
  });

  it('hides answers from public questions', () => {
    const shown = toPublicQuestion(question(['a', 'b']));
    expect(shown).not.toHaveProperty('answer');
    expect(shown).not.toHaveProperty('explanation');
    expect(shown.multiple).toBe(true);
  });
});
