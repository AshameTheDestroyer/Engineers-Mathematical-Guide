import { MemoryDb, hex, sampleCourse, text } from '../../test/memory-db';
import { LessonService } from 'src/lesson/lesson.service';
import { toPublicLesson } from 'src/lesson/lesson-public';
import { lessonProblems, questionProblems } from './publish-gate';

const choices = (n: number) => Array.from({ length: n }, (_, i) => `c${i}`);
const problem = (n: number) => ({ id: '1', question: text, options: choices(n), optionsAr: choices(n), answer: [0], explanation: text });
const lesson = (n: number) => ({ title: text, content: text, practice: [problem(n)] });

function setup() {
  const db = new MemoryDb();
  const { course, chapters } = sampleCourse(db, lesson(3));
  const service = new LessonService(db.repo('lessons'), {} as any, db.repo('users-enrolled-courses'));
  return { db, course, chapter: chapters[0], service };
}

describe('number of practice choices', () => {
  it.each([0, 1, 2, 3, 4, 5, 8])('treats %i choices as exam questions do', (n) => {
    const exam = { question: text, options: choices(n), optionsAr: choices(n), answer: ['c0'], explanation: text, XP: 1 };
    const allowed = n >= 2 && n <= 4;
    expect(lessonProblems(lesson(n)).length === 0).toBe(allowed);
    expect(questionProblems(exam).length === 0).toBe(allowed);
    if (!allowed) expect(lessonProblems(lesson(n))[0]).toContain('practice problem 1 to have 2 to 4 choices');
  });

  it.each([1, 5])('refuses to save %i choices on a published course', async (n) => {
    const { service, chapter } = setup();
    await expect(service.update(chapter.lessons[0], lesson(n))).rejects.toMatchObject({
      response: { message: expect.arrayContaining([expect.stringContaining('2 to 4 choices')]) },
    });
    await expect(service.createInChapter({ chapterId: hex(chapter), ...lesson(n) })).rejects.toThrow();
  });

  it('leaves a problem with too many choices out of the student view', () => {
    const { db } = setup();
    const legacy = db.add('lessons', {
      title: text, content: text, practiceQuestion: text, practiceOptions: choices(5), practiceAnswer: [0],
    });
    expect(toPublicLesson(legacy).practice).toEqual([]);
  });
});
