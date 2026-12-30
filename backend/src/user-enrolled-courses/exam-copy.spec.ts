import { examFixture } from '../../test/exam-fixture';

const edited = { question: { en: 'edited', ar: 'معدل' }, options: ['c', 'd'], answer: ['d'], explanation: { en: 'new', ar: 'جديد' }, XP: 9 };
const ids = (exam: any) => exam.questions.map((q: any) => q.id);

describe('exam copies', () => {
  it('withholds the keys of a running exam', async () => {
    const { start, current, progress, userId } = examFixture();
    const exam = await start();
    expect(exam.questions[0]).toEqual({ id: expect.any(String), question: { en: 'q0', ar: 'q0-ar' }, options: ['a', 'b'], optionsAr: ['أ', 'ب'], XP: 2, multiple: false });
    expect(JSON.stringify([exam, await current(), await progress.findForUser(userId)])).not.toContain('why q0');
  });

  it('grades and resumes the questions as they were drawn', async () => {
    const { start, current, add, finish, questions, chapter } = examFixture();
    const [first] = chapter.quizQuestions;
    const second = await add('q1');
    await start();
    await questions.update(first, edited);
    await questions.remove(second);
    await add('q2');
    const resumed = await current();
    expect(ids(resumed)).toEqual([first, second]);
    expect(resumed.questions[0].question.en).toBe('q0');
    expect((await finish([0, 0])).result).toMatchObject({ grade: 100, XP: 4, solutions: [[0], [0]] });
  });

  it('keeps the saved review after questions are edited or deleted', async () => {
    const { start, add, finish, review, questions, chapter } = examFixture();
    const [first] = chapter.quizQuestions;
    const second = await add('q1');
    await start();
    await finish([1, 1]);
    const before = JSON.parse(JSON.stringify(await review()));
    await questions.update(first, edited);
    await questions.remove(second);
    expect(JSON.parse(JSON.stringify(await review()))).toEqual(before);
    expect(before.result.explanations[0].en).toBe('why q0');
  });

  it('keeps the review reachable after a lesson is deleted', async () => {
    const { start, finish, review, lessons, chapter } = examFixture();
    await start();
    await finish([1]);
    await lessons.remove(chapter.lessons[0]);
    expect((await review()).lessonNum).toBe(4);
  });

  it('finishes an attempt begun before copies were kept on its own questions', async () => {
    const { add, student, target, current, finish, review, chapter } = examFixture();
    const second = await add('q1');
    const old = () => ({ chapterId: target.chapterId, lessonNum: 5, finishesAt: new Date(Date.now() + 60_000), finalizedAt: null, answers: [null, null], tab: 0, result: null });
    student.exam = old();
    await add('later');
    expect(ids(await current())).toEqual([chapter.quizQuestions[0], second]);
    student.exam = old();
    expect((await finish([0, 0])).result).toMatchObject({ grade: 100, XP: 4 });
    expect(student.examReviews[target.chapterId].questions).toHaveLength(2);
    delete student.examReviews[target.chapterId].questions;
    expect(ids(await review())).toEqual([chapter.quizQuestions[0], second]);
  });
});
