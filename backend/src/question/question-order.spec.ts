import { examFixture } from '../../test/exam-fixture';
import { courseFixture } from '../../test/course-fixture';
import { hex, text } from '../../test/memory-db';

const ids = (exam: any) => exam.questions.map((q: any) => q.id);
async function setup() {
  const f = examFixture();
  const id = f.target.chapterId;
  const bank = [f.chapter.quizQuestions[0], await f.add('q1'), await f.add('q2')] as string[];
  return { ...f, id, bank, order: (next: string[]) => f.chapters.reorderQuestions(id, next) };
}
const earlier = (chapterId: string, graded: boolean) => ({
  chapterId, lessonNum: 5, finishesAt: new Date(Date.now() + 600000), answers: [0, 1], tab: 0,
  result: graded ? { grade: 50, XP: 0, passed: false, solutions: [[0], [0]], explanations: [text, text] } : null,
});

describe('exam question order', () => {
  it('applies to the next attempt and leaves earlier ones alone', async () => {
    const f = await setup();
    const [x, y, z] = f.bank;
    await f.start();
    await f.finish([1, 1, 1]);
    await f.order([z, x, y]);
    expect(ids(await f.review())).toEqual([x, y, z]);
    expect(ids(await f.start())).toEqual([z, x, y]);
    await f.chapters.update(f.id, { quizQuestions: [y, z, x] });
    expect(ids(await f.current())).toEqual([z, x, y]);
    await f.finish([1, 1, 1]);
    expect(ids(await f.review())).toEqual([z, x, y]);
    expect(ids(await f.start())).toEqual([y, z, x]);
    await expect(f.order([x, y])).rejects.toThrow('Question order');
  });

  it('decides within one lesson of a drawn exam', async () => {
    const f = await setup();
    const [x, y, z] = f.bank;
    const [first, second] = f.chapter.lessons;
    await f.questions.update(x, { lessonId: second });
    await f.questions.update(y, { lessonId: first });
    await f.questions.update(z, { lessonId: first });
    await f.chapters.update(f.id, { quizLength: 2 });
    await f.order([x, z, y]);
    expect(f.db.data.questions.find((q) => hex(q) === z).lessonId).toBe(first);
    expect(ids(await f.start())).toEqual([z, x]);
  });

  it.each(['order', 'update'])('keeps attempts stored without a copy through %s', async (way) => {
    const f = await setup();
    const [x, y, z] = f.bank;
    f.student.examReviews = { [f.id]: earlier(f.id, true) };
    f.student.exam = earlier(f.id, false);
    const next = [z, y, x];
    if (way === 'order') await f.order(next);
    else await f.chapters.update(f.id, { quizQuestions: next });
    expect(ids(await f.review())).toEqual([x, y]);
    expect(ids(await f.current())).toEqual([x, y]);
  });

  it('lists lesson links', async () => {
    const f = courseFixture();
    const admin = hex(f.db.add('users', { role: 'admin' }));
    const { quizQuestions, lessons } = f.chapter(f.a);
    await f.questions.update(quizQuestions[0], { lessonId: lessons[0] });
    expect((await f.questions.findVisible({ ids: quizQuestions }, admin)).data[0]).toMatchObject({ lessonId: lessons[0] });
  });

  it('says to lower the length before a deletion that would break it', async () => {
    const f = await setup();
    await f.chapters.update(f.id, { quizLength: 3 });
    const { response } = await f.questions.remove(f.bank[0]).catch((e) => e);
    expect(response.message).toEqual([
      'This change was not saved because the course is published.',
      expect.stringContaining('asks 3 questions per attempt, and deleting this question would leave only 2. Lower questions per attempt to 2 or fewer first.'),
    ]);
  });
});
