import { MemoryDb, hex, sampleCourse, text } from '../../test/memory-db';
import { UserEnrolledCoursesService } from 'src/user-enrolled-courses/user-enrolled-courses.service';
import { lessonProblems } from 'src/course/publish-gate';
import { LessonService } from './lesson.service';

const problem = (id: string, answer: number) => ({
  id, question: text, options: ['a', 'b', 'c'], optionsAr: ['أ', 'ب', 'ج'], answer: [answer], explanation: text,
});

function setup(practice: object = { practice: [problem('1', 0), problem('2', 2)] }) {
  const db = new MemoryDb();
  const sample = sampleCourse(db, practice);
  const none: any = {};
  const enrollments = db.repo('users-enrolled-courses');
  const lessons = new LessonService(db.repo('lessons'), none, enrollments);
  const progress = new UserEnrolledCoursesService(
    enrollments, none, sample.courseService, db.repo('chapters'), db.repo('lessons'),
    db.repo('questions'), db.repo('users-passed-courses'), none,
  );
  const [first] = sample.chapters;
  const lessonId: string = first.lessons[0];
  const complete = (student: any) => progress.completeLesson({ ...student }, { chapterId: hex(first), lessonNum: 1 });
  return { ...sample, db, lessons, progress, lessonId, complete };
}

describe('practice problems', () => {
  it('completes a lesson only after every problem is solved', async () => {
    const { enroll, lessons, lessonId, complete } = setup();
    const student = enroll({});
    await lessons.checkPractice(lessonId, student.userId, [0], '1');
    expect((await lessons.checkPractice(lessonId, student.userId, [1], '2')).correct).toBe(false);
    await expect(complete(student)).rejects.toThrow('Solve every practice problem');
    expect(await lessons.practiceStatus(lessonId, student.userId)).toEqual({ solved: ['1'] });
    await lessons.checkPractice(lessonId, student.userId, [2], '2');
    await complete(student);
    expect(student.lessonNum).toBe(2);
  });

  it('keeps solved problems through reordering and editing', async () => {
    const { enroll, lessons, lessonId } = setup();
    const student = enroll({});
    await lessons.checkPractice(lessonId, student.userId, [2], '2');
    await lessons.update(lessonId, { practice: [problem('2', 2), problem('1', 0)] });
    expect(await lessons.practiceStatus(lessonId, student.userId)).toEqual({ solved: ['2'] });
    expect((await lessons.findAdmin(lessonId)).practice.map((p) => p.id)).toEqual(['2', '1']);
  });

  it('hides answers from students', async () => {
    const { lessons, lessonId } = setup();
    const [view] = await lessons.viewsFor([await lessons.findOne(lessonId)]);
    expect((view as any).practice[1]).toEqual({
      id: '2', question: text, options: ['a', 'b', 'c'], optionsAr: ['أ', 'ب', 'ج'], multiple: false,
    });
  });

  it('counts the original problem of an older lesson and older progress', async () => {
    const { enroll, lessons, lessonId, complete } = setup({
      practiceQuestion: text, practiceOptions: ['a', 'b'], practiceOptionsAr: ['أ', 'ب'], practiceAnswer: [0], practiceExplanation: text,
    });
    const student = enroll({ practicedLessons: [lessonId] });
    expect(await lessons.practiceStatus(lessonId, student.userId)).toEqual({ solved: ['1'] });
    const { practice } = await lessons.findAdmin(lessonId);
    await lessons.update(lessonId, { practice: [...practice, problem('2', 1)] });
    await expect(complete(student)).rejects.toThrow('Solve every practice problem');
    await lessons.checkPractice(lessonId, student.userId, [1], '2');
    await complete(student);
    expect(student.lessonNum).toBe(2);
  });

  it('leaves earlier progress and grades untouched', async () => {
    const { enroll, progress, chapters, lessons, complete } = setup();
    const grades = { [hex(chapters[0])]: 75 };
    const lessonId = chapters[1].lessons[0];
    const student = enroll({ chapterNum: 2, grades, practicedLessons: [lessonId] });
    expect(await lessons.practiceStatus(lessonId, student.userId)).toEqual({ solved: ['1'] });
    await lessons.checkPractice(lessonId, student.userId, [2], '2');
    await expect(complete(student)).rejects.toThrow('not the current lesson');
    await progress.completeLesson({ ...student }, { chapterId: hex(chapters[1]), lessonNum: 1 });
    expect(student).toMatchObject({ chapterNum: 2, lessonNum: 2, grades });
  });

  it('names the incomplete problem', () => {
    const check = (changes: object) =>
      lessonProblems({ title: text, content: text, practice: [problem('1', 0), { ...problem('2', 0), ...changes } as any] });
    expect(check({})).toEqual([]);
    for (const changes of [
      { question: { en: 'Q', ar: '' } },
      { question: { en: '', ar: 'س' } },
      { options: ['a', '', 'c'] },
      { optionsAr: ['أ', '', 'ج'] },
      { answer: [] },
      { answer: [3] },
      { explanation: { en: 'E' } },
    ]) {
      expect(check(changes)).toEqual([expect.stringContaining('practice problem 2')]);
    }
    expect(lessonProblems({ title: text, content: text, practice: [] })).toEqual(['at least one practice problem']);
  });
});
