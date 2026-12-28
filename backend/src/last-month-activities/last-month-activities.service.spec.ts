import { LastMonthActivitiesService, nextStreak } from './last-month-activities.service';

describe('LastMonthActivitiesService', () => {
  it('records activity and reads the latest entry', async () => {
    const repo = {
      save: jest.fn(async (doc) => doc),
      find: jest.fn(async () => [{ XP: 10 }]),
    };
    const service = new LastMonthActivitiesService(repo as any, {} as any);
    const date = new Date();
    await expect(service.record('u', 10, date)).resolves.toEqual({
      userId: 'u',
      XP: 10,
      date,
    });
    await expect(service.findLatest('u')).resolves.toEqual({ XP: 10 });
  });

  it('awards a chapter only once', async () => {
    const awarded: string[] = [];
    const user = { id: 'a'.repeat(24), streak: 0 };
    const users = {
      findOneBy: async () => user,
      updateOne: async (filter: any, update: any) => {
        if (!filter.awardedChapters) return { modifiedCount: 1 };
        const chapter = filter.awardedChapters.$ne;
        if (awarded.includes(chapter)) return { modifiedCount: 0 };
        awarded.push(update.$push.awardedChapters);
        return { modifiedCount: 1 };
      },
    };
    const repo = { save: async (doc) => doc, find: async () => [] };
    const service = new LastMonthActivitiesService(repo as any, users as any);
    await expect(service.award(user.id, 'c', 10)).resolves.toBe(10);
    await expect(service.award(user.id, 'c', 10)).resolves.toBe(0);
  });
});

describe('nextStreak', () => {
  const now = new Date('2026-03-10T12:00:00Z');

  it('starts at one without earlier activity', () => {
    expect(nextStreak(0, undefined, now)).toBe(1);
  });

  it('keeps the streak within the same day', () => {
    expect(nextStreak(4, new Date('2026-03-10T01:00:00Z'), now)).toBe(4);
  });

  it('extends the streak on the following day', () => {
    expect(nextStreak(4, new Date('2026-03-09T23:00:00Z'), now)).toBe(5);
  });

  it('restarts after a missed day', () => {
    expect(nextStreak(4, new Date('2026-03-08T12:00:00Z'), now)).toBe(1);
  });
});
