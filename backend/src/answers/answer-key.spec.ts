import { examFixture } from '../../test/exam-fixture';
import { text } from '../../test/memory-db';
import { AnswerKey, isRight, readEntry, shapeOf } from './answer-key';

const samples = {
  vector: { kind: 'vector', rows: 1, columns: 3, entries: ['1', '-2', '1/2'], tolerance: '0' } as AnswerKey,
  matrix: { kind: 'matrix', rows: 2, columns: 2, entries: ['1', '2', '3', '4.5'], tolerance: '0.1' } as AnswerKey,
  expression: { kind: 'expression', expected: 'x^2+2x+1', rejected: ['(x+1)(x+1)'] } as AnswerKey,
};

describe('answer keys', () => {
  it('needs every entry of a grid', () => {
    expect(isRight(samples.vector, ['1', '-2', '0.5'])).toBe(true);
    expect(isRight(samples.vector, ['1', '-2', '0.6'])).toBe(false);
    expect(isRight(samples.matrix, ['1.1', '2', '3', '9/2'])).toBe(true);
    expect(isRight(samples.matrix, ['1', '2', '4', '4.5'])).toBe(false);
  });

  it.each([[['1', '-2']], [['1', '-2', '']], [['1', '-2', 'x']], ['1'], [null], [[['1'], '2', '3']]])('refuses %p as a vector', (input) => {
    expect(readEntry(samples.vector, input)).toBeNull();
    expect(isRight(samples.vector, input)).toBe(false);
  });

  it('shows only the shape', () => {
    expect(shapeOf(samples.matrix)).toEqual({ kind: 'matrix', rows: 2, columns: 2 });
    expect(shapeOf(samples.expression)).toEqual({ kind: 'expression', variables: ['x'] });
  });
});

describe('vectors, matrices and expressions in practice', () => {
  function setup() {
    const f = examFixture();
    Object.assign(f.student, { lessonNum: 1, canDoExam: false });
    const problem = (id: keyof typeof samples, extra: object = {}) => ({ id, question: text, explanation: text, ...samples[id], ...extra });
    f.db.data.lessons[0].practice = [problem('vector'), problem('matrix'), problem('expression')];
    const lessonId: string = f.chapter.lessons[0];
    const answer = (id: string, value: string | string[]) => f.lessons.checkPractice(lessonId, f.userId, [], id, value);
    const save = (practice: object[]) => f.lessons.update(lessonId, { practice } as any);
    return { ...f, problem, lessonId, answer, save };
  }

  it('grades each kind and keeps its key private', async () => {
    const f = setup();
    const [view] = (await f.lessons.viewsFor([await f.lessons.findOne(f.lessonId)], f.userId)) as any[];
    expect(JSON.stringify(view)).not.toMatch(/expected|entries|tolerance|rejected/);
    expect(await f.answer('vector', ['0', '0', '0'])).toMatchObject({ correct: false, expected: ['1', '-2', '1/2'] });
    expect((await f.answer('matrix', ['1', '2', '3', '4.5'])).correct).toBe(true);
    expect((await f.answer('expression', '(x+1)*(x+1)')).correct).toBe(false);
    expect((await f.answer('expression', '(x+1)^2')).solved).toEqual(['matrix', 'expression']);
    await expect(f.answer('matrix', ['1'])).rejects.toMatchObject({ response: { code: 'invalid-grid' } });
    await expect(f.answer('expression', 'alert(1)')).rejects.toMatchObject({ response: { code: 'invalid-expression' } });
    await expect(f.answer('expression', 'x'.repeat(5000))).rejects.toMatchObject({ response: { code: 'invalid-expression' } });
  });

  it('makes a new problem when the kind changes', async () => {
    const f = setup();
    const saved = (await f.save([f.problem('matrix', { id: 'vector' }), f.problem('expression')])).practice!;
    expect(saved[0].id).not.toBe('vector');
    expect(saved[1].id).toBe('expression');
  });

  it.each([
    ['vector', { columns: 1, entries: ['1'] }],
    ['vector', { columns: 7, entries: Array(7).fill('1') }],
    ['matrix', { rows: 5, columns: 1, entries: Array(5).fill('1') }],
    ['matrix', { entries: ['1', '2', '3', ''] }],
    ['matrix', { entries: ['1', '2'] }],
    ['matrix', { tolerance: '-1' }],
    ['expression', { expected: 'x+' }],
    ['expression', { expected: 'sqrt(-x^2-1)' }],
    ['expression', { rejected: ['y'] }],
    ['expression', { rejected: ['x^2 + 2*x + 1'] }],
  ] as const)('refuses an invalid %s %p', async (kind, extra) => {
    const f = setup();
    await expect(f.save([f.problem(kind, extra)])).rejects.toMatchObject({ status: 400 });
  });
});
