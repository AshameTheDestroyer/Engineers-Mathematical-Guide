import { LastMonthActivitiesService } from './last-month-activities.service';

describe('LastMonthActivitiesService', () => {
  it('records activity and reads the latest entry', async () => {
    const repo = {
      save: jest.fn(async (doc) => doc),
      find: jest.fn(async () => [{ XP: 10 }]),
    };
    const service = new LastMonthActivitiesService(repo as any);
    const date = new Date();
    await expect(service.record('u', 10, date)).resolves.toEqual({
      userId: 'u',
      XP: 10,
      date,
    });
    await expect(service.findLatest('u')).resolves.toEqual({ XP: 10 });
  });
});
