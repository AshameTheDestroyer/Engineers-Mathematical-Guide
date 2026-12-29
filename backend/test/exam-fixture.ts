import { ChapterService } from 'src/chapter/chapter.service';
import { LessonService } from 'src/lesson/lesson.service';
import { QuestionService } from 'src/question/question.service';
import { UserEnrolledCoursesService } from 'src/user-enrolled-courses/user-enrolled-courses.service';
import { MemoryDb, hex, sampleCourse, text } from './memory-db';

/** The question bank, services and one student waiting at the first exam. */
export function examFixture() {
  const db = new MemoryDb();
  const sample = sampleCourse(db, {
    practice: [{ id: '1', question: text, options: ['a', 'b'], optionsAr: ['أ', 'ب'], answer: [0], explanation: text }],
  });
  const none: any = {};
  const enrollments = db.repo('users-enrolled-courses');
  const lessons = new LessonService(db.repo('lessons'), none, enrollments);
  const chapters = new ChapterService(db.repo('chapters'), none);
  const questions = new QuestionService(db.repo('questions'), none);
  const progress = new UserEnrolledCoursesService(
    enrollments, none, sample.courseService, db.repo('chapters'), db.repo('lessons'),
    db.repo('questions'), db.repo('users-passed-courses'), { award: async (_u: string, _c: string, xp: number) => xp } as any,
  );
  const [chapter] = sample.chapters;
  const target = { courseId: sample.courseId, chapterId: hex(chapter) };
  const content = (name: string, extra: object = {}) => ({
    question: { en: name, ar: `${name}-ar` }, options: ['a', 'b'], optionsAr: ['أ', 'ب'],
    answer: ['a'], explanation: { en: `why ${name}`, ar: 'لماذا' }, XP: 2, ...target, ...extra,
  });
  Object.assign(db.data.questions.find((q) => hex(q) === chapter.quizQuestions[0]), content('q0'));
  const add = async (name: string, extra: object = {}) => hex(await questions.create(content(name, extra) as any));
  const student = sample.enroll({ lessonNum: 5, canDoExam: true });
  const userId: string = student.userId;
  const start = async () => (await progress.startExam(userId, target)) as any;
  const answer = (answers: number[]) => progress.updateExam(userId, { answers, finalized: true });
  const finish = async (answers: number[]) => {
    await answer(answers);
    const graded = (await progress.submitExam(userId)) as any;
    await progress.endExam(userId);
    return graded;
  };
  const review = async () => (await progress.findReview(userId, target.chapterId)).exam as any;
  const current = async () => (await progress.findExam(userId)).exam as any;
  return { ...sample, db, lessons, chapters, questions, progress, chapter, target, add, student, userId, start, answer, finish, review, current };
}
