import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { BaseService } from 'src/base/base.service';
import { QueryBuilderService } from 'src/query-builder/query-builder.service';
import { MongoRepository } from 'typeorm';
import { UserPassedCourse } from './entities/user-passed-course.entity';
import { User } from 'src/user/entities/user.entity';
import { ObjectId } from 'mongodb';
import { isObjectId } from 'src/utils/object-id';

@Injectable()
export class UserPassedCoursesService extends BaseService<UserPassedCourse> {
  constructor(
    @InjectRepository(UserPassedCourse) private userPassedCourseRepo: MongoRepository<UserPassedCourse>,
    private readonly userPassedCourseQueryBuilder: QueryBuilderService<UserPassedCourse>,
    @InjectRepository(User) private userRepo: MongoRepository<User>,
  ) {
    super(userPassedCourseRepo,userPassedCourseQueryBuilder)
  }

  async findForUser(userId: string): Promise<UserPassedCourse[]> {
    return await this.userPassedCourseRepo.find({ where: { userId: String(userId) } });
  }

  async findTopForCourse(courseId: string): Promise<{ username: string; grade: number }[]> {
    const passed = await this.userPassedCourseRepo.find({
      where: { courseId: String(courseId) },
      order: { grade: 'DESC' },
      take: 10,
    });
    const ids = passed.map((doc) => doc.userId).filter(isObjectId).map((id) => new ObjectId(id));
    if (ids.length === 0) return [];
    const users = await this.userRepo.find({ where: { _id: { $in: ids } } });
    const usernames = new Map(users.map((user) => [user.id.toHexString(), user.username]));
    return passed
      .filter((doc) => usernames.has(doc.userId))
      .map((doc) => ({ username: usernames.get(doc.userId)!, grade: doc.grade }));
  }
}
