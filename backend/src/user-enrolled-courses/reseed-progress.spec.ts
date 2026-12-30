import { ObjectId } from 'mongodb';
import { settle } from './progress-fit';
const { reseededProgress } = require('../../scripts/seed-progress');

const chapters = [1, 2, 3].map(() => ({ _id: new ObjectId(), lessons: ['a', 'b', 'c', 'd'] }));
const [a, b, c] = chapters.map((chapter) => chapter._id.toHexString());
const extra = new ObjectId().toHexString();

describe('progress kept across a reseed', () => {
  it('offers the exam to a student who finished an extra lesson', () => {
    expect(reseededProgress({ chapterNum: 1, lessonNum: 6, canDoExam: true }, chapters)).toMatchObject({
      lessonNum: 5,
      canDoExam: true,
      progress: 27,
    });
  });

  it('moves a running exam to the same place', () => {
    const exam = { chapterId: b, lessonNum: 6, result: null };
    expect(reseededProgress({ chapterNum: 2, lessonNum: 6, exam }, chapters)).toMatchObject({
      lessonNum: 5,
      'exam.lessonNum': 5,
    });
  });

  it('leaves progress that still fits and finished courses alone', () => {
    expect(reseededProgress({ chapterNum: 2, lessonNum: 3 }, chapters)).toMatchObject({ chapterNum: 2, lessonNum: 3, completedChapters: [a] });
    expect(reseededProgress({ chapterNum: 4, lessonNum: 1 }, chapters)).toMatchObject({ chapterNum: 4, lessonNum: 1, currentChapter: null, progress: 100 });
  });

  it('keeps completed modules and the current step after an admin reordered them', () => {
    const moved = [c, a, b];
    const expected = { chapterNum: 1, lessonNum: 3, completedChapters: [c], currentChapter: a, progress: 47 };
    expect(reseededProgress({ chapterNum: 2, lessonNum: 3, completedChapters: [c], currentChapter: a }, chapters, moved)).toMatchObject(expected);
    expect(reseededProgress({ chapterNum: 2, lessonNum: 3 }, chapters, moved)).toMatchObject(expected);
  });

  it('drops progress in modules the reseed removes and ends an exam there', () => {
    const exam = { chapterId: extra, lessonNum: 5, result: null };
    const changes = reseededProgress({ chapterNum: 4, lessonNum: 5, completedChapters: [b], currentChapter: extra, exam }, chapters, [a, b, c, extra]);
    expect(changes).toMatchObject({ chapterNum: 1, lessonNum: 1, completedChapters: [b], currentChapter: a, exam: null });
    const kept = reseededProgress({ chapterNum: 2, lessonNum: 2, completedChapters: [extra, a], currentChapter: c }, chapters);
    expect(settle(kept, [a, b, c].map((id) => ({ id, count: 5, hasExam: true })))).toEqual(kept);
  });
});
