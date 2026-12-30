import { Module } from '@nestjs/common';
import { LessonService } from './lesson.service';
import { LessonController } from './lesson.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BaseModule } from 'src/base/base.module';
import { QueryBuilderModule } from 'src/query-builder/query-builder.module';
import { OptionalAuthorizedGuard } from 'src/auth/guards/optional-authorized.guard';
import { Lesson } from './entities/lesson.entity';
import { UserEnrolledCourse } from 'src/user-enrolled-courses/entities/user-enrolled-course.entity';

@Module({
  controllers: [LessonController],
  providers: [LessonService, OptionalAuthorizedGuard],
  imports:[BaseModule.forFeature(Lesson),TypeOrmModule.forFeature([Lesson, UserEnrolledCourse]), QueryBuilderModule.forFeature(Lesson)],
})
export class LessonModule {}
