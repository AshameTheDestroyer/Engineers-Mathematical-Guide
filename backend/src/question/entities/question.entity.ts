import { ApiProperty } from "@nestjs/swagger";
import { LocalString } from "src/utils/local-string";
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
}
