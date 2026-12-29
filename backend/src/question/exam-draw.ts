/** What one student has been asked in one exam. */
export type ExamHistory = {
  latest: string[];
  shown: Record<string, number>;
};

type BankQuestion = { id: string; lessonId?: string | null };

export const noHistory = (): ExamHistory => ({ latest: [], shown: {} });

export function recordAttempt(history: ExamHistory, ids: string[]): ExamHistory {
  const shown = { ...history.shown };
  for (const id of ids) shown[id] = (shown[id] ?? 0) + 1;
  return { latest: [...ids], shown };
}

export const validLength = (length: unknown, bank: number) =>
  Number.isInteger(length) && (length as number) >= 1 && (length as number) <= bank;

/**
 * Picks the questions of one attempt. Without a length it is the whole bank.
 * Otherwise lessons take turns in their order, with unlinked questions last,
 * and each turn prefers an unseen question, then the least shown, then the earliest.
 */
export function drawQuestions<T extends BankQuestion>(
  bank: T[],
  lessons: string[],
  length: number | null | undefined,
  history: ExamHistory = noHistory(),
): T[] {
  if (length == null || !Number.isInteger(length) || length < 1) return bank;
  const groupOf = (question: T) => {
    const index = question.lessonId ? lessons.indexOf(question.lessonId) : -1;
    return index < 0 ? lessons.length : index;
  };
  const rank = (q: T) => [history.latest.includes(q.id) ? 1 : 0, history.shown[q.id] ?? 0];
  const groups = [...lessons, null]
    .map((_, group) =>
      bank
        .filter((q) => groupOf(q) === group)
        .sort((a, b) => {
          const [x, y] = [rank(a), rank(b)];
          return x[0] - y[0] || x[1] - y[1];
        }),
    )
    .filter((group) => group.length > 0);

  const picked = groups.map(() => [] as T[]);
  for (let count = 0, round = 0; count < Math.min(length, bank.length); round++) {
    groups.forEach((group, i) => {
      if (count < length && group[round]) {
        picked[i].push(group[round]);
        count++;
      }
    });
  }
  return picked.flatMap((group) => group.sort((a, b) => bank.indexOf(a) - bank.indexOf(b)));
}
