import { courseFixture, lessonContent } from '../../test/course-fixture';

describe('progress when modules move', () => {
  it.each(['reorder', 'update'])('stays with its modules through %s', async (way) => {
    const f = courseFixture();
    const { a, b, c, d } = f;
    const user = f.student();
    const fresh = f.student();
    await f.finish(user, a);
    await f.study(user, b, 1);
    const chapters = [c, a, b, d];
    if (way === 'reorder') await f.courses.reorderChapters(f.courseId, chapters);
    else await f.courses.update(f.courseId, { chapters });

    expect(f.chapter(c).sortNumber).toBe(1);
    expect(await f.standing(user)).toMatchObject({ completedChapters: [a], currentChapter: b, chapterNum: 3, lessonNum: 2, progress: 30, grades: { [a]: 100 } });
    expect((await f.progress.findReview(user, a)).exam?.result?.passed).toBe(true);
    expect(await f.open(user)).toEqual([a, b]);
    await expect(f.lessons.checkPractice(f.chapter(c).lessons[0], user, [0], '1')).rejects.toThrow('current module');
    await expect(f.start(user, c)).rejects.toThrow();

    expect(await f.standing(fresh)).toMatchObject({ currentChapter: c, chapterNum: 1, lessonNum: 1 });
    expect(await f.open(undefined)).toEqual([c]);

    await f.finish(user, b);
    expect(await f.standing(user)).toMatchObject({ completedChapters: [a, b], currentChapter: c, lessonNum: 1 });
    await f.finish(user, c);
    expect(await f.standing(user)).toMatchObject({ currentChapter: d });
    await f.finish(user, d);
    expect(await f.standing(user)).toMatchObject({ currentChapter: null, chapterNum: 5, progress: 100 });
    expect(f.db.data['users-passed-courses']).toHaveLength(1);
  });

  it('refuses an order that does not match the modules', async () => {
    const f = courseFixture();
    await expect(f.courses.reorderChapters(f.courseId, [f.a, f.b])).rejects.toThrow('Module order');
    await expect(f.courses.reorderChapters(f.courseId, [f.a, f.a, f.b, f.c])).rejects.toThrow('Module order');
  });

  it('keeps solved practice for a student sent to another module', async () => {
    const f = courseFixture();
    const user = f.student();
    const lesson = f.chapter(f.a).lessons[0];
    await f.lessons.checkPractice(lesson, user, [0], '1');
    await f.courses.reorderChapters(f.courseId, [f.d, f.a, f.b, f.c]);
    expect(await f.standing(user)).toMatchObject({ currentChapter: f.d });
    expect((await f.lessons.practiceStatus(lesson, user)).solved).toEqual(['1']);
  });

  it('carries on an exam while its module moves', async () => {
    const f = courseFixture();
    const user = f.student();
    await f.study(user, f.a);
    await f.start(user, f.a);
    await f.courses.reorderChapters(f.courseId, [f.b, f.c, f.a, f.d]);
    expect(await f.standing(user)).toMatchObject({ currentChapter: f.a, chapterNum: 3, canDoExam: true });
    expect((await f.pass(user)).passed).toBe(true);
    expect(await f.standing(user)).toMatchObject({ completedChapters: [f.a], currentChapter: f.b });
  });

  it('follows a removed lesson in a moved module', async () => {
    const f = courseFixture();
    const user = f.student();
    await f.study(user, f.a, 2);
    await f.courses.reorderChapters(f.courseId, [f.b, f.a, f.c, f.d]);
    await f.lessons.remove(f.chapter(f.a).lessons[0]);
    expect(await f.standing(user)).toMatchObject({ currentChapter: f.a, lessonNum: 2 });
  });
});

describe('progress stored by position in earlier versions', () => {
  it('reads and moves the same way', async () => {
    const f = courseFixture();
    const { a, b, c, d } = f;
    const mid = f.student({ chapterNum: 3, lessonNum: 2, grades: { [a]: 80, [b]: 90 } });
    const exam = { chapterId: b, lessonNum: 5, finishesAt: new Date(Date.now() + 600000), answers: [null], tab: 0, result: null };
    const taking = f.student({ chapterNum: 2, lessonNum: 5, exam });
    const done = f.student({ chapterNum: 5, lessonNum: 1, progress: 100 });
    expect(await f.standing(mid)).toMatchObject({ completedChapters: [a, b], currentChapter: c, lessonNum: 2 });
    expect(await f.open(mid)).toEqual([a, b, c]);
    expect(await f.standing(done)).toMatchObject({ completedChapters: [a, b, c, d], currentChapter: null });

    await f.courses.reorderChapters(f.courseId, [d, c, b, a]);
    expect(await f.standing(mid)).toMatchObject({ completedChapters: [b, a], currentChapter: c, lessonNum: 2, grades: { [a]: 80, [b]: 90 } });
    expect(await f.standing(done)).toMatchObject({ completedChapters: [d, c, b, a], currentChapter: null, progress: 100 });
    expect((await f.pass(taking)).passed).toBe(true);
    expect(await f.standing(taking)).toMatchObject({ completedChapters: [b, a], currentChapter: d });
  });
});

describe('progress when a module is added or deleted', () => {
  it('keeps a student in the second module when the first is deleted', async () => {
    const f = courseFixture();
    const user = f.student({ chapterNum: 2, lessonNum: 3 });
    const behind = f.student({ chapterNum: 1, lessonNum: 3 });
    await f.chapters.remove(f.a);
    expect(await f.standing(user)).toMatchObject({ completedChapters: [], currentChapter: f.b, chapterNum: 1, lessonNum: 3 });
    expect(await f.standing(behind)).toMatchObject({ currentChapter: f.b, lessonNum: 1 });
  });

  it('ends an exam in the deleted module and finishes the course when none is left', async () => {
    const f = courseFixture();
    const user = f.student({ chapterNum: 4, lessonNum: 5, grades: { [f.a]: 90 } });
    await f.start(user, f.d);
    await f.chapters.remove(f.d);
    expect((await f.progress.findExam(user)).exam).toBeNull();
    expect(await f.standing(user)).toMatchObject({ currentChapter: null, progress: 100 });
    expect(f.db.data['users-passed-courses']).toMatchObject([{ userId: user, grade: 90 }]);
  });

  it('reopens a finished course on a newly added module', async () => {
    const f = courseFixture();
    const user = f.student({ chapterNum: 5, progress: 100 });
    f.course.published = false;
    const added = (await f.chapters.create(f.module() as any)).id.toHexString();
    await f.lessons.createInChapter({ chapterId: added, ...lessonContent });
    expect(await f.standing(user)).toMatchObject({ completedChapters: [f.a, f.b, f.c, f.d], currentChapter: added, lessonNum: 1 });
  });
});
