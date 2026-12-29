import { MemoryDb, hex, sampleCourse, text } from '../../test/memory-db';
import { LessonService } from 'src/lesson/lesson.service';
import { UserEnrolledCoursesService } from './user-enrolled-courses.service';

function setup() {
  const db = new MemoryDb();
  const sample = sampleCourse(db, {
    practiceQuestion: text,
    practiceOptions: ['a', 'b'],
    practiceOptionsAr: ['أ', 'ب'],
    practiceAnswer: [0],
    practiceExplanation: text,
  });
  const none: any = {};
  const enrollments = db.repo('users-enrolled-courses');
  const lessons = new LessonService(db.repo('lessons'), none, enrollments);
  const progress = new UserEnrolledCoursesService(
    enrollments, none, sample.courseService, db.repo('chapters'), db.repo('lessons'),
    db.repo('questions'), db.repo('users-passed-courses'), { award: async (_u: string, _c: string, xp: number) => xp } as any,
  );
  const [first] = sample.chapters;
  const target = { courseId: sample.courseId, chapterId: hex(first) };
  const pass = async (userId: string) => {
    await progress.updateExam(userId, { answers: [0], finalized: true } as any);
    return (await progress.submitExam(userId)).result;
  };
  return { ...sample, lessons, progress, first, target, pass };
}

describe('progress after a lesson is removed', () => {
  it.each([0, 3])('lets a student waiting at the exam pass it (removed lesson %i)', async (index) => {
    const { enroll, lessons, progress, first, target, pass } = setup();
    const student = enroll({ lessonNum: 5, canDoExam: true });
    await lessons.remove(first.lessons[index]);
    expect(student).toMatchObject({ chapterNum: 1, lessonNum: 4, canDoExam: true });
    expect((await progress.startExam(student.userId, target)).lessonNum).toBe(4);
    expect(await pass(student.userId)).toMatchObject({ passed: true, XP: 2 });
    expect(student).toMatchObject({ chapterNum: 2, lessonNum: 1 });
  });

  it('keeps a student partway through on the same lesson', async () => {
    const { enroll, lessons, first } = setup();
    const student = enroll({ lessonNum: 3 });
    await lessons.remove(first.lessons[3]);
    expect(student.lessonNum).toBe(3);
    await lessons.remove(first.lessons[0]);
    expect(student).toMatchObject({ lessonNum: 2, canDoExam: false });
  });

  it('leaves earlier modules alone', async () => {
    const { enroll, lessons, first } = setup();
    const student = enroll({ chapterNum: 2, lessonNum: 3, grades: { [hex(first)]: 100 } });
    await lessons.remove(first.lessons[0]);
    expect(student).toMatchObject({ chapterNum: 2, lessonNum: 3, grades: { [hex(first)]: 100 } });
  });

  it('moves a running exam with the module', async () => {
    const { enroll, lessons, progress, first, target, pass } = setup();
    const student = enroll({ lessonNum: 5 });
    await progress.startExam(student.userId, target);
    await lessons.remove(first.lessons[1]);
    expect((await progress.findExam(student.userId)).exam?.lessonNum).toBe(4);
    expect((await pass(student.userId))?.passed).toBe(true);
  });

  it('repairs a position that is already past the exam', async () => {
    const { enroll, progress, target, pass } = setup();
    const reader = enroll({ lessonNum: 6 });
    expect((await progress.findForUser(reader.userId))[0]).toMatchObject({ lessonNum: 5, canDoExam: true, progress: 40 });
    const direct = enroll({ lessonNum: 6 });
    await progress.startExam(direct.userId, target);
    expect((await pass(direct.userId))?.passed).toBe(true);
  });
});
