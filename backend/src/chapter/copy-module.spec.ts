import { courseFixture } from '../../test/course-fixture';
import { hex, sampleCourse, text } from '../../test/memory-db';
import { ModuleEditsService } from 'src/module-edits/module-edits.service';

function setup() {
  const f = courseFixture();
  const source = f.chapter(f.a);
  Object.assign(source, { shuffleChoices: true, attemptLimit: 3, retakeWait: 10, quizLength: 1, quizXP: 5 });
  const question = (id: string) => f.db.data.questions.find((q) => hex(q) === id);
  const lesson = (id: string) => f.db.data.lessons.find((l) => hex(l) === id);
  question(source.quizQuestions[0]).lessonId = source.lessons[2];
  question(source.quizQuestions[0]).keepOrder = true;
  const other = sampleCourse(f.db, {}).course;
  other.chapters = [];
  return { ...f, source, question, lesson, other };
}

describe('copying a module', () => {
  it('makes an independent draft at the end of a published course', async () => {
    const f = setup();
    f.other.chapters = [f.b];
    f.db.add('releases', { _id: f.a, chapterId: f.a });
    const edits = new ModuleEditsService(f.db.repo('chapters'));
    await edits.start(f.a);
    await edits.updateModule(f.a, { attemptLimit: 9 });
    const before = JSON.stringify(f.source);

    const id = hex(await f.chapters.copy(f.a, hex(f.other)));
    const copy = f.chapter(id);
    expect(f.other.chapters).toEqual([f.b, id]);
    expect(copy).toMatchObject({ draft: true, courseId: hex(f.other), sortNumber: 2, title: { en: 'Text (copy)', ar: 'نص (نسخة)' }, description: text, quizDuration: 20, shuffleChoices: true, attemptLimit: 3, retakeWait: 10, quizLength: 1, quizXP: 5 });
    expect(copy.lessons).toHaveLength(4);
    expect(copy.lessons.some((l: string) => f.source.lessons.includes(l))).toBe(false);
    expect(f.lesson(copy.lessons[0]).practice[0].id).not.toBe('1');
    expect(f.question(copy.quizQuestions[0])).toMatchObject({ chapterId: id, courseId: hex(f.other), lessonId: copy.lessons[2], keepOrder: true, answer: ['a'] });
    expect(f.db.data.releases).toHaveLength(1);
    expect(f.db.data['module-edits']).toHaveLength(1);
    expect(f.other.showcase).toBeUndefined();

    await f.chapters.update(id, { attemptLimit: 1 });
    await f.lessons.remove(copy.lessons[2]);
    expect(JSON.stringify(f.source)).toBe(before);
    expect(f.question(f.source.quizQuestions[0]).lessonId).toBe(f.source.lessons[2]);
  });

  it('copies a draft into its own course or, as an ordinary module, into an unpublished one', async () => {
    const f = setup();
    const draft = hex(await f.chapters.copy(f.a));
    const again = hex(await f.chapters.copy(draft, f.courseId));
    expect(f.course.chapters.slice(-2)).toEqual([draft, again]);
    expect(f.chapter(again).draft).toBe(true);
    f.other.published = false;
    const plain = await f.chapters.copy(draft, hex(f.other));
    expect(plain.draft).toBeUndefined();
  });

  it('refuses an unknown course', async () => {
    const f = setup();
    await expect(f.chapters.copy(f.a, 'nope')).rejects.toMatchObject({ status: 400 });
    await expect(f.chapters.copy(f.a, 'a'.repeat(24))).rejects.toMatchObject({ status: 400 });
  });
});
