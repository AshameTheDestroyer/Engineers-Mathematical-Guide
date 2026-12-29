import { Module, OnApplicationBootstrap, OnModuleInit } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { typeOrmConfig } from "./config/typeorm.config";
import { AuthModule } from './auth/auth.module';
import { UserModule } from './user/user.module';
import { ConfigModule } from "@nestjs/config";
import { MailerModule } from './mailer/mailer.module';
import { UserEnrolledCoursesModule } from './user-enrolled-courses/user-enrolled-courses.module';
import { UserPassedCoursesModule } from './user-passed-courses/user-passed-courses.module';
import { UserBookmarkedCoursesModule } from './user-bookmarked-courses/user-bookmarked-courses.module';
import { CourseModule } from './course/course.module';
import { LessonModule } from './lesson/lesson.module';
import { QuestionModule } from './question/question.module';
import { LastMonthActivitiesModule } from './last-month-activities/last-month-activities.module';
import { FollowersModule } from './followers/followers.module';
import { CourseRatingModule } from './course-rating/course-rating.module';
import { TagsModule } from './tags/tags.module';
import { BaseModule } from './base/base.module';
import { CoursesTagsModule } from './courses-tags/courses-tags.module';
import { ChapterModule } from './chapter/chapter.module';
import { MathEquationModule } from './math-equation/math-equation.module';
import { StatisticsModule } from './statistics/statistics.module';
import { ReleasesModule } from './releases/releases.module';
import { ModuleEditsModule } from './module-edits/module-edits.module';
import { PagesModule } from './pages/pages.module';
import { ImagesModule } from './images/images.module';
import { AssistantModule } from './assistant/assistant.module';
import { LearningTrackModule } from './learning-track/learning-track.module';

@Module({
  imports: [
    TypeOrmModule.forRoot(typeOrmConfig),
    ConfigModule.forRoot({ isGlobal:true }),
    AuthModule, 
    UserModule,
    MailerModule,
    UserEnrolledCoursesModule,
    UserPassedCoursesModule,
    UserBookmarkedCoursesModule,
    CourseModule,
    LessonModule,
    QuestionModule,
    LastMonthActivitiesModule,
    FollowersModule,
    CourseRatingModule,
    TagsModule,
    BaseModule,
    CoursesTagsModule,
    ChapterModule,
    MathEquationModule,
    LearningTrackModule,
    AssistantModule,
    ImagesModule,
    PagesModule,
    StatisticsModule,
    ModuleEditsModule,
    ReleasesModule,
  ],
})
export class AppModule implements OnModuleInit, OnApplicationBootstrap{
  onModuleInit() {
    console.log('app.module init');
  }
  onApplicationBootstrap() {
    console.log('app.module boot');
  }
}
