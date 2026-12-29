import { MongoRepository, ObjectLiteral } from 'typeorm';
import { collectionOf } from 'src/utils/collections';
import { Chapter } from 'src/chapter/entities/chapter.entity';
import { randomBytes } from 'crypto';
import { ExamAttempt } from './entities/user-enrolled-course.entity';

/**
 * Counted exam attempts, kept apart from enrollments so that leaving a course keeps them.
 * An attempt is counted when it starts, so it counts however it ends.
 */
export const ATTEMPTS = 'exam-attempts';
export const MAX_ATTEMPTS = 1000;
export const MAX_WAIT = 525_600;

type Repo = MongoRepository<ObjectLiteral>;
type Rules = Pick<Chapter, 'attemptLimit' | 'retakeWait'>;
type Owner = { userId: string; chapterId: string };

export type Counted = Owner & {
  courseId: string;
  used: number;
  /** Token and end of the attempt still under way. */
  open?: string | null;
  openUntil?: Date | null;
  /** When the last attempt that did not pass ended. */
  failedAt?: Date | null;
};

export type Standing = {
  limit: number | null;
  left: number | null;
  waitMinutes: number | null;
  blocked: 'limit' | 'wait' | null;
  retryAt: Date | null;
};

const valid = (value: unknown, max: number) => Number.isInteger(value) && (value as number) >= 1 && (value as number) <= max;
export const validLimit = (value: unknown) => valid(value, MAX_ATTEMPTS);
export const validWait = (value: unknown) => valid(value, MAX_WAIT);
export const hasRetakeRules = (rules: Rules) => validLimit(rules.attemptLimit) || validWait(rules.retakeWait);

const earlier = (a: Date, b: Date) => (a.getTime() < b.getTime() ? a : b);

export function standingUnder(rules: Rules, counted: Partial<Counted> | null, now = new Date()): Standing {
  const limit = validLimit(rules.attemptLimit) ? rules.attemptLimit! : null;
  const waitMinutes = validWait(rules.retakeWait) ? rules.retakeWait! : null;
  const left = limit === null ? null : Math.max(0, limit - (counted?.used ?? 0));
  // An attempt that was never closed ended, at the latest, when its time ran out.
  const ended = counted?.open && counted.openUntil ? earlier(new Date(counted.openUntil), now) : counted?.failedAt;
  const retry = waitMinutes !== null && ended ? new Date(new Date(ended).getTime() + waitMinutes * 60_000) : null;
  const waiting = retry !== null && retry.getTime() > now.getTime();
  return {
    limit, left, waitMinutes,
    blocked: left === 0 ? 'limit' : waiting ? 'wait' : null,
    retryAt: left !== 0 && waiting ? retry : null,
  };
}

export const attemptToken = () => randomBytes(8).toString('hex');

export const findCounted = async (repo: Repo, owner: Owner) =>
  (await collectionOf(repo, ATTEMPTS).findOne(owner)) as unknown as (Counted & { _id: any }) | null;

/** Counts a starting attempt. False when another start got there first. */
export async function countStart(repo: Repo, owner: Owner & { courseId: string }, exam: ExamAttempt, before: Counted | null): Promise<boolean> {
  const attempts = collectionOf(repo, ATTEMPTS);
  const next = { ...owner, used: (before?.used ?? 0) + 1, open: exam.counted, openUntil: exam.finishesAt, failedAt: null };
  if (before) {
    const filter = { userId: owner.userId, chapterId: owner.chapterId, used: before.used };
    return (await attempts.updateOne(filter, { $set: next })).modifiedCount > 0;
  }
  try {
    // One document per student and exam.
    await attempts.insertOne({ _id: `${owner.userId}:${owner.chapterId}`, ...next } as any);
    return true;
  } catch (error) {
    if (error?.code === 11000) return false;
    throw error;
  }
}

/** Takes back the count of an attempt that could not start. */
export async function uncountStart(repo: Repo, userId: string, exam: ExamAttempt, before: Counted | null) {
  const filter = { userId, chapterId: exam.chapterId, open: exam.counted! };
  const attempts = collectionOf(repo, ATTEMPTS);
  if (!before) await attempts.deleteOne(filter);
  else await attempts.updateOne(filter, { $set: { used: before.used, open: before.open ?? null, openUntil: before.openUntil ?? null, failedAt: before.failedAt ?? null } });
}

/** Closes a counted attempt once. */
export async function countEnd(repo: Repo, userId: string, exam: ExamAttempt | null | undefined, passed = false, justGraded = false) {
  if (!exam?.counted || (exam.result && !justGraded)) return;
  const now = new Date();
  await collectionOf(repo, ATTEMPTS).updateOne(
    { userId, chapterId: exam.chapterId, open: exam.counted },
    { $set: { open: null, openUntil: null, failedAt: passed ? null : earlier(now, new Date(exam.finishesAt)) } },
  );
}

export async function forgetAttempts(repo: Repo, owner: Owner) {
  await collectionOf(repo, ATTEMPTS).deleteOne(owner);
}
