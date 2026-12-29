import { isRight } from 'src/answers/answer-key';
import { expectedFor, fill } from 'src/answers/generated';
import { drawQuestions, recordAttempt, noHistory } from 'src/question/exam-draw';
import { lessonProblems, questionProblems } from './publish-gate';
const { modules } = require('../../seed/linear-algebra');

describe('seeded richer answers', () => {
  const second = modules[1];
  const added: any[] = second.lessons.flatMap((l: any) => l.practice.filter((p: any) => p.kind).map((p: any) => ({ ...p, lesson: l.key })));
  const of = (kind: string) => added.find((p) => p.kind === kind);
  const lessons = second.lessons.map((l: any) => l.key);
  const bank: any[] = second.questions.map((q: any, i: number) => ({ ...q, id: String(i), lessonId: q.lesson, answer: q.answer.map((a: number) => q.options[a]) }));

  it('adds one problem of each new kind', () => {
    expect(added.map((p) => [p.kind, p.lesson])).toEqual([['vector', 'la-m2-l1'], ['expression', 'la-m2-l1'], ['matrix', 'la-m2-l2'], ['typed', 'la-m2-l4']]);
    for (const lesson of second.lessons) {
      expect(lessonProblems(lesson)).toEqual([]);
      expect(new Set(lesson.practice.map((p: any) => p.id)).size).toBe(lesson.practice.length);
    }
  });

  it('has the right keys', () => {
    const [u, v] = [[2, 1], [0, 5]];
    expect(isRight(of('vector'), u.map((x, i) => String(2 * x + v[i])))).toBe(true);
    expect(isRight(of('expression'), '(10/2)*x')).toBe(true);
    const [a, b] = [[[1, 2], [0, 3]], [[2, 0], [1, 4]]];
    const product = a.flatMap((row) => [0, 1].map((j) => String(row[0] * b[0][j] + row[1] * b[1][j])));
    expect(isRight(of('matrix'), product)).toBe(true);
    const generated = of('typed');
    const [p, q] = generated.parameters;
    for (let x = p.min; x <= p.max; x++) for (let y = q.min; y <= q.max; y++) {
      const draw = { names: ['a', 'b'], values: [x, y] };
      expect(expectedFor(generated, draw)).toBe(String(x * y - 2 * 3));
      expect(fill(generated.question, draw).ar).not.toContain('{{');
    }
    expect(isRight(bank.find((x) => x.kind === 'typed'), String(4 * 5 - 3 * 2))).toBe(true);
    const matrix = bank.find((x) => x.kind === 'matrix');
    const [w, x, y, z] = matrix.entries.map(Number);
    expect([3 * w + y, 3 * x + z, 5 * w + 2 * y, 5 * x + 2 * z]).toEqual([1, 0, 0, 1]);
  });

  it('uses the same formulas in both languages', () => {
    const formulas = (t: string) => (t.match(/\$[^$]+\$/g) ?? []).sort();
    for (const item of [...added, ...second.questions.filter((q: any) => q.kind)]) {
      for (const field of ['question', 'explanation']) expect(formulas(item[field].ar)).toEqual(formulas(item[field].en));
    }
  });

  it('draws both new exam questions first and the rest next', () => {
    for (const q of bank) expect(questionProblems(q)).toEqual([]);
    expect(bank.every((q) => lessons.includes(q.lessonId))).toBe(true);
    const firstDraw = drawQuestions(bank, lessons, second.quizLength);
    expect(firstDraw).toHaveLength(4);
    expect(firstDraw.filter((q) => q.kind)).toHaveLength(2);
    const next = drawQuestions(bank, lessons, second.quizLength, recordAttempt(noHistory(), firstDraw.map((q) => q.id)));
    expect(next.some((q) => q.kind)).toBe(false);
  });

  it('turns on shuffling there only and sets no restrictions', () => {
    modules.forEach((m: any, i: number) => {
      expect(m.shuffleChoices === true).toBe(i === 1);
      expect([m.attemptLimit, m.retakeWait, m.draft]).toEqual([undefined, undefined, undefined]);
      if (i !== 1) {
        expect(m.questions.some((q: any) => q.kind)).toBe(false);
        expect(m.lessons.some((l: any) => l.practice.some((p: any) => (p.kind && p.kind !== 'typed') || p.parameters))).toBe(false);
      }
    });
  });
});
