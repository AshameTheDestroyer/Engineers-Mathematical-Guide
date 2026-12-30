import { courseFixture, lessonContent, questionContent } from '../../test/course-fixture';
import { hex, text } from '../../test/memory-db';
import { alone, share } from 'src/utils/barrier';
import { ModuleEditsService } from './module-edits.service';

const changed = { en: 'Changed', ar: 'معدّل' };
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

function setup() {
  const f = courseFixture();
  const edits = new ModuleEditsService(f.db.repo('chapters'));
  const ids: string[] = [...f.chapter(f.a).lessons];
  const q: string = f.chapter(f.a).quizQuestions[0];
  const lesson = (id: string) => f.db.data.lessons.find((l) => hex(l) === id);
  const snapshot = () => (['chapters', 'lessons', 'questions', 'users-enrolled-courses'].map((n) =>
    [...(f.db.data[n] ?? [])].sort((x, y) => hex(x).localeCompare(hex(y))).map(({ id, ...d }) => JSON.parse(JSON.stringify(d)))));
  return { ...f, edits, ids, q, lesson, snapshot };
}

describe('draft edits', () => {
  it('stay private and replace direct editing', async () => {
    const f = setup();
    const user = f.student();
    const before = f.snapshot();
    await f.edits.start(f.a);
    await expect(f.edits.start(f.a)).rejects.toMatchObject({ status: 409 });
    await f.edits.updateModule(f.a, { title: changed, attemptLimit: 3 });
    await f.edits.edit(f.a, 'lessons', f.ids[0], { title: changed });
    const added = await f.edits.add(f.a, 'lessons', { ...lessonContent, title: changed });
    expect(await f.edits.list(f.courseId)).toEqual([{ chapterId: f.a }]);
    expect(JSON.stringify([await f.chapters.findVisible(f.a, user), await f.lessons.findPage({ limit: 100 }, user)])).not.toContain('Changed');
    await expect(f.lessons.findOne(added.id)).rejects.toMatchObject({ status: 404 });

    const refused = { response: { code: 'draft-edits-open', message: expect.stringContaining('draft edits') } };
    for (const attempt of [
      () => f.chapters.update(f.a, { title: changed }), () => f.chapters.remove(f.a),
      () => f.chapters.reorderLessons(f.a, f.ids), () => f.chapters.reorderQuestions(f.a, [f.q]),
      () => f.lessons.update(f.ids[0], { title: changed }), () => f.lessons.remove(f.ids[0]),
      () => f.lessons.createInChapter({ chapterId: f.a, ...lessonContent }),
      () => f.questions.update(f.q, { XP: 5 }), () => f.questions.remove(f.q),
      () => f.questions.create({ ...questionContent, chapterId: f.a, courseId: f.courseId } as any),
    ]) await expect(attempt()).rejects.toMatchObject(refused);
    await f.chapters.update(f.b, { quizDuration: 20 });

    await f.edits.discard(f.a);
    expect(f.snapshot()).toEqual(before);
    await f.lessons.update(f.ids[0], { title: changed });
  });

  it('keep incomplete work and refuse to apply it', async () => {
    const f = setup();
    await f.edits.start(f.a);
    await f.edits.edit(f.a, 'lessons', f.ids[0], { content: { en: 'x', ar: '' } });
    await f.edits.add(f.a, 'questions', { ...questionContent, explanation: { en: '', ar: '' } });
    await f.edits.updateModule(f.a, { attemptLimit: 0 });
    const error = await f.edits.apply(f.a).catch((e) => e);
    expect(error.response.message).toHaveLength(4);
    expect(f.lesson(f.ids[0]).content).toEqual(text);
  });

  it('apply everything together and keep identities and progress', async () => {
    const f = setup();
    const user = f.student();
    await f.study(user, f.a, 2);
    const taker = f.student({ lessonNum: 5 });
    await f.lessons.checkPractice(f.ids[2], user, [0], '1');
    await f.start(taker, f.a);

    await f.edits.start(f.a);
    await f.edits.remove(f.a, 'lessons', f.ids[0]);
    await f.edits.edit(f.a, 'lessons', f.ids[2], { title: changed, practice: lessonContent.practice });
    const added = await f.edits.add(f.a, 'lessons', lessonContent);
    await f.edits.reorder(f.a, 'lessons', [f.ids[1], f.ids[2], added.id, f.ids[3]]);
    await f.edits.add(f.a, 'lessons', lessonContent);
    await f.edits.edit(f.a, 'questions', f.q, { answer: ['b'], lessonId: f.ids[2] });
    await f.edits.updateModule(f.a, { title: changed });
    const live = await f.edits.apply(f.a);

    expect(live.title).toEqual(changed);
    expect(live.lessons.slice(0, 4)).toEqual([f.ids[1], f.ids[2], added.id, f.ids[3]]);
    expect(f.lesson(f.ids[0])).toBeUndefined();
    expect((await f.questions.findOne(f.q)).lessonId).toBe(f.ids[2]);
    expect((await f.standing(user)).lessonNum).toBe(2);
    expect((await f.lessons.practiceStatus(f.ids[2], user)).solved).toEqual(['1']);
    expect((await f.standing(taker)).lessonNum).toBe(6);
    expect((await f.pass(taker)).passed).toBe(true);
    await expect(f.edits.apply(f.a)).rejects.toMatchObject({ status: 404 });
  });

  it('give a question that changes kind a new identity', async () => {
    const f = setup();
    await f.edits.start(f.a);
    const next = await f.edits.edit(f.a, 'questions', f.q, { kind: 'typed', expected: '4' });
    expect(next.id).not.toBe(f.q);
    await f.edits.apply(f.a);
    expect(f.chapter(f.a).quizQuestions).toEqual([next.id]);
  });

  it('apply once when asked twice at the same time', async () => {
    const f = setup();
    const user = f.student({ lessonNum: 3 });
    await f.edits.start(f.a);
    await f.edits.remove(f.a, 'lessons', f.ids[0]);
    const results = await Promise.allSettled([share(() => f.edits.apply(f.a)), share(() => f.edits.apply(f.a))]);
    expect(results.map((r) => r.status).sort()).toEqual(['fulfilled', 'rejected']);
    expect((await f.standing(user)).lessonNum).toBe(2);
  });

  it.each([0, 2])('undo everything when a write fails midway (%i)', async (skip) => {
    const f = setup();
    f.student({ lessonNum: 3 });
    await f.edits.start(f.a);
    await f.edits.remove(f.a, 'lessons', f.ids[0]);
    await f.edits.edit(f.a, 'lessons', f.ids[1], { title: changed });
    await f.edits.add(f.a, 'lessons', lessonContent);
    const before = f.snapshot();
    const repo = f.db.repo.bind(f.db);
    let failures = 1;
    jest.spyOn(f.db, 'repo').mockImplementation((name) => {
      const real = repo(name);
      const failing = skip === 0 ? 'users-enrolled-courses' : 'chapters';
      if (name === failing) real.updateOne = real.replaceOne = async (...args: any[]) => {
        if (failures-- > 0) throw new Error('down');
        const again = repo(name);
        return args[1].$set ? again.updateOne(...args) : again.replaceOne(...args);
      };
      return real;
    });
    (f.edits as any).repo = f.db.repo('chapters-x');
    await expect(f.edits.apply(f.a)).rejects.toThrow('down');
    expect(f.snapshot()).toEqual(before);
    await f.edits.apply(f.a);
    expect(f.lesson(f.ids[1]).title).toEqual(changed);
  });

  it('undo an interrupted apply on startup', async () => {
    const f = setup();
    await f.edits.start(f.a);
    const { _id, id, ...old } = f.lesson(f.ids[0]);
    Object.assign(f.db.data['module-edits'][0], { state: 'applying', undo: [{ collection: 'lessons', id: f.ids[0], before: old, after: null }], moves: [] });
    f.lesson(f.ids[0]).title = changed;
    await f.edits.onApplicationBootstrap();
    expect(f.lesson(f.ids[0]).title).toEqual(text);
    await f.edits.find(f.a);
  });

  it('hold requests while applying', async () => {
    const seen: string[] = [];
    await Promise.all([
      share(async () => { await pause(10); seen.push('first'); }),
      share(() => alone(async () => { seen.push('start'); await pause(10); seen.push('end'); })),
      pause(2).then(() => share(async () => { seen.push('later'); })),
    ]);
    expect(seen).toEqual(['first', 'start', 'end', 'later']);
  });
});
