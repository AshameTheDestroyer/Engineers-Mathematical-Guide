import { Injectable } from '@nestjs/common';
import { BaseService } from 'src/base/base.service';
import { Follower } from './entities/follower.entity';
import { MongoRepository } from 'typeorm';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryBuilderService } from 'src/query-builder/query-builder.service';
import { User } from 'src/user/entities/user.entity';
import { ObjectId } from 'mongodb';
import { PublicUser, toPublicUser } from 'src/user/user.service';
import { isObjectId } from 'src/utils/object-id';

@Injectable()
export class FollowersService extends BaseService<Follower> {
  constructor(
    @InjectRepository(Follower) private followerRepo: MongoRepository<Follower>,
    @InjectRepository(User) private userRepo: MongoRepository<User>,
    private readonly followerQueryBuilder: QueryBuilderService<Follower>
  ) {
    super(followerRepo,followerQueryBuilder)
  }

  private async usersFor(ids: string[]) {
    const objectIds = ids.filter(isObjectId).map((id) => new ObjectId(id));
    if (objectIds.length === 0) return new Map<string, PublicUser>();
    const users = await this.userRepo.find({ where: { _id: { $in: objectIds } } });
    return new Map(users.map((user) => [user.id.toHexString(), toPublicUser(user)]));
  }

  async findFollowee(id : string) : Promise<{id:ObjectId,followee:PublicUser}[]> {
    const links : Follower[] = await this.followerRepo.find({where:{followee:String(id)}});
    const users = await this.usersFor(links.map((link) => link.follower));
    return links
      .filter((link) => users.has(link.follower))
      .map((link) => ({ id: link.id, followee: users.get(link.follower)! }));
  }
  
  async findFollowers(id : string) : Promise<{id:ObjectId,follower:PublicUser}[]> {
    const links : Follower[] = await this.followerRepo.find({where:{follower:String(id)}});
    const users = await this.usersFor(links.map((link) => link.followee));
    return links
      .filter((link) => users.has(link.followee))
      .map((link) => ({ id: link.id, follower: users.get(link.followee)! }));
  }
}
