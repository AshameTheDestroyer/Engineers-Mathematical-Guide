import { ApiProperty } from "@nestjs/swagger";
import { LocalString } from "src/utils/local-string";
import { Column, Entity, ObjectId, ObjectIdColumn } from "typeorm";

@Entity('chapters')
export class Chapter {
  @ObjectIdColumn()
  id: ObjectId
  
  @Column()
  @ApiProperty()
  title: LocalString
  
  @Column()
  @ApiProperty()
  description: LocalString
  
  @Column()
  @ApiProperty()
  quizDuration: number
  
  /** How many questions each attempt draws. Empty asks them all. */
  @Column({ nullable: true })
  @ApiProperty({ required: false, nullable: true, type: Number })
  quizLength?: number | null

  @Column()
  @ApiProperty({ required: false })
  shuffleChoices?: boolean

  /** Most counted attempts one student may make. Empty allows any number. */
  @Column({ nullable: true })
  @ApiProperty({ required: false, nullable: true, type: Number })
  attemptLimit?: number | null

  /** Minutes to wait after a counted attempt that did not pass. */
  @Column({ nullable: true })
  @ApiProperty({ required: false, nullable: true, type: Number })
  retakeWait?: number | null

  @Column()
  @ApiProperty()
  quizXP: number
  
  @Column()
  @ApiProperty()
  sortNumber: number
  
  @Column()
  @ApiProperty({example:['67d7414c67c250f6268bd2d8','67d7414c67c250f6268bd2d2']})
  quizQuestions: string[]

  @Column()
  @ApiProperty({example:['67d7414c67c250f6268bd2d8','67d7414c67c250f6268bd2d2']})
  lessons: string[]
  
  /** Prepared in private on a published course until an admin releases it. */
  @Column()
  @ApiProperty({ required: false })
  draft?: boolean

  @Column()
  @ApiProperty({example:"67d7414c67c250f6268bd2d8"})
  courseId: string
}