import { ObjectId } from 'mongodb';
const { reseededProgress } = require('../../scripts/seed-progress');

const chapters = [1, 2].map(() => ({ _id: new ObjectId(), lessons: ['a', 'b', 'c', 'd'] }));

describe('progress kept across a reseed', () => {
  it('offers the exam to a student who finished an extra lesson', () => {
    expect(reseededProgress({ chapterNum: 1, lessonNum: 6, canDoExam: true }, chapters)).toEqual({
      lessonNum: 5,
      canDoExam: true,
      progress: 40,
    });
  });

  it('moves a running exam to the same place', () => {
    const exam = { chapterId: chapters[1]._id.toHexString(), lessonNum: 6, result: null };
    expect(reseededProgress({ chapterNum: 2, lessonNum: 6, exam }, chapters)).toMatchObject({
      lessonNum: 5,
      'exam.lessonNum': 5,
    });
  });

  it('leaves progress that still fits and finished courses alone', () => {
    expect(reseededProgress({ chapterNum: 2, lessonNum: 3 }, chapters)).toBeNull();
    expect(reseededProgress({ chapterNum: 3, lessonNum: 1 }, chapters)).toBeNull();
  });
});
