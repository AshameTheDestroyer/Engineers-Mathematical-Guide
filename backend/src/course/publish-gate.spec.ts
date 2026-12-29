import { lessonProblems, questionProblems } from './publish-gate';

const text = { en: 'Text', ar: 'نص' };
const lesson = {
  title: text,
  content: text,
  practiceQuestion: text,
  practiceOptions: ['a', 'b'],
  practiceOptionsAr: ['أ', 'ب'],
  practiceAnswer: [0],
  practiceExplanation: text,
};
const question = { question: text, options: ['a', 'b'], optionsAr: ['أ', 'ب'], answer: ['a'], explanation: text, XP: 2 };

describe('publish gate', () => {
  it('accepts complete lessons and questions', () => {
    expect(lessonProblems(lesson)).toEqual([]);
    expect(questionProblems(question)).toEqual([]);
  });

  it('lists what an incomplete lesson lacks', () => {
    expect(lessonProblems({ ...lesson, content: { en: '', ar: 'نص' }, practiceAnswer: [5] })).toEqual([
      'teaching text in English and Arabic',
      'practice problem 1 to have a correct choice',
    ]);
  });

  it('requires Arabic choices on exam questions', () => {
    expect(questionProblems({ ...question, optionsAr: undefined })).toHaveLength(1);
  });
});
