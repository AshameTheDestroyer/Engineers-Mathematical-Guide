import { ApiProperty } from '@nestjs/swagger';
import { ObjectId } from 'mongodb';
import { LocalString } from 'src/utils/local-string';
import { Column, Entity, ObjectIdColumn } from 'typeorm';

@Entity('learning-tracks')
export class LearningTrack {
  @ObjectIdColumn()
  id: ObjectId;

  @Column()
  @ApiProperty()
  title: LocalString;

  @Column()
  @ApiProperty()
  description: LocalString;

  @Column()
  @ApiProperty()
  detailedDescription: LocalString;

  /** Set only by the seeder, for demonstration content. */
  @Column()
  @ApiProperty({ required: false })
  showcase?: boolean;

  @Column()
  @ApiProperty({ required: false })
  showcaseNotice?: LocalString;

  @Column()
  @ApiProperty()
  image: string;

  @Column({ default: 0 })
  @ApiProperty()
  averageRate: number;

  @Column({ default: 0 })
  @ApiProperty()
  ratingsCount: number;

  @Column({ default: 0 })
  @ApiProperty()
  specializedCount: number;

  @Column({ default: [] })
  @ApiProperty()
  tags: LocalString[];

  @Column({ default: [] })
  @ApiProperty()
  courses: string[];
}
