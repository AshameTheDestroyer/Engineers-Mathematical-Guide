import { ApiProperty } from "@nestjs/swagger";
import { LocalString } from "src/utils/local-string";
import { LessonType } from "src/utils/types";
import { Parameter } from "src/answers/generated";
import { AnswerKey } from "src/answers/answer-key";
import { Column, Entity, ObjectId, ObjectIdColumn } from "typeorm";

/** One practice problem of a lesson: multiple choice unless `kind` names a typed answer. */
export type PracticeProblem = AnswerKey & {
  id: string;
  /** Set on a number problem whose expected value is a formula over drawn values. */
  parameters?: Parameter[];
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
