import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LastMonthActivity } from './entities/last-month-activity.entity';
import { LastMonthActivitiesService } from './last-month-activities.service';
import { LastMonthActivitiesController } from './last-month-activities.controller';

@Module({
  imports: [TypeOrmModule.forFeature([LastMonthActivity])],
  controllers: [LastMonthActivitiesController],
  providers: [LastMonthActivitiesService],
  exports: [LastMonthActivitiesService],
})
export class LastMonthActivitiesModule {}
