import { courseFixture, lessonContent, questionContent } from '../../test/course-fixture';
import { hex, text } from '../../test/memory-db';

async function setup() {
  const f = courseFixture();
  const admin = hex(f.db.add('users', { role: 'admin' }));
  const draft = (await f.chapters.create({ ...f.module('Secret'), title: { en: 'Secret', ar: '' } } as any)).id.toHexString();
  const lesson = String((await f.lessons.createInChapter({ chapterId: draft, title: text, content: { en: 'Half', ar: '' }, practice: [] }) as any).id);
  const question = (await f.questions.create({ ...questionContent, optionsAr: [], courseId: f.courseId, chapterId: draft } as any)).id.toHexString();
  const complete = async () => {
    await f.chapters.update(draft, { title: text });
    await f.lessons.update(lesson, lessonContent as any);
    await f.questions.update(question, questionContent);
  };
  return { ...f, admin, draft, lesson, question, complete };
}
const ids = (page: { data: any[] }) => page.data.map((doc) => String(doc.id));

describe('draft modules', () => {
  it('start only on a published course, at the end', async () => {
    const f = await setup();
    expect(f.chapter(f.draft).draft).toBe(true);
    expect(f.course.chapters.at(-1)).toBe(f.draft);
    f.course.published = false;
    const added = await f.chapters.create({ ...f.module(), draft: true } as any);
    expect(added.draft).toBeUndefined();
  });

  it('may be saved incomplete without affecting the live course', async () => {
    const f = await setup();
    const user = f.student();
    await f.chapters.update(f.draft, { quizLength: 9, quizDuration: 0 });
    await f.lessons.update(f.lesson, { content: { en: '', ar: '' } });
    await f.questions.update(f.question, { XP: 0 });
    await f.questions.remove(f.question);
    await f.courses.update(f.courseId, { title: text, published: true });
    await f.courses.reorderChapters(f.courseId, [f.draft, f.a, f.b, f.c, f.d]);
    await f.chapters.update(f.a, { description: text });
    await expect(f.chapters.update(f.a, { quizDuration: 0 })).rejects.toThrow();
    expect(await f.courses.isOffered(f.course)).toBe(true);
    expect(await f.standing(user)).toMatchObject({ currentChapter: f.a, chapterNum: 1 });
    expect(await f.open(undefined)).toEqual([f.a]);
    await f.study(user, f.a, 1);
    await f.chapters.remove(f.draft);
    expect(f.course.chapters).toEqual([f.a, f.b, f.c, f.d]);
  });

  it('are hidden from everyone but admins', async () => {
    const f = await setup();
    await f.complete();
    const done = f.student({ chapterNum: 5, progress: 100 });
    const all = { limit: 100 };
    expect((await f.courses.findOffered({})).data[0].chapters).toEqual([f.a, f.b, f.c, f.d]);
    expect((await f.courses.withoutDrafts(f.course)).chapters).not.toContain(f.draft);
    expect((await f.standing(done)).course.chapters).not.toContain(f.draft);
    for (const user of [undefined, done]) {
      await expect(f.chapters.findVisible(f.draft, user)).rejects.toThrow();
      const chapters = await f.chapters.findPage(all, user);
      expect(chapters.total).toBe(4);
      expect(ids(chapters)).not.toContain(f.draft);
      const lessons = await f.lessons.findPage(all, user);
      expect(lessons.total).toBe(16);
      expect(await f.lessons.viewsFor([await f.lessons.findOne(f.lesson)], user)).toEqual([]);
      const questions = await f.questions.findVisible({ ids: [f.question] }, user);
      expect(questions).toMatchObject({ total: 0, data: [] });
    }
    await expect(f.lessons.checkPractice(f.lesson, done, [0], '1')).rejects.toThrow('No Document');
    await expect(f.lessons.practiceStatus(f.lesson, done)).rejects.toThrow('No Document');
    await expect(f.start(done, f.draft)).rejects.toThrow();
    expect((await f.chapters.findVisible(f.draft, f.admin)).draft).toBe(true);
    expect(ids(await f.lessons.findPage({ ids: [f.lesson] }, f.admin))).toEqual([f.lesson]);
    expect(ids(await f.questions.findVisible({ ids: [f.question] }, f.admin))).toEqual([f.question]);
  });

  it('cannot skip release through an edit', async () => {
    const f = await setup();
    await f.chapters.update(f.draft, { draft: false });
    await f.chapters.update(f.a, { draft: true });
    expect(f.chapter(f.draft).draft).toBe(true);
    expect(f.chapter(f.a).draft).toBeUndefined();
  });

  it('are released only when complete, and only once', async () => {
    const f = await setup();
    await expect(f.chapters.release(f.draft)).rejects.toMatchObject({
      response: { message: ['This module cannot be released yet.', expect.stringContaining('title'), expect.stringContaining('lesson'), expect.stringContaining('exam question 1')] },
    });
    expect(f.chapter(f.draft).draft).toBe(true);
    await f.complete();
    await f.chapters.release(f.draft);
    expect((await f.chapters.findVisible(f.draft)).draft).toBe(false);
    await expect(f.chapters.release(f.draft)).rejects.toThrow('already released');
    await expect(f.chapters.update(f.draft, { quizDuration: 0 })).rejects.toThrow();
  });

  it('reopen a finished course on release', async () => {
    const f = await setup();
    const done = f.student();
    const busy = f.student({ chapterNum: 2, lessonNum: 2 });
    const live = [f.a, f.b, f.c, f.d];
    await f.finish(done, ...live);
    await f.courses.reorderChapters(f.courseId, [f.draft, ...live]);
    expect(await f.standing(done)).toMatchObject({ currentChapter: null, progress: 100 });
    await f.complete();
    await f.chapters.release(f.draft);
    expect(await f.standing(done)).toMatchObject({ completedChapters: live, currentChapter: f.draft, chapterNum: 1, lessonNum: 1 });
    expect(await f.standing(busy)).toMatchObject({ completedChapters: [f.a], currentChapter: f.b, chapterNum: 3, lessonNum: 2 });
    await f.study(done, f.draft, 1);
    await f.start(done, f.draft);
    await f.pass(done);
    expect(await f.standing(done)).toMatchObject({ completedChapters: [f.draft, ...live], currentChapter: null, progress: 100 });
    expect(f.db.data['users-passed-courses']).toHaveLength(1);
  });

  it('are checked and made live when the whole course is published', async () => {
    const f = await setup();
    const done = f.student({ chapterNum: 5, progress: 100 });
    await f.courses.update(f.courseId, { published: false });
    await expect(f.courses.update(f.courseId, { published: true })).rejects.toThrow();
    await f.complete();
    await f.courses.update(f.courseId, { published: true });
    expect(f.chapter(f.draft).draft).toBe(false);
    expect(await f.standing(done)).toMatchObject({ completedChapters: [f.a, f.b, f.c, f.d], currentChapter: f.draft });
  });
});
