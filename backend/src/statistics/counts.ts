import { Logger } from '@nestjs/common';
import { MongoRepository, ObjectLiteral } from 'typeorm';
import { collectionOf } from 'src/utils/collections';

/** Answers and misses per practice problem (`lessonId:problemId`) or exam question (`exam:id`). */
export const COUNTS = 'question-stats';
export const examKey = (questionId: string) => `exam:${questionId}`;

/** Callers make sure each answer is counted once. Failing to count never fails the answer. */
export async function countAnswer(repo: MongoRepository<ObjectLiteral>, courseId: string, key: string, missed: boolean) {
  const counts = collectionOf(repo, COUNTS) as any;
  try {
    const bump = async () => (await counts.updateOne({ _id: key }, { $inc: { attempts: 1, misses: missed ? 1 : 0 } })).matchedCount > 0;
    if (await bump()) return;
    try {
      await counts.insertOne({ _id: key, courseId, attempts: 1, misses: missed ? 1 : 0 });
    } catch (error) {
      if (error?.code !== 11000) throw error;
      await bump();
    }
  } catch (error) {
    Logger.warn(`Could not count an answer to ${key}: ${(error as Error).message}`);
  }
}
