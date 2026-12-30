import { MongoRepository, ObjectLiteral } from 'typeorm';
import { collectionOf, objectIds } from 'src/utils/collections';
import { copyQuestion } from './exam-copy';
import { Question } from './entities/question.entity';

/**
 * Attempts stored without a copy read their questions from the bank. Before the bank's
 * order changes, they get a copy of the questions in the order they were asked.
 */
export async function keepEarlierOrder(repo: MongoRepository<ObjectLiteral>, chapterId: string, bank: string[] | undefined = [], next: string[], always = false) {
  if (!always && bank.every((id, i) => next[i] === id)) return;
  const enrollments = collectionOf(repo, 'users-enrolled-courses');
  const review = `examReviews.${chapterId}`;
  const [running, reviewed] = await Promise.all([
    enrollments.find({ 'exam.chapterId': chapterId, 'exam.questions': { $exists: false } }).toArray(),
    enrollments.find({ [review]: { $exists: true }, [`${review}.questions`]: { $exists: false } }).toArray(),
  ]);
  if (running.length + reviewed.length === 0) return;
  const docs = await collectionOf(repo, 'questions').find({ _id: { $in: objectIds(bank) } }).toArray();
  const copies = bank.flatMap((id) => {
    const doc = docs.find((candidate) => candidate._id.toHexString() === id);
    return doc ? [copyQuestion({ ...doc, id: doc._id } as unknown as Question)] : [];
  });
  const keep = async (_id: any, path: string, answers: unknown[] = []) => {
    const questions = copies.slice(0, answers.length);
    if (questions.length === 0) return;
    await enrollments.updateOne(
      { _id, [`${path}.chapterId`]: chapterId, [`${path}.questions`]: { $exists: false } },
      { $set: { [`${path}.questions`]: questions } },
    );
  };
  for (const { _id, exam } of running) await keep(_id, 'exam', exam.answers);
  for (const { _id, examReviews } of reviewed) {
    await keep(_id, review, examReviews[chapterId].answers);
  }
}
