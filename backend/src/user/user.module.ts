import { Global, Module } from '@nestjs/common';
import { UserController } from './user.controller';
import { UserService } from './user.service';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from './entities/user.entity';
import { ConfigModule } from '@nestjs/config';
import { UserEnrolledCourse } from 'src/user-enrolled-courses/entities/user-enrolled-course.entity';
import { UserBookmarkedCourse } from 'src/user-bookmarked-courses/entities/user-bookmarked-course.entity';
import { UserPassedCourse } from 'src/user-passed-courses/entities/user-passed-course.entity';

@Global()
@Module({
  controllers: [UserController],
  providers: [UserService],
  imports: [TypeOrmModule.forFeature([
      User,
      UserEnrolledCourse,
      UserBookmarkedCourse,
      UserPassedCourse,
    ]), ConfigModule],
  exports: [UserService],
})
export class UserModule {}
