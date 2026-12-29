import { Controller, Delete, Get, Module, Param, Query } from '@nestjs/common';
import { ApiOperation } from '@nestjs/swagger';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AdminOnly } from 'src/auth/access';
import { Course } from 'src/course/entities/course.entity';
import { StatisticsService } from './statistics.service';

@AdminOnly()
@Controller('statistics')
export class StatisticsController {
  constructor(private readonly statistics: StatisticsService) {}

  @Get(':courseId')
  @ApiOperation({ summary: 'Find Where Students Struggle In A Course' })
  find(@Param('courseId') courseId: string, @Query('days') days?: string, @Query('minAttempts') minAttempts?: string, @Query('rows') rows?: string) {
    return this.statistics.forCourse(courseId, { days, minAttempts, rows });
  }

  @Delete(':courseId/modules/:chapterId/students/:userId/attempts')
  @ApiOperation({ summary: 'Reset The Attempts Of A Blocked Student' })
  reset(@Param('courseId') courseId: string, @Param('chapterId') chapterId: string, @Param('userId') userId: string) {
    return this.statistics.resetAttempts(courseId, chapterId, userId);
  }
}

@Module({
  controllers: [StatisticsController],
  providers: [StatisticsService],
  imports: [TypeOrmModule.forFeature([Course])],
})
export class StatisticsModule {}
