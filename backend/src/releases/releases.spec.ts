import { courseFixture, lessonContent, questionContent } from '../../test/course-fixture';
import { hex } from '../../test/memory-db';
import { ModuleEditsService } from 'src/module-edits/module-edits.service';
import { share } from 'src/utils/barrier';
import { ReleasesService } from './releases.service';

const changed = { en: 'Changed', ar: 'معدّل' };
const now = new Date('2030-01-01T10:00:00Z');
const at = '2030-01-01T10:02:00.000Z';
const later = new Date('2030-01-02T10:00:00Z');

async function setup() {
  const f = courseFixture();
  const edits = new ModuleEditsService(f.db.repo('chapters'));
  const releases = new ReleasesService(f.db.repo('chapters'), f.chapters, edits);
  const draft = hex(await f.chapters.create(f.module()));
  const lesson = hex(await f.lessons.createInChapter({ ...lessonContent, chapterId: draft }));
  await f.questions.create({ ...questionContent, chapterId: draft, courseId: f.courseId });
  const listed = () => releases.list(f.courseId);
  return { ...f, edits, releases, draft, lesson, listed };
}

describe('scheduled releases', () => {
  afterEach(() => jest.useRealTimers());

  it('release a draft module when its time comes', async () => {
    const f = await setup();
    await f.releases.schedule(f.draft, at, now);
    await f.releases.releaseDue(new Date('2030-01-01T10:01:59Z'));
    expect(f.chapter(f.draft).draft).toBe(true);
    await f.releases.releaseDue(new Date(at));
    expect(f.chapter(f.draft).draft).toBe(false);
    expect(await f.listed()).toEqual([]);
  });

  it('refuse past times, incomplete drafts and live modules', async () => {
    const f = await setup();
    await expect(f.releases.schedule(f.draft, now.toISOString(), now)).rejects.toThrow(/future.*New/);
    await expect(f.releases.schedule(f.draft, 'soon', now)).rejects.toMatchObject({ status: 400 });
    await expect(f.releases.schedule(f.a, at, now)).rejects.toThrow(/no draft/);
    await f.lessons.remove(f.lesson);
    await expect(f.releases.schedule(f.draft, at, now)).rejects.toMatchObject({ status: 400 });
    expect(await f.listed()).toEqual([]);
  });

  it('can be moved, cancelled and brought forward', async () => {
    const f = await setup();
    await f.releases.schedule(f.draft, at, now);
    await f.releases.schedule(f.draft, '2030-01-01T12:00:00Z', now);
    await f.releases.releaseDue(new Date('2030-01-01T11:00:00Z'));
    expect(f.chapter(f.draft).draft).toBe(true);
    await f.releases.cancel(f.draft);
    await f.releases.releaseDue(later);
    expect(f.chapter(f.draft).draft).toBe(true);
    await f.releases.schedule(f.draft, at, now);
    await share(() => f.releases.releaseNow(f.draft));
    expect(f.chapter(f.draft).draft).toBe(false);
    expect(f.db.data.releases).toEqual([]);
  });

  it('end with unpublishing, deleting and discarding', async () => {
    const f = await setup();
    await f.releases.schedule(f.draft, at, now);
    await f.edits.start(f.a);
    await f.releases.schedule(f.a, at, now);
    await f.edits.discard(f.a);
    expect(f.db.data.releases).toHaveLength(1);
    await f.courses.update(f.courseId, { published: false });
    expect(f.db.data.releases).toEqual([]);
    await expect(f.releases.schedule(f.draft, at, now)).rejects.toMatchObject({ status: 400 });

    const g = await setup();
    await g.releases.schedule(g.draft, at, now);
    await g.chapters.remove(g.draft);
    expect(g.db.data.releases).toEqual([]);
  });

  it('catch up after downtime when the server starts', async () => {
    const f = await setup();
    await f.releases.schedule(f.draft, at, now);
    jest.useFakeTimers({ now: later });
    const restarted = new ReleasesService(f.db.repo('chapters'), f.chapters, f.edits);
    restarted.onApplicationBootstrap();
    await jest.advanceTimersByTimeAsync(1);
    expect(f.chapter(f.draft).draft).toBe(false);

    await f.edits.start(f.a);
    await f.releases.schedule(f.a, new Date(Date.now() + 60_000).toISOString());
    await jest.advanceTimersByTimeAsync(70_000);
    expect(f.db.data['module-edits']).toEqual([]);
    restarted.onModuleDestroy();
  });

  it('keep a draft that became invalid and say why', async () => {
    const f = await setup();
    await f.releases.schedule(f.draft, at, now);
    await f.lessons.remove(f.lesson);
    await f.releases.releaseDue(later);
    expect(f.chapter(f.draft).draft).toBe(true);
    const [failed] = await f.listed();
    expect(failed.state).toBe('failed');
    expect(failed.reasons.join(' ')).toContain('Module "New" needs at least one lesson.');
    await f.lessons.createInChapter({ ...lessonContent, chapterId: f.draft });
    await f.releases.releaseDue(later);
    expect(f.chapter(f.draft).draft).toBe(true);
    expect((await f.releases.schedule(f.draft, at, now)).state).toBe('pending');
  });

  it('retry a temporary error at most once a minute and then say why', async () => {
    const f = await setup();
    await f.releases.schedule(f.draft, at, now);
    const release = jest.spyOn(f.chapters, 'release').mockRejectedValue(new Error('connection lost'));
    const start = new Date(at).getTime();
    await f.releases.releaseDue(new Date(start));
    expect(release).toHaveBeenCalledTimes(1);
    expect((await f.listed())[0]).toMatchObject({ state: 'pending', retryAt: new Date(start + 60_000) });
    await f.releases.releaseDue(new Date(start + 30_000));
    expect(release).toHaveBeenCalledTimes(1);
    for (let minute = 1; minute < 5; minute++) await f.releases.releaseDue(new Date(start + minute * 60_000));
    expect(release).toHaveBeenCalledTimes(5);
    const [failed] = await f.listed();
    expect(failed.state).toBe('failed');
    expect(failed.reasons.join(' ')).toContain('connection lost');
    expect(f.chapter(f.draft).draft).toBe(true);
    release.mockRestore();
  });

  it('apply draft edits once', async () => {
    const f = await setup();
    const user = f.student({ lessonNum: 3 });
    await f.edits.start(f.a);
    await f.edits.updateModule(f.a, { title: changed });
    await f.edits.remove(f.a, 'lessons', f.chapter(f.a).lessons[0]);
    await f.releases.schedule(f.a, at, now);
    const left = { ...f.db.data.releases[0] };
    await Promise.all([f.releases.releaseDue(later), f.releases.releaseDue(later), share(() => f.releases.releaseNow(f.a)).catch(() => null)]);
    expect(f.chapter(f.a).title).toEqual(changed);
    expect((await f.standing(user)).lessonNum).toBe(2);

    // A schedule that outlived a crash does not touch later edits.
    const { id, ...stale } = left;
    f.db.add('releases', stale);
    await f.edits.start(f.a);
    await f.releases.releaseDue(later);
    expect(f.db.data['module-edits']).toHaveLength(1);
    expect(f.db.data.releases).toEqual([]);
  });
});
