import { ApiProperty } from "@nestjs/swagger";
import { LocalString } from "src/utils/local-string";
import { LessonType } from "src/utils/types";
import { Column, Entity, ObjectId, ObjectIdColumn } from "typeorm";

/** One practice problem of a lesson: multiple choice, or a typed number when `kind` is "typed". */
export type PracticeProblem = {
  id: string;
  kind?: 'choice' | 'typed';
  /** Expected value and absolute tolerance of a typed problem, as the admin wrote them. */
  expected?: string;
  tolerance?: string;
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
