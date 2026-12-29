import { ApiProperty } from "@nestjs/swagger";
import { LocalString } from "src/utils/local-string";
import { Kind } from "src/answers/answer-key";
import { Column, Entity, ObjectId, ObjectIdColumn } from "typeorm";

@Entity('questions')
export class Question {
  @ObjectIdColumn()
  id: ObjectId;

  @Column()
  @ApiProperty()
  question: LocalString

  @Column()
  @ApiProperty()
  options: string[]

  @Column()
  @ApiProperty({ required: false })
  optionsAr?: string[]

  @Column()
  @ApiProperty()
  answer: string[]

  @Column()
  @ApiProperty({ required: false })
  explanation?: LocalString

  @Column()
  @ApiProperty()
  XP: number
  
  @Column()
  @ApiProperty()
  chapterId: string

  @Column()
  @ApiProperty()
  courseId: string

  /** The key of a typed answer. Questions without a kind are multiple choice. */
  @Column()
  kind?: Kind

  @Column()
  expected?: string

  @Column()
  tolerance?: string

  @Column()
  rows?: number

  @Column()
  columns?: number

  @Column()
  entries?: string[]

  @Column()
  rejected?: string[]

  /** Keeps the authored order when the module shuffles choices. */
  @Column()
  keepOrder?: boolean

  /** The lesson of the same module that teaches this question. */
  @Column({ nullable: true })
  @ApiProperty({ required: false, nullable: true, type: String })
  lessonId?: string | null
}
