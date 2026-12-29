import { courseFixture, lessonContent } from '../../test/course-fixture';
import { text } from '../../test/memory-db';
import { StatisticsService } from './statistics.service';

const DAY = 86_400_000;
function setup() {
  const f = courseFixture();
  const stats = new StatisticsService(f.db.repo('courses'));
  const read = (q: object = { minAttempts: '1' }) => stats.forCourse(f.courseId, q);
  const [one, two] = f.chapter(f.a).lessons as string[];
  const take = async (userId: string, answers: unknown[]) => {
    await f.start(userId, f.a);
    await f.progress.updateExam(userId, { answers, finalized: true });
    await f.progress.submitExam(userId);
    await f.progress.endExam(userId);
  };
  const atExam = () => f.student({ lessonNum: 5 });
  return { ...f, stats, read, one, two, take, atExam };
}

describe('course statistics', () => {
  it('ranks questions by miss rate, then misses', async () => {
    const f = setup();
    const [x, y] = [f.student(), f.student()];
    for (const [user, lesson, pick] of [[x, f.one, 1], [x, f.one, 1], [x, f.one, 0], [y, f.one, 0], [x, f.two, 1], [y, f.two, 1]] as const) {
      await f.lessons.checkPractice(lesson, user, [pick], '1');
    }
    const z = f.atExam();
    await f.take(z, [1]);
    await f.take(z, [1]);
    await f.take(z, [1]);
    let missed = (await f.read()).mostMissed;
    expect(missed.map((m) => [m.attempts, m.misses, m.rate])).toEqual([[3, 3, 1], [2, 2, 1], [4, 2, 0.5]]);
    expect(missed[0]).toMatchObject({ module: text, lesson: null });
    expect(missed[1].lesson).toEqual(text);
    expect((await f.read({})).mostMissed).toEqual([]);
    await f.lessons.remove(f.two);
    missed = (await f.read()).mostMissed;
    expect(missed).toHaveLength(2);
  });

  it('counts partial credit as a miss and each submission once', async () => {
    const f = setup();
    const user = f.atExam();
    f.db.data.questions[0].answer = ['a', 'b'];
    await Promise.all([1, 2].map(() => f.lessons.checkPractice(f.one, user, [], '1', undefined, undefined, 'submission-1')));
    await f.start(user, f.a);
    await f.progress.updateExam(user, { answers: [[0]], finalized: true });
    await Promise.allSettled([f.progress.submitExam(user), f.progress.submitExam(user)]);
    await f.progress.submitExam(user);
    expect((await f.read()).mostMissed.map((m) => [m.attempts, m.misses])).toEqual([[1, 1], [1, 1]]);
  });

  it('shows 10 or 25 rows', async () => {
    const f = setup();
    f.db.data.lessons[0].practice = Array.from({ length: 30 }, (_, i) => ({ ...lessonContent.practice[0], id: `p${i}` }));
    const user = f.student();
    for (let i = 0; i < 30; i++) await f.lessons.checkPractice(f.one, user, [0], `p${i}`);
    expect((await f.read()).mostMissed).toHaveLength(10);
    expect((await f.read({ minAttempts: '1', rows: '25' })).mostMissed).toHaveLength(25);
  });

  it('finds idle students on their step', async () => {
    const f = setup();
    const old = new Date(Date.now() - 10 * DAY);
    const idle = f.student({ lessonNum: 3, lastStudied: old });
    f.student({ lessonNum: 3, lastStudied: new Date(Date.now() - 2 * DAY) });
    const step = async (q = {}) => (await f.read(q)).modules[0].steps[2];
    expect(await step()).toMatchObject({ lessonNum: 3, total: 2, idle: 1 });
    expect((await step({ days: '1' })).idle).toBe(2);
    await f.lessons.checkPractice(f.chapter(f.a).lessons[2], idle, [1], '1');
    expect((await step()).idle).toBe(0);

    const waiting = f.student({ lessonNum: 5, lastStudied: old });
    const mine = f.db.data['users-enrolled-courses'].find((e) => e.userId === waiting);
    await f.start(waiting, f.a);
    expect(mine.lastStudied).not.toBe(old);
    mine.lastStudied = old;
    await f.progress.endExam(waiting);
    expect(mine.lastStudied).not.toBe(old);
  });

  it('totals students who finished', async () => {
    const f = setup();
    f.student({ chapterNum: 5 });
    f.db.add('users-passed-courses', { userId: 'gone', courseId: f.courseId });
    expect((await f.read()).finished).toBe(2);
  });

  it('lists blocked students and resets their attempts only', async () => {
    const f = setup();
    Object.assign(f.chapter(f.a), { attemptLimit: 1, retakeWait: 60 });
    const user = f.atExam();
    f.db.data.users[0].username = 'learner';
    await expect(f.stats.resetAttempts(f.courseId, f.a, user)).rejects.toMatchObject({ status: 404 });
    await f.take(user, [1]);
    const before = JSON.stringify(f.db.data['users-enrolled-courses']);
    expect((await f.read()).modules[0].blocked).toEqual([expect.objectContaining({ userId: user, username: 'learner', used: 1 })]);
    await f.stats.resetAttempts(f.courseId, f.a, user);
    expect(JSON.stringify(f.db.data['users-enrolled-courses'])).toBe(before);
    expect((await f.read()).modules[0].blocked).toEqual([]);
    await f.start(user, f.a);
  });
});
