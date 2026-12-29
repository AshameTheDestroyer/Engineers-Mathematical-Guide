import { examFixture } from '../../test/exam-fixture';
import { drawQuestions, ExamHistory, noHistory, recordAttempt } from './exam-draw';

const lessons = ['A', 'B', 'C'];
const bankOf = (...names: string[]) =>
  names.map((id) => ({ id, lessonId: lessons.includes(id[0]) ? id[0] : null }));
const draw = (bank: ReturnType<typeof bankOf>, length: number | null, history?: ExamHistory) =>
  drawQuestions(bank, lessons, length, history).map((q) => q.id);
const historyOf = (...attempts: string[][]) => attempts.reduce(recordAttempt, noHistory());
const refusal = (reason: string) => ({ response: { message: expect.arrayContaining([expect.stringContaining(reason)]) } });

describe('drawing exam questions', () => {
  it('asks the whole bank in stored order without a length', () => {
    const bank = bankOf('x1', 'B1', 'A1');
    expect(draw(bank, null, historyOf(['x1']))).toEqual(['x1', 'B1', 'A1']);
  });

  it('takes one question per lesson in turn and shows them in lesson order', () => {
    const bank = bankOf('x1', 'C1', 'B1', 'A1', 'B2', 'A2', 'x2');
    expect(draw(bank, 2)).toEqual(['A1', 'B1']);
    expect(draw(bank, 4)).toEqual(['A1', 'B1', 'C1', 'x1']);
    expect(draw(bank, 5)).toEqual(['A1', 'A2', 'B1', 'C1', 'x1']);
  });

  it('skips groups that have run out', () => {
    expect(draw(bankOf('A1', 'B1', 'B2', 'B3', 'x1', 'x2'), 5)).toEqual(['A1', 'B1', 'B2', 'x1', 'x2']);
  });

  it('treats a link outside the module as unlinked', () => {
    expect(draw([{ id: 'Z1', lessonId: 'Z' }, ...bankOf('x1', 'C1')], 2)).toEqual(['C1', 'Z1']);
  });

  it('alternates between the questions of each lesson', () => {
    const bank = bankOf('A1', 'B1', 'A2', 'B2');
    const first = draw(bank, 2);
    const second = draw(bank, 2, historyOf(first));
    expect(second).toEqual(['A2', 'B2']);
    expect(draw(bank, 2, historyOf(first, second))).toEqual(first);
  });

  it('prefers unseen questions in an unlinked bank, then the least shown', () => {
    const bank = bankOf('1', '2', '3', '4', '5', '6');
    const first = draw(bank, 4);
    const second = draw(bank, 4, historyOf(first));
    expect(first).toEqual(['1', '2', '3', '4']);
    expect(second).toEqual(['1', '2', '5', '6']);
    expect(draw(bank, 4, historyOf(first, second))).toEqual(['3', '4', '5', '6']);
    expect(draw(bank, 2, historyOf(['1'], ['2', '3'], ['1'], ['4', '5', '6']))).toEqual(['2', '3']);
  });

  it('puts absence from the latest attempt before how often a question was shown', () => {
    expect(draw(bankOf('A1', 'A2'), 1, historyOf(['A1'], ['A1'], ['A2']))).toEqual(['A1']);
  });
});

describe('exams with a set length', () => {
  async function setup() {
    const f = examFixture();
    for (const name of ['q1', 'q2', 'q3', 'q4', 'q5']) await f.add(name);
    await f.chapters.update(f.target.chapterId, { quizLength: 4 });
    const ids: string[] = [...f.chapter.quizQuestions];
    const asked = async () => (await f.start()).questions.map((q: any) => q.id);
    return { ...f, ids, asked };
  }

  it('keeps one draw per attempt and draws afresh after each graded one', async () => {
    const f = await setup();
    const first = await f.asked();
    expect(first).toEqual(f.ids.slice(0, 4));
    await f.progress.updateExam(f.userId, { answers: [1] });
    const resumed = await f.current();
    expect(resumed.questions.map((q: any) => q.id)).toEqual(first);
    expect(resumed.answers).toEqual([1, null, null, null]);
    expect(await f.asked()).toEqual(first);
    await f.finish([1, 1, 1, 1]);
    expect(await f.asked()).toEqual([f.ids[0], f.ids[1], f.ids[4], f.ids[5]]);
    await f.finish([1, 1, 1, 1]);
    expect(await f.asked()).toEqual(f.ids.slice(2));
  });

  it('counts attempts whose time ran out and reviews from before history was kept', async () => {
    const f = await setup();
    await f.asked();
    await f.answer([1]);
    f.student.exam.finishesAt = new Date(Date.now() - 60_000);
    await f.progress.submitExam(f.userId);
    await f.progress.endExam(f.userId);
    delete f.student.examHistory;
    expect(await f.asked()).toEqual([f.ids[0], f.ids[1], f.ids[4], f.ids[5]]);
    f.student.exam.finishesAt = new Date(Date.now() - 60_000);
    await f.progress.endExam(f.userId);
    expect(await f.asked()).toEqual(f.ids.slice(2));
  });

  it.each([0, -1, 7, 2.5])('refuses a length of %d on a published course', async (quizLength) => {
    const f = await setup();
    await expect(f.chapters.update(f.target.chapterId, { quizLength })).rejects.toMatchObject(refusal('from 1 to 6'));
  });

  it('refuses to leave fewer questions than the length', async () => {
    const f = await setup();
    await f.questions.remove(f.ids[5]);
    await f.questions.remove(f.ids[4]);
    await expect(f.questions.remove(f.ids[3])).rejects.toMatchObject(refusal('Lower questions per attempt to 3 or fewer first'));
    await f.chapters.update(f.target.chapterId, { quizLength: null });
    await f.questions.remove(f.ids[3]);
    expect(await f.asked()).toEqual(f.ids.slice(0, 3));
  });
});
