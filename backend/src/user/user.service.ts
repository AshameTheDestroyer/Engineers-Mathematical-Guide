/* eslint-disable @typescript-eslint/no-unsafe-member-access */
import {
  ConflictException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { User } from './entities/user.entity';
import { MongoRepository } from 'typeorm';
import * as bcryptjs from 'bcryptjs';
import { CreateUserDTO } from './dto/createUser.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { LocalString } from 'src/utils/local-string';
import { ObjectId } from 'mongodb';
import { deleteUpload } from 'src/config/multer.config';
import { isObjectId, toObjectId } from 'src/utils/object-id';
import { UserRole } from 'src/utils/types';
import { UserEnrolledCourse } from 'src/user-enrolled-courses/entities/user-enrolled-course.entity';
import { UserBookmarkedCourse } from 'src/user-bookmarked-courses/entities/user-bookmarked-course.entity';
import { checkImageName, collectionOf, objectIds } from 'src/utils/collections';
import { AdminCreateUserDto, AdminUpdateUserDto } from './dto/admin-user.dto';
import { UserPassedCourse } from 'src/user-passed-courses/entities/user-passed-course.entity';

export type SafeUser = Omit<User, 'password' | 'salt' | 'validatePassword' | 'awardedChapters'>;
export type PublicUser = Omit<SafeUser, 'email' | 'phoneNumber' | 'settings'>;

export function toSafeUser(user: User): SafeUser {
  const { password, salt, awardedChapters, ...safe } = user;
  return { ...safe, role: user.role ?? UserRole.USER };
}

export function toPublicUser(user: User | SafeUser): PublicUser {
  const {
    password,
    salt,
    email,
    phoneNumber,
    settings,
    awardedChapters,
    ...publicUser
  } = user as User;
  return { ...publicUser, role: user.role ?? UserRole.USER };
}

@Injectable()
export class UserService {
  constructor(
    @InjectRepository(User) private userRepo: MongoRepository<User>,
    @InjectRepository(UserEnrolledCourse)
    private enrolledRepo: MongoRepository<UserEnrolledCourse>,
    @InjectRepository(UserBookmarkedCourse)
    private bookmarkedRepo: MongoRepository<UserBookmarkedCourse>,
    @InjectRepository(UserPassedCourse)
    private passedRepo: MongoRepository<UserPassedCourse>,
  ) {}

  /** Course ids only, so a user's progress stays private. */
  async findPublicCourses(idOrUsername: string) {
    const user = await this.findOneByIdOrUsername(idOrUsername);
    const where = { userId: user.id.toHexString() };
    const [enrolled, bookmarked, passed] = await Promise.all([
      this.enrolledRepo.find({ where }),
      this.bookmarkedRepo.find({ where }),
      this.passedRepo.find({ where }),
    ]);
    const ids = (items: { courseId: string }[]) => items.map((i) => i.courseId);
    return {
      enrolled: ids(enrolled),
      bookmarked: ids(bookmarked),
      passed: ids(passed),
    };
  }

  private async findEntity(userId: ObjectId | string): Promise<User> {
    const user = await this.userRepo.findOneBy({ _id: toObjectId(userId) });
    if (!user) throw new NotFoundException('There is No Id Like That');
    return user;
  }

  async findOneById(userId: ObjectId | string): Promise<SafeUser> {
    return toSafeUser(await this.findEntity(userId));
  }

  async findOneByIdOrUsername(idOrUsername: string): Promise<SafeUser> {
    const where = isObjectId(idOrUsername)
      ? { _id: new ObjectId(idOrUsername) }
      : { username: String(idOrUsername) };
    const user = await this.userRepo.findOneBy(where);
    if (!user) throw new NotFoundException('There is No User Like That');
    return toSafeUser(user);
  }

  async findAll(): Promise<SafeUser[]> {
    const users = await this.userRepo.find();
    return users.map(toSafeUser);
  }

  async findOneByEmail(
    email: string,
    password: string,
    verify: boolean,
  ): Promise<User> {
    const user = await this.userRepo.findOne({ where: { email } });
    if (!user) throw new UnauthorizedException('Invalid email or password');
    if (!verify) return user;
    if (await user.validatePassword(password)) return user;
    throw new UnauthorizedException('Invalid email or password');
  }

  async updateUserPassword(userId: ObjectId, newPassword: string) {
    const user = await this.findEntity(userId);

    // hash the new password with the existed salt
    const hashedPassword = await bcryptjs.hash(newPassword, user.salt);
    user.password = hashedPassword;
    await this.userRepo.save(user);
    return toSafeUser(user);
  }

  async checkPassword(userId: ObjectId, password: string): Promise<boolean> {
    const user = await this.findEntity(userId);
    return await user.validatePassword(password);
  }

  async createUser(createUserDTO: CreateUserDTO): Promise<User> {
    try {
      const salt = await bcryptjs.genSalt(10);
      if (await this.userRepo.findOneBy({ email: createUserDTO.email }))
        throw new ConflictException('The Email Used Before');
      if (await this.userRepo.findOneBy({ username: createUserDTO.username }))
        throw new ConflictException('The Username Used Before');
      const hashedPassword = await bcryptjs.hash(createUserDTO.password, salt);
      const user = await this.userRepo.save({
        username: createUserDTO.username,
        email: createUserDTO.email,
        password: hashedPassword,
        salt,
        phoneNumber: createUserDTO.phoneNumber ?? '',
        name: createUserDTO.name,
        surname: createUserDTO.surname ?? {},
        country: createUserDTO.country ?? '',
        bio: createUserDTO.bio ?? {},
        profileImage: createUserDTO.profileImage ?? '',
        coverImage: createUserDTO.coverImage ?? '',
        type: createUserDTO.type ?? null,
        role: UserRole.USER,
        XP: 0,
        streak: 0,
        followersCount: 0,
        followeeCount: 0,
        lastSeen: new Date(),
      });
      return user;
    } catch (error: any) {
      if (error instanceof ConflictException) throw error;
      Logger.warn(error);
      throw new InternalServerErrorException();
    }
  }

  async updateProfile(
    userId: ObjectId | string,
    dto: UpdateProfileDto,
  ): Promise<SafeUser> {
    const user = await this.findEntity(userId);
    if (dto.username !== undefined && dto.username !== user.username) {
      if (await this.userRepo.findOneBy({ username: dto.username }))
        throw new ConflictException('The Username Used Before');
    }

    const changes: Partial<User> = {};
    if (dto.username !== undefined) changes.username = dto.username;
    if (dto.phoneNumber !== undefined) changes.phoneNumber = dto.phoneNumber;
    if (dto.country !== undefined) changes.country = dto.country;
    if (dto.city !== undefined) changes.city = dto.city.trim();
    if (dto.type !== undefined) changes.type = dto.type;
    if (dto.settings !== undefined) {
      changes.settings = { ...user.settings };
      for (const [key, value] of Object.entries(dto.settings)) {
        if (value !== undefined) changes.settings[key] = value;
      }
    }
    for (const key of ['name', 'surname', 'bio'] as const) {
      const value = dto[key];
      if (value === undefined) continue;
      const merged: LocalString = { ...user[key] };
      if (value.en !== undefined) merged.en = value.en;
      if (value.ar !== undefined) merged.ar = value.ar;
      changes[key] = merged;
    }

    if (Object.keys(changes).length > 0) {
      await this.userRepo.updateOne({ _id: user.id }, { $set: changes });
    }
    return await this.findOneById(user.id);
  }

  async adminCreateUser({ city, role, ...dto }: AdminCreateUserDto): Promise<SafeUser> {
    const user = await this.createUser({
      ...dto,
      profileImage: checkImageName(dto.profileImage),
      coverImage: checkImageName(dto.coverImage),
    });
    await this.userRepo.updateOne(
      { _id: user.id },
      { $set: { city: city?.trim() ?? '', role: role ?? UserRole.USER } },
    );
    return await this.findOneById(user.id);
  }

  async adminUpdateUser(userId: string, dto: AdminUpdateUserDto): Promise<SafeUser> {
    const { email, password, role, profileImage, coverImage, ...profile } = dto;
    const user = await this.findEntity(userId);
    const changes: Partial<User> = {};
    if (email !== undefined && email !== user.email) {
      if (await this.userRepo.findOneBy({ email })) throw new ConflictException('The Email Used Before');
      changes.email = email;
    }
    if (role !== undefined) changes.role = role;
    if (profileImage !== undefined) changes.profileImage = checkImageName(profileImage);
    if (coverImage !== undefined) changes.coverImage = checkImageName(coverImage);
    await this.updateProfile(user.id, profile);
    if (Object.keys(changes).length > 0) {
      await this.userRepo.updateOne({ _id: user.id }, { $set: changes });
    }
    for (const key of ['profileImage', 'coverImage'] as const) {
      if (changes[key] !== undefined && changes[key] !== user[key]) deleteUpload(user[key]);
    }
    if (password !== undefined) await this.updateUserPassword(user.id, password);
    return await this.findOneById(user.id);
  }

  async setProfileImage(
    userId: ObjectId,
    field: 'profileImage' | 'coverImage',
    filename: string,
  ): Promise<SafeUser> {
    const user = await this.findEntity(userId);
    await this.userRepo.updateOne({ _id: user.id }, { $set: { [field]: filename } });
    const previous = user[field];
    if (previous && previous !== filename) {
      const shared = await this.userRepo.findOneBy({
        $or: [{ profileImage: previous }, { coverImage: previous }],
      } as any);
      if (!shared) deleteUpload(previous);
    }
    return await this.findOneById(user.id);
  }

  async findBySpecialization(specialization: string): Promise<PublicUser[]> {
    const users = await this.userRepo.find({ where: { specialization } });
    return users.map(toPublicUser);
  }

  async setSpecialization(
    userId: ObjectId | string,
    specialization: string | null,
  ): Promise<SafeUser> {
    const user = await this.findEntity(userId);
    await this.userRepo.updateOne(
      { _id: user.id },
      { $set: { specialization } },
    );
    return await this.findOneById(user.id);
  }

  async deleteUser(userId: ObjectId | string) {
    const user = await this.findEntity(userId);
    const id = user.id.toHexString();
    const collection = (name: string) => collectionOf(this.userRepo, name);
    const enrolled = await this.enrolledRepo.find({ where: { userId: id } });
    await collection('courses').updateMany(
      { _id: { $in: objectIds(enrolled.map((e) => e.courseId)) }, enrollmentCount: { $gt: 0 } },
      { $inc: { enrollmentCount: -1 } },
    );
    const ratings = await collection('course-ratings').find({ userId: id }).toArray();
    for (const rating of ratings) {
      const [courseId] = objectIds([rating.courseId]);
      const course = courseId && (await collection('courses').findOne({ _id: courseId }));
      if (!course) continue;
      const ratingsSum = Math.max(0, (course.ratingsSum ?? 0) - rating.rating);
      const ratingsCount = Math.max(0, (course.ratingsCount ?? 0) - 1);
      await collection('courses').updateOne(
        { _id: course._id },
        {
          $set: {
            ratingsSum,
            ratingsCount,
            ratingsTotalNumber: ratingsCount,
            averageRate: ratingsCount ? ratingsSum / ratingsCount : 0,
          },
        },
      );
    }
    for (const name of [
      'users-enrolled-courses',
      'exam-attempts',
      'users-bookmarked-courses',
      'users-passed-courses',
      'course-ratings',
      'last-month-activity',
    ]) {
      await collection(name).deleteMany({ userId: id });
    }
    const follows = await collection('followers').find({ $or: [{ follower: id }, { followee: id }] }).toArray();
    for (const follow of follows) {
      await this.updateFollowerCount(follow.follower, follow.followee, -1);
    }
    await collection('followers').deleteMany({ $or: [{ follower: id }, { followee: id }] });
    if (isObjectId(user.specialization)) {
      await collection('learning-tracks').updateOne(
        { _id: new ObjectId(user.specialization), specializedCount: { $gt: 0 } },
        { $inc: { specializedCount: -1 } },
      );
    }
    deleteUpload(user.profileImage);
    deleteUpload(user.coverImage);
    await this.userRepo.remove(user);
    return true;
  }

  async updateFollowerCount(follower: string, followee: string, val: number) {
    try {
      await this.userRepo.updateOne(
        { _id: new ObjectId(follower) },
        { $inc: { followeeCount: val } },
      );
      await this.userRepo.updateOne(
        { _id: new ObjectId(followee) },
        { $inc: { followersCount: val } },
      );
    } catch (error) {
      Logger.warn(error);
      throw new InternalServerErrorException();
    }
  }
}
