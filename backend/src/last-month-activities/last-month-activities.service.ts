import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { MongoRepository } from 'typeorm';
import { ObjectId } from 'mongodb';
import { User } from 'src/user/entities/user.entity';
import { LastMonthActivity } from './entities/last-month-activity.entity';

export const DAY = 24 * 60 * 60 * 1000;

const dayOf = (date: Date) => Math.floor(new Date(date).getTime() / DAY);

export function nextStreak(streak: number, last: Date | undefined, now: Date) {
  if (last == null) return 1;
  const gap = dayOf(now) - dayOf(last);
  if (gap <= 0) return Math.max(1, streak);
  return gap === 1 ? streak + 1 : 1;
}

@Injectable()
export class LastMonthActivitiesService {
  constructor(
    @InjectRepository(LastMonthActivity)
    private activityRepo: MongoRepository<LastMonthActivity>,
    @InjectRepository(User) private userRepo: MongoRepository<User>,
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

  /** Adds earned XP to the user and keeps their day streak current. */
  async award(userId: string, chapterId: string, XP: number, now = new Date()) {
    const user = await this.userRepo.findOneBy({ _id: new ObjectId(userId) });
    if (!user) return 0;
    const last = await this.findLatest(userId);
    const streak = nextStreak(user.streak ?? 0, last?.date, now);
    const awarded = await this.userRepo.updateOne(
      { _id: user.id, awardedChapters: { $ne: chapterId } } as any,
      {
        $inc: { XP },
        $push: { awardedChapters: chapterId },
        $set: { streak },
      } as any,
    );
    const earned = awarded.modifiedCount > 0 ? XP : 0;
    if (awarded.modifiedCount === 0) {
      await this.userRepo.updateOne({ _id: user.id }, { $set: { streak } });
    }
    await this.record(userId, earned, now);
    return earned;
  }
}
