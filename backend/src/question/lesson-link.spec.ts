import { examFixture } from '../../test/exam-fixture';
import { text } from '../../test/memory-db';

describe('links from exam questions to lessons', () => {
  it('accepts only lessons of the same module and can be cleared', async () => {
    const f = examFixture();
    const other = f.db.data.chapters[1].lessons[0];
    await expect(f.add('q1', { lessonId: other })).rejects.toThrow('own module');
    const id = await f.add('q1', { lessonId: f.chapter.lessons[1] });
    await expect(f.questions.update(id, { lessonId: other })).rejects.toThrow('own module');
    expect((await f.questions.update(id, { lessonId: '' })).lessonId).toBeNull();
  });

  it('points a review at the lesson where it is now', async () => {
    const f = examFixture();
    await f.add('q1', { lessonId: f.chapter.lessons[2] });
    await f.start();
    expect((await f.finish([1, 1])).questions[1].lesson).toEqual({ lessonNum: 3, title: text });
    await f.lessons.remove(f.chapter.lessons[0]);
    const { questions } = await f.review();
    expect(questions.map((q: any) => q.lesson?.lessonNum ?? null)).toEqual([null, 2]);
  });

  it('keeps the questions of a deleted lesson and clears their link', async () => {
    const f = examFixture();
    const lessonId = f.chapter.lessons[0];
    const id = await f.add('q1', { lessonId });
    await f.start();
    await f.finish([1, 1]);
    await f.lessons.remove(lessonId);
    expect((await f.questions.findOne(id)).lessonId).toBeNull();
    expect(f.chapter.quizQuestions).toContain(id);
    expect((await f.review()).questions[1].lesson).toBeNull();
  });
});
