import { examFixture } from '../../test/exam-fixture';
import { hex } from '../../test/memory-db';
import { toPublicQuestion } from 'src/question/exam-grading';

const number = { kind: 'typed', expected: '42', tolerance: '0.5' };
const matrix = { kind: 'matrix', rows: 2, columns: 2, entries: ['1', '2', '3', '4'] };
const expression = { kind: 'expression', expected: 'x^2+2x+1', rejected: ['(x+1)(x+1)'] };
const SECRET = /"expected"|"entries"|"tolerance"|"rejected"|x\^2|42/;

async function setup() {
  const f = examFixture();
  const n = await f.add('n', { ...number, lessonId: f.chapter.lessons[0] });
  await f.add('m', matrix);
  const e = await f.add('e', expression);
  return { ...f, n, e, end: (answers: unknown[]) => f.finish(answers as any) };
}

describe('typed exam questions', () => {
  it('keeps entries and withholds keys until grading', async () => {
    const f = await setup();
    expect(JSON.stringify((await f.start()).questions.map(({ id, ...q }) => q))).not.toMatch(SECRET);
    expect(JSON.stringify(f.db.data.questions.map(({ _id, id, chapterId, lessonId, courseId, ...q }) => toPublicQuestion(q)))).not.toMatch(SECRET);
    const saved: any = await f.progress.updateExam(f.userId, { answers: [0, 'abc', ['1', '2', '', '4'], 'x+'] });
    expect(saved.answers).toEqual([0, null, null, null]);
    await f.progress.updateExam(f.userId, { answers: [0, '42', ['1', '2', '3', '4'], '(x+1)^2'] });
    const again = await f.current();
    expect(again.answers[2]).toEqual(['1', '2', '3', '4']);
    expect(again.result).toBeNull();
    const [mine] = await f.progress.findForUser(f.userId);
    expect((mine as any).exam.questions).toBeUndefined();
  });

  it('gives all or nothing and keeps the stored marks', async () => {
    const f = await setup();
    await f.start();
    const graded = await f.end([0, '40', ['1', '2', '3', '4'], '1+2x+x^2']);
    expect(graded.result).toMatchObject({ grade: 75, XP: 6, passed: true });
    await f.questions.update(f.n, { expected: '40' });
    await f.questions.remove(f.e);
    const review = await f.review();
    expect(review.result.keys).toEqual([
      null,
      { kind: 'typed', expected: '42', correct: false },
      { kind: 'matrix', expected: ['1', '2', '3', '4'], correct: true },
      { kind: 'expression', expected: 'x^2+2x+1', correct: true },
    ]);
    expect(review.questions[1].lesson.lessonNum).toBe(1);
    expect(review.answers[1]).toBe('40');
  });

  it('grades on the key drawn at the start and leaves earlier results alone', async () => {
    const g = examFixture();
    await g.start();
    expect((await g.finish([1])).result.keys).toBeUndefined();
    const f = await setup();
    await f.start();
    const next = hex(await f.questions.update(f.n, { kind: 'choice', options: ['a', 'b'], optionsAr: ['أ', 'ب'], answer: ['a'] }));
    expect(next).not.toBe(f.n);
    expect(f.chapter.quizQuestions[1]).toBe(next);
    expect(await f.questions.findOne(next)).not.toHaveProperty('expected');
    expect((await f.end([1, '42', ['0', '0', '0', '0'], '(x+1)(x+1)'])).result.grade).toBe(25);
  });

  it('edits other fields of a typed question in place and checks its key', async () => {
    const f = await setup();
    const same = await f.questions.update(f.n, { XP: 3 });
    expect([hex(same), same.expected, same.tolerance, same.options]).toEqual([f.n, '42', '0.5', []]);
    await expect(f.questions.update(f.n, { expected: 'many' })).rejects.toMatchObject({ status: 400 });
    await expect(f.questions.update(f.chapter.quizQuestions[0], { kind: 'typed', expected: '' })).rejects.toMatchObject({ status: 400 });
    await expect(f.add('bad', { kind: 'expression', expected: '(' })).rejects.toMatchObject({ status: 400 });
  });
});
