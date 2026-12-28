import { Module } from '@nestjs/common';
import { UserEnrolledCoursesService } from './user-enrolled-courses.service';
import { UserEnrolledCoursesController } from './user-enrolled-courses.controller';
import { CourseModule } from 'src/course/course.module';
import { UserEnrolledCourse } from './entities/user-enrolled-course.entity';
import { BaseModule } from 'src/base/base.module';
import { TypeOrmModule } from '@nestjs/typeorm';
import { QueryBuilderModule } from 'src/query-builder/query-builder.module';
import { LastMonthActivitiesModule } from 'src/last-month-activities/last-month-activities.module';
import { Chapter } from 'src/chapter/entities/chapter.entity';
import { Lesson } from 'src/lesson/entities/lesson.entity';
import { Question } from 'src/question/entities/question.entity';
import { UserPassedCourse } from 'src/user-passed-courses/entities/user-passed-course.entity';

@Module({
  controllers: [UserEnrolledCoursesController],
  providers: [UserEnrolledCoursesService],
  imports:[BaseModule.forFeature(UserEnrolledCourse),TypeOrmModule.forFeature([UserEnrolledCourse, Chapter, Lesson, Question, UserPassedCourse]), QueryBuilderModule.forFeature(UserEnrolledCourse),CourseModule,LastMonthActivitiesModule]
})
export class UserEnrolledCoursesModule {}
