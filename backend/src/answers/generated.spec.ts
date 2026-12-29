import { examFixture } from '../../test/exam-fixture';
import { draw, expectedFor, fill, generatedFaults } from './generated';

const both = (s: string) => ({ en: `Find ${s}`, ar: `أوجد ${s}` });
const problem = {
  id: 'g', kind: 'typed' as const, tolerance: '0', expected: '(a+b)/2',
  parameters: [{ name: 'a', min: -5, max: -1 }, { name: 'b', min: 2, max: 9 }],
  question: both('3*{{a}} and {{ b }}'), explanation: both('{{a}}'),
};
const with_ = (extra: object) => ({ ...problem, ...extra }) as typeof problem;

function setup() {
  const f = examFixture();
  Object.assign(f.student, { lessonNum: 1, canDoExam: false });
  f.db.data.lessons[0].practice = [problem];
  const lessonId: string = f.chapter.lessons[0];
  const status = () => f.lessons.practiceStatus(lessonId, f.userId) as Promise<any>;
  const now = async () => (await status()).draws[0];
  const key = (values: number[]) => expectedFor(problem, { names: ['a', 'b'], values });
  const answer = (value: string, shown?: number[]) => f.lessons.checkPractice(lessonId, f.userId, [], 'g', value, shown);
  return { ...f, lessonId, status, now, key, answer };
}

describe('generated numbers', () => {
  it('computes exactly and writes negatives in parentheses', () => {
    const at = { names: ['a', 'b'], values: [-3, 2] };
    expect(fill(problem.question, at).en).toBe('Find 3*(-3) and 2');
    expect(expectedFor(problem, at)).toBe('-0.5');
    expect(expectedFor(with_({ expected: '{{a}}*2/{{b}}^2' }), at)).toBe('-1.5');
    expect(expectedFor(with_({ expected: 'b/a' }), at)).toBe('-2/3');
    expect(generatedFaults(with_({ expected: 'sqrt(b)', tolerance: '0.01' }))).toEqual([]);
  });

  it.each([
    { expected: '1/(a+3)' }, { expected: 'ln(a)' }, { expected: 'c+1' }, { expected: 'sqrt(b)+0.5*pi' }, { expected: 'alert(1)' },
    { question: { en: '{{a}} {{b}}', ar: '{{a}}' } }, { explanation: both('{{c}}') },
    { parameters: [{ name: 'a', min: 0, max: 20 }, problem.parameters[1]] },
    { parameters: [{ name: 'a', min: 3, max: 1 }] }, { parameters: [{ name: 'a', min: 0.5, max: 1 }] },
    { parameters: [problem.parameters[0], problem.parameters[0]] },
    { parameters: [{ name: 'sin', min: 0, max: 1 }] }, { parameters: [{ name: 'constructor.prototype', min: 0, max: 1 }] },
    { parameters: ['a', 'b', 'c', 'd'].map((name) => ({ name, min: 0, max: 1 })) },
  ])('refuses %p', async (extra) => {
    const f = setup();
    expect(generatedFaults(with_(extra))).not.toEqual([]);
    await expect(f.lessons.update(f.lessonId, { practice: [with_(extra)] } as any)).rejects.toMatchObject({ status: 400 });
  });

  it('always changes the set when it can', () => {
    const small = with_({ parameters: [{ name: 'a', min: 1, max: 2 }] });
    let last = draw(small);
    for (let i = 0; i < 20; i++) {
      const next = draw(small, last);
      expect(next.values).not.toEqual(last.values);
      last = next;
    }
  });

  it('keeps one set per student and keeps a solved problem solved', async () => {
    const f = setup();
    const first = await f.now();
    expect(first.question.ar).toContain(`(${first.values[0]})`);
    await f.answer('1000', first.values);
    expect(await f.now()).toEqual(first);
    const solved: any = await f.answer(f.key(first.values), first.values);
    expect(solved.correct).toBe(true);
    expect(solved.explanation.en).toBe(`Find (${first.values[0]})`);
    const next = await f.lessons.redraw(f.lessonId, f.userId, 'g');
    expect(next.values).not.toEqual(first.values);
    expect(await f.status()).toEqual({ solved: ['g'], draws: [next] });
    await expect(f.answer(f.key(first.values), first.values)).rejects.toMatchObject({ response: { code: 'stale-numbers', draw: next } });
    expect((await f.answer(f.key(next.values), next.values)).correct).toBe(true);
  });

  it('keeps the problem when generation is turned off', async () => {
    const f = setup();
    const saved = await f.lessons.update(f.lessonId, { practice: [with_({ parameters: [], expected: '3' })] } as any);
    expect(saved.practice![0].id).toBe('g');
    expect(saved.practice![0].parameters).toBeUndefined();
  });

  it('previews samples', () => {
    const f = setup();
    expect(new Set(f.lessons.previewDraws(problem).samples.map((s: any) => String(s.values))).size).toBe(3);
    expect(() => f.lessons.previewDraws(with_({ expected: '1/0' }))).toThrow();
  });
});
