import { examFixture } from '../../test/exam-fixture';
import { text } from '../../test/memory-db';
import { parseNumber, parseTolerance, Rational, withinTolerance } from './numeric-answer';

const num = (s: string) => parseNumber(s) as Rational;
const exact = (a: string, b: string) => withinTolerance(num(a), num(b), parseTolerance('0')!);

describe('typed numbers', () => {
  it.each([
    ['12', '12'], ['-3', '-3'], ['+3', '3'], ['0.5', '1/2'], ['.5', '0.5'], ['5.', '5'], ['3/4', '0.75'],
    ['-1/2', '-0.5'], ['−0.5', '-1/2'], ['-.5', '-1/2'], [' -2 / 4 ', '-0.5'], ['-٠٫٥', '-.5'], ['-۰.۵', '-1/2'],
    ['٠١٢٣٤٥٦٧٨٩', '123456789'], ['۰۱۲۳۴۵۶۷۸۹', '123456789'], ['\u200F-3\u200E', '-3'], ['\u2066-1\u200F/\u061C2\u2069', '-0.5'],
    ['2/6', '1/3'], ['0.1', '1/10'], ['1.5/3', '0.5'],
  ])('accepts %s as %s', (input, same) => {
    expect(exact(input, same)).toBe(true);
  });

  it.each([
    '', '   ', 'abc', '12abc', '5m', '5 kg', '50%', '2+3', '2*3', '1-2', '(3)', 'sqrt(2)', '1 1/2', '1 2', '1e3', '1E-3',
    '1/0', '0/0', '1/0.0', '1,5', '١,٥', '١٬٠٠٠', '1,000', '١،٥', '1/2/3', '/2', '2/', '.', '-', '--1', '- 1', '1.2.3',
    '0x10', 'Infinity', 'NaN', '9'.repeat(200), 12, null, undefined,
  ])('rejects %p', (input) => {
    expect(parseNumber(input)).toBeNull();
  });

  it('compares exactly with no tolerance', () => {
    expect(exact('0.333', '1/3')).toBe(false);
    expect(exact('0.30000000000000004', '0.3')).toBe(false);
  });

  it('includes both limits of a tolerance', () => {
    const near = (given: string, expected: string, t: string) => withinTolerance(num(given), num(expected), parseTolerance(t)!);
    expect(near('0.333', '1/3', '0.01')).toBe(true);
    expect(near('0.3', '0.2', '0.1')).toBe(true);
    expect(near('0.1', '0.2', '1/10')).toBe(true);
    expect(near('0.31', '0.2', '0.1')).toBe(false);
    expect(near('-2.1', '-2', '0.05')).toBe(false);
  });
});

describe('typed practice problems', () => {
  const choice = { id: '1', question: text, options: ['a', 'b'], optionsAr: ['أ', 'ب'], answer: [0], explanation: text };
  const typed = { id: 't', kind: 'typed' as const, question: text, expected: '-0.50', explanation: text };
  function setup() {
    const f = examFixture();
    f.student.lessonNum = 1;
    f.student.canDoExam = false;
    Object.assign(f.db.data.lessons[0], { practice: [choice, typed] });
    const lessonId: string = f.chapter.lessons[0];
    const answer = (value: string) => f.lessons.checkPractice(lessonId, f.userId, [], 't', value);
    const solved = async () => (await f.lessons.practiceStatus(lessonId, f.userId)).solved;
    const save = (practice: object[]) => f.lessons.update(lessonId, { practice } as any);
    return { ...f, lessonId, answer, solved, save };
  }

  it('hides the expected value until a valid number is submitted', async () => {
    const { lessons, lessonId, answer, solved } = setup();
    const [view] = await lessons.viewsFor([await lessons.findOne(lessonId)]);
    expect((view as any).practice[1]).toEqual({ id: 't', kind: 'typed', question: text, options: [], optionsAr: [], multiple: false });
    await expect(answer('1,5')).rejects.toMatchObject({ response: { code: 'invalid-number' } });
    expect(await answer('3')).toEqual({ correct: false, correctOptions: [], expected: '-0.50', explanation: text, solved: [] });
    expect(await solved()).toEqual([]);
  });

  it('is required to complete the lesson', async () => {
    const f = setup();
    const complete = () => f.progress.completeLesson({ ...f.student }, { chapterId: f.target.chapterId, lessonNum: 1 });
    await f.lessons.checkPractice(f.lessonId, f.userId, [0], '1');
    await expect(complete()).rejects.toThrow('Solve every practice problem');
    expect((await f.answer('-1/2')).correct).toBe(true);
    await complete();
    expect(f.student.lessonNum).toBe(2);
  });

  it('stays solved when edited or moved, until its kind changes', async () => {
    const { answer, save, solved } = setup();
    await answer('-0.5');
    await save([{ ...typed, expected: '-1/2', tolerance: '0.1' }, choice]);
    expect(await solved()).toEqual(['t']);
    expect((await answer('-0.45')).correct).toBe(true);
    const changed = (await save([{ ...choice, id: 't' }, choice])).practice!;
    expect(changed[0].id).not.toBe('t');
    expect(changed[1].id).toBe('1');
    expect(await solved()).toEqual([]);
    const back = (await save([{ ...typed, id: changed[0].id }])).practice!;
    expect(back[0].id).not.toBe(changed[0].id);
    expect(back[0].tolerance).toBe('0');
  });

  it.each([
    { expected: '' }, { expected: undefined }, { expected: '1/0' }, { expected: 'two' },
    { tolerance: '-0.1' }, { tolerance: 'some' },
    { question: { en: 'Q', ar: '' } }, { question: { en: '', ar: 'س' } }, { explanation: { en: 'E', ar: '' } },
  ])('refuses %p on a published course', async (changes) => {
    const { save } = setup();
    await expect(save([choice, { ...typed, ...changes }])).rejects.toMatchObject({
      response: { message: expect.arrayContaining([expect.stringContaining('lesson "Text" needs practice problem 2')]) },
    });
  });
});
