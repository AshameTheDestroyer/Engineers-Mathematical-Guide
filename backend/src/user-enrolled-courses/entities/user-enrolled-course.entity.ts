import { ApiProperty } from '@nestjs/swagger';
import { Column, Entity, ObjectId, ObjectIdColumn } from 'typeorm';

import { ExamAnswer } from 'src/question/exam-grading';
import { ExamQuestion } from 'src/question/exam-copy';
import { ExamHistory } from 'src/question/exam-draw';

export type ExamResult = {
  grade: number;
  XP: number;
  passed: boolean;
  solutions: number[][];
  explanations: Array<{ en?: string; ar?: string } | string>;
};

export type ExamAttempt = {
  chapterId: string;
  lessonNum: number;
  startedAt?: Date;
  finishesAt: Date;
  finalizedAt?: Date | null;
  answers: ExamAnswer[];
  /** The questions as drawn. Attempts from earlier versions have none. */
  questions?: ExamQuestion[];
  tab: number;
  result?: ExamResult | null;
};

@Entity('users-enrolled-courses')
export class UserEnrolledCourse {
  @ObjectIdColumn()
  id: ObjectId;

  @Column()
  @ApiProperty()
  userId: string
  
  @Column()
  @ApiProperty()
  courseId: string
  
  @Column()
  @ApiProperty()
  chapterNum: number
  
  @Column()
  @ApiProperty()
  lessonNum: number

  @Column()
  @ApiProperty()
  canDoExam: boolean
  
  @Column()
  @ApiProperty()
  progress: number
  
  @Column()
  @ApiProperty()
  lastStudied: Date

  @Column()
  @ApiProperty({ required: false })
  grades?: Record<string, number>;

  @Column({ nullable: true })
  exam?: ExamAttempt | null;

  /** Latest graded attempt for each chapter. */
  @Column({ default: {} })
  examReviews?: Record<string, ExamAttempt>;

  /** Which questions of each exam the student has been asked. */
  @Column({ default: {} })
  examHistory?: Record<string, ExamHistory>;

  /** Solved practice as `lessonId:problemId`. A bare lesson id is that lesson's original problem. */
  @Column({ default: [] })
  practicedLessons?: string[];
}
