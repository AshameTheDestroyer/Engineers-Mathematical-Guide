import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { QueryBuilderModule } from 'src/query-builder/query-builder.module';
import { LearningTrack } from './entities/learning-track.entity';
import { LearningTrackController } from './learning-track.controller';
import { LearningTrackService } from './learning-track.service';

@Module({
  controllers: [LearningTrackController],
  providers: [LearningTrackService],
  imports: [
    TypeOrmModule.forFeature([LearningTrack]),
    QueryBuilderModule.forFeature(LearningTrack),
  ],
})
export class LearningTrackModule {}
