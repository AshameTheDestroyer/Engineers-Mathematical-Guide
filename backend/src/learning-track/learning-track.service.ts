import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ObjectId } from 'mongodb';
import { BaseService } from 'src/base/base.service';
import { QueryBuilderService } from 'src/query-builder/query-builder.service';
import { UserService } from 'src/user/user.service';
import { isObjectId } from 'src/utils/object-id';
import { DeepPartial, MongoRepository } from 'typeorm';
import { deleteUpload } from 'src/config/multer.config';
import { checkImageName, collectionOf, defined } from 'src/utils/collections';
import { LearningTrack } from './entities/learning-track.entity';

@Injectable()
export class LearningTrackService extends BaseService<LearningTrack> {
  constructor(
    @InjectRepository(LearningTrack)
    private learningTrackRepo: MongoRepository<LearningTrack>,
    queryBuilder: QueryBuilderService<LearningTrack>,
    private readonly userService: UserService,
  ) {
    super(learningTrackRepo, queryBuilder);
  }

  async create(dto: DeepPartial<LearningTrack>): Promise<LearningTrack> {
    delete dto.showcase;
    delete dto.showcaseNotice;
    return await super.create({
      detailedDescription: { en: '', ar: '' },
      tags: [],
      courses: [],
      ...defined(dto),
      image: checkImageName(dto.image),
      averageRate: 0,
      ratingsCount: 0,
      specializedCount: 0,
    });
  }

  async update(id: string, dto: DeepPartial<LearningTrack>): Promise<LearningTrack> {
    // Only the seeder marks a specialization as showcase content.
    delete dto.showcase;
    delete dto.showcaseNotice;
    if (dto.image !== undefined) {
      dto.image = checkImageName(dto.image);
      const track = await this.findOne(id);
      if (track.image && track.image !== dto.image) deleteUpload(track.image);
    }
    return await super.update(id, dto);
  }

  async remove(id: string): Promise<boolean> {
    const track = await this.findOne(id);
    await collectionOf(this.learningTrackRepo, 'users').updateMany(
      { specialization: track.id.toHexString() },
      { $set: { specialization: null } },
    );
    deleteUpload(track.image);
    return await super.remove(id);
  }

  async findUsers(id: string) {
    const track = await this.findOne(id);
    return await this.userService.findBySpecialization(track.id.toHexString());
  }

  async specialize(id: string, userId: ObjectId) {
    const track = await this.findOne(id);
    const trackId = track.id.toHexString();
    const user = await this.userService.findOneById(userId);
    if (user.specialization === trackId) return user;

    const updated = await this.userService.setSpecialization(userId, trackId);
    await this.changeCount(user.specialization, -1);
    await this.changeCount(trackId, 1);
    return updated;
  }

  async despecialize(id: string, userId: ObjectId) {
    const track = await this.findOne(id);
    const trackId = track.id.toHexString();
    const user = await this.userService.findOneById(userId);
    if (user.specialization !== trackId) return user;

    const updated = await this.userService.setSpecialization(userId, null);
    await this.changeCount(trackId, -1);
    return updated;
  }

  private async changeCount(id: string | null | undefined, value: number) {
    if (!isObjectId(id)) return;
    await this.learningTrackRepo.updateOne(
      { _id: new ObjectId(id) },
      { $inc: { specializedCount: value } },
    );
  }
}
