import { examFixture } from '../../test/exam-fixture';

const four = { options: ['a', 'b', 'c', 'd'], optionsAr: ['0', '1', '2', '3'], answer: ['c'] };

describe('shuffled choices', () => {
  it('fixes one order for the attempt and its review', async () => {
    const f = examFixture();
    await f.chapters.update(f.target.chapterId, { shuffleChoices: true });
    await f.questions.update(f.chapter.quizQuestions[0], four);
    await f.add('fixed', { ...four, keepOrder: true });
    const orders = new Set<string>();
    for (let i = 0; i < 15; i++) {
      const [moved, fixed] = (await f.start()).questions;
      expect(fixed.options).toEqual(four.options);
      expect(moved.optionsAr.map((n: string) => four.options[Number(n)])).toEqual(moved.options);
      expect((await f.current()).questions[0].options).toEqual(moved.options);
      orders.add(moved.options.join());
      const right = moved.options.indexOf('c');
      // Fail, so that the exam can be taken again, after checking that the moved key counts.
      const graded = await f.finish([right, 0]);
      expect(graded.result.grade).toBe(50);
      const review = await f.review();
      expect(review.questions[0].options).toEqual(moved.options);
      expect(review.result.solutions[0]).toEqual([right]);
    }
    expect(orders.size).toBeGreaterThan(1);
  });

  it('is off by default', async () => {
    const f = examFixture();
    await f.questions.update(f.chapter.quizQuestions[0], four);
    expect((await f.start()).questions[0].options).toEqual(four.options);
  });
});
