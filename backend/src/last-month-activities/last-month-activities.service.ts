import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { MongoRepository } from 'typeorm';
import { LastMonthActivity } from './entities/last-month-activity.entity';

export const DAY = 24 * 60 * 60 * 1000;

@Injectable()
export class LastMonthActivitiesService {
  constructor(
    @InjectRepository(LastMonthActivity)
    private activityRepo: MongoRepository<LastMonthActivity>,
  ) {}

  async findForUser(userId: string): Promise<LastMonthActivity[]> {
    return await this.activityRepo.find({
      where: { userId, date: { $gte: new Date(Date.now() - 30 * DAY) } },
      order: { date: 'DESC' },
    });
  }

  async findLatest(userId: string): Promise<LastMonthActivity | undefined> {
    const [latest] = await this.activityRepo.find({
      where: { userId },
      order: { date: 'DESC' },
      take: 1,
    });
    return latest;
  }

  async record(userId: string, XP: number, date = new Date()) {
    return await this.activityRepo.save({ userId, XP, date });
  }
}
