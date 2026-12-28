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
