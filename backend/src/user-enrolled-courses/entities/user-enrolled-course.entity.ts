import { ApiProperty } from '@nestjs/swagger';
import { Column, Entity, ObjectId, ObjectIdColumn } from 'typeorm';

import { Entry, EntryKind } from 'src/answers/answer-key';
import { Draw } from 'src/answers/generated';
import { ExamAnswer } from 'src/question/exam-grading';
import { ExamQuestion } from 'src/question/exam-copy';
import { ExamHistory } from 'src/question/exam-draw';

/** The stored outcome of a typed answer. */
export type KeyResult = { kind: EntryKind; expected: Entry; correct: boolean };

export type ExamResult = {
  /** One slot per question, empty for multiple choice. Absent when no question is typed. */
  keys?: (KeyResult | null)[];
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
  /** Token of an attempt that began under retake rules. */
  counted?: string;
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
  
  /** Place of the current module among the live modules, or one past the last when all are done. */
  @Column()
  @ApiProperty()
  chapterNum: number
  
  @Column({ default: [] })
  @ApiProperty({ required: false })
  completedChapters?: string[];

  /** Empty once every module is complete. */
  @Column({ nullable: true })
  @ApiProperty({ required: false, nullable: true, type: String })
  currentChapter?: string | null;

  @Column()
  @ApiProperty()
  lessonNum: number

  @Column()
  @ApiProperty()
  canDoExam: boolean
  
  @Column()
  @ApiProperty()
  progress: number
  
  /** The latest study activity in this course. */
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

  /** Values drawn for generated practice, by `lessonId:problemId`. */
  @Column()
  practiceDraws?: Record<string, Draw>;

  /** Id of the latest submission counted for each practice problem. */
  @Column()
  countedSubmissions?: Record<string, string>;
}
