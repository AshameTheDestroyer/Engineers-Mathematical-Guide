import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsInt,
  IsMongoId,
  IsOptional,
  Min,
} from 'class-validator';

export class CompleteLessonDto {
  @IsMongoId()
  @ApiProperty()
  chapterId: string;

  @IsInt()
  @Min(1)
  @ApiProperty()
  lessonNum: number;
}

export class StartExamDto {
  @IsMongoId()
  @ApiProperty()
  courseId: string;

  @IsMongoId()
  @ApiProperty()
  chapterId: string;
}

export class UpdateExamDto {
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(500)
  @ApiPropertyOptional()
  answers?: unknown[];

  @IsOptional()
  @IsInt()
  @Min(0)
  @ApiPropertyOptional()
  tab?: number;

  @IsOptional()
  @IsBoolean()
  @ApiPropertyOptional()
  finalized?: boolean;
}
