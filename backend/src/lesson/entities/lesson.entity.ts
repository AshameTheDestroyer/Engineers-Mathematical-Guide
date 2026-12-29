import { ApiProperty } from "@nestjs/swagger";
import { LocalString } from "src/utils/local-string";
import { LessonType } from "src/utils/types";
import { Column, Entity, ObjectId, ObjectIdColumn } from "typeorm";

/** One multiple-choice practice problem of a lesson. */
export type PracticeProblem = {
  id: string;
  question?: LocalString;
  options?: string[];
  optionsAr?: string[];
  answer?: number[];
  explanation?: LocalString;
};

@Entity('lessons')
export class Lesson {
  @ObjectIdColumn()
  id: ObjectId;
  
  @Column()
  @ApiProperty()
  title: LocalString
  
  @Column()
  @ApiProperty()
  content: LocalString
  
  @Column()
  @ApiProperty()
  video: string
  
  @Column()
  @ApiProperty()
  sortNumber: number

  @Column()
  @ApiProperty()
  duration: number

  @ApiProperty({ 
    enum: LessonType, 
    example: LessonType.READING, 
  })
  @Column({
    type: 'enum',
    enum: LessonType,
    nullable: false
  })
  type: LessonType

  @Column()
  @ApiProperty()
  XP: number

  /** Practice problems in the order students see them. */
  @Column({ nullable: true })
  @ApiProperty({ required: false, type: [Object] })
  practice?: PracticeProblem[]

  // Single practice problem stored by earlier versions.
  @Column({ nullable: true })
    practiceQuestion?: LocalString

  @Column({ nullable: true })
    practiceOptions?: string[]

  @Column({ nullable: true })
    practiceOptionsAr?: string[]

  @Column({ nullable: true })
    practiceAnswer?: number[]

  @Column({ nullable: true })
    practiceExplanation?: LocalString
}
