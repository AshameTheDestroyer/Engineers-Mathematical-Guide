import { examFixture } from '../../test/exam-fixture';
import { hex } from '../../test/memory-db';

function setup(rules: object = {}) {
  const f = examFixture();
  const { chapterId } = f.target;
  Object.assign(f.chapter, rules);
  const access = () => f.progress.findAccess(f.userId, chapterId);
  const used = () => f.db.data['exam-attempts']?.[0]?.used ?? 0;
  return { ...f, access, used };
}
const code = (name: string) => ({ response: { code: name } });

describe('retake rules', () => {
  afterEach(() => jest.useRealTimers());
  const later = (ms: number) => jest.setSystemTime(Date.now() + ms);
  const freeze = () => jest.useFakeTimers({ now: new Date('2030-01-01T10:00:00Z') });

  it('counts nothing without rules or from before a limit', async () => {
    const f = setup();
    await f.start();
    await f.finish([1]);
    await f.start();
    await f.chapters.update(f.target.chapterId, { attemptLimit: 2 });
    await f.finish([1]);
    expect(f.used()).toBe(0);
    expect(await f.access()).toMatchObject({ limit: 2, left: 2, blocked: null });
  });

  it('blocks after the limit and follows later changes', async () => {
    const f = setup({ attemptLimit: 2 });
    await f.start();
    // Resuming neither counts nor blocks.
    await f.start();
    await f.finish([1]);
    await f.start();
    expect(await f.access()).toMatchObject({ left: 0, blocked: null });
    await f.start();
    await f.finish([1]);
    expect(await f.access()).toMatchObject({ left: 0, blocked: 'limit' });
    await expect(f.start()).rejects.toMatchObject(code('no-attempts-left'));
    expect((await f.review()).result.grade).toBe(0);
    f.chapter.attemptLimit = 3;
    expect((await f.access()).left).toBe(1);
    f.chapter.attemptLimit = null;
    await f.start();
  });

  it('makes the student wait after a failure', async () => {
    freeze();
    const f = setup({ retakeWait: 5 });
    await f.start();
    await f.finish([1]);
    expect(await f.access()).toMatchObject({ left: null, blocked: 'wait', retryAt: new Date('2030-01-01T10:05:00Z') });
    await expect(f.start()).rejects.toMatchObject(code('retake-wait'));
    later(5 * 60_000);
    await f.start();
    await f.finish([0]);
    expect(f.db.data['exam-attempts'][0].failedAt).toBeNull();
  });

  it.each([true, false])('counts a timed-out attempt (limit used up: %p)', async (up) => {
    freeze();
    const f = setup({ attemptLimit: up ? 1 : 5, retakeWait: 5 });
    await f.start();
    later(22 * 60_000);
    await f.progress.endExam(f.userId);
    expect(f.used()).toBe(1);
    expect(await f.access()).toMatchObject(up ? { blocked: 'limit' } : { blocked: 'wait', retryAt: new Date('2030-01-01T10:25:00Z') });
  });

  it('counts an abandoned attempt and survives leaving the course', async () => {
    const f = setup({ attemptLimit: 2, retakeWait: 5 });
    await f.start();
    await f.progress.endExam(f.userId);
    await expect(f.start()).rejects.toMatchObject(code('retake-wait'));
    f.chapter.retakeWait = null;
    await f.start();
    await f.progress.remove(hex(f.student));
    f.db.add('users-enrolled-courses', { userId: f.userId, courseId: f.courseId, chapterNum: 1, lessonNum: 5 });
    f.chapter.retakeWait = 5;
    expect(await f.access()).toMatchObject({ left: 0, blocked: 'limit' });
    await expect(f.start()).rejects.toMatchObject(code('no-attempts-left'));
  });

  it('counts once when two starts meet', async () => {
    const f = setup({ attemptLimit: 3 });
    const results = await Promise.allSettled([f.start(), f.start()]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(f.used()).toBe(1);
  });

  it.each([{ attemptLimit: 0 }, { attemptLimit: 1.5 }, { retakeWait: -2 }, { retakeWait: 1e9 }])('refuses %p', async (rules) => {
    const f = setup();
    await expect(f.chapters.update(f.target.chapterId, rules)).rejects.toMatchObject({ status: 400 });
  });
});
