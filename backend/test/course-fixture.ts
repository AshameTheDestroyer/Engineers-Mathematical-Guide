import { QueryBuilderService } from 'src/query-builder/query-builder.service';
import { ChapterService } from 'src/chapter/chapter.service';
import { CourseService } from 'src/course/course.service';
import { LessonService } from 'src/lesson/lesson.service';
import { QuestionService } from 'src/question/question.service';
import { UserEnrolledCoursesService } from 'src/user-enrolled-courses/user-enrolled-courses.service';
import { MemoryDb, hex, sampleCourse, text } from './memory-db';

export const lessonContent = {
  title: text,
  content: text,
  practice: [{ id: '1', question: text, options: ['a', 'b'], optionsAr: ['أ', 'ب'], answer: [0], explanation: text }],
};
export const questionContent = { question: text, options: ['a', 'b'], optionsAr: ['أ', 'ب'], answer: ['a'], explanation: text, XP: 2 };

/** A published course of four modules with the real services. Each module has four lessons and an exam. */
export function courseFixture() {
  const db = new MemoryDb();
  const { course, courseId, enroll } = sampleCourse(db, lessonContent);
  const more = sampleCourse(db, lessonContent);
  db.data.courses = [course];
  for (const chapter of more.chapters) {
    chapter.courseId = courseId;
    course.chapters.push(hex(chapter));
  }
  const [a, b, c, d]: string[] = [...course.chapters];
  const none: any = {};
  const query = (name: string): any => new QueryBuilderService(db.repo(name));
  const enrollments = db.repo('users-enrolled-courses');
  const courses = new CourseService(db.repo('courses'), query('courses'));
  const lessons = new LessonService(db.repo('lessons'), query('lessons'), enrollments);
  const chapters = new ChapterService(db.repo('chapters'), query('chapters'));
  const questions = new QuestionService(db.repo('questions'), query('questions'));
  const progress = new UserEnrolledCoursesService(
    enrollments, none, courses, db.repo('chapters'), db.repo('lessons'),
    db.repo('questions'), db.repo('users-passed-courses'), { award: async (_u: string, _c: string, xp: number) => xp } as any,
  );
  const chapter = (id: string) => db.data.chapters.find((doc) => hex(doc) === id);
  const student = (position: object = {}) => {
    const doc = enroll(position);
    return doc.userId as string;
  };
  const standing = async (userId: string) => (await progress.findForUser(userId))[0] as any;
  const study = async (userId: string, chapterId: string, count = 4) => {
    for (let i = 0; i < count; i++) {
      const now = await standing(userId);
      await lessons.checkPractice(chapter(chapterId).lessons[now.lessonNum - 1], userId, [0], '1');
      await progress.completeLesson(await progress.findOne(hex(now)), { chapterId, lessonNum: now.lessonNum });
    }
  };
  const start = (userId: string, chapterId: string) => progress.startExam(userId, { courseId, chapterId });
  const pass = async (userId: string) => {
    const exam = (await progress.findExam(userId)).exam!;
    await progress.updateExam(userId, { answers: exam.answers.map(() => 0), finalized: true });
    const graded = await progress.submitExam(userId);
    await progress.endExam(userId);
    return graded.result!;
  };
  const finish = async (userId: string, ...ids: string[]) => {
    for (const id of ids) {
      await study(userId, id, 5 - (await standing(userId)).lessonNum);
      await start(userId, id);
      await pass(userId);
    }
  };
  const module = (title = 'New') => ({ courseId, title: { en: title, ar: 'جديد' }, description: text, quizDuration: 10, quizXP: 0, sortNumber: 1, lessons: [], quizQuestions: [] });
  const open = async (userId: string | undefined) => {
    const firsts = course.chapters.map((id: string) => db.data.lessons.find((l) => hex(l) === chapter(id).lessons[0]));
    const views: any[] = await lessons.viewsFor(firsts, userId);
    return course.chapters.filter((_id: string, i: number) => views.some((v) => String(v.id) === hex(firsts[i]) && !v.locked));
  };
  return { db, course, courseId, a, b, c, d, courses, lessons, chapters, questions, progress, chapter, student, standing, study, start, pass, finish, module, open };
}
