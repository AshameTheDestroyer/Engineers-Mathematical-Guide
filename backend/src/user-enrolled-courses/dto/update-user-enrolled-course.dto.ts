import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsInt, IsNumber, IsOptional, Max, Min } from 'class-validator';

export class UpdateUserEnrolledCourseDto {
  @IsOptional()
  @IsInt()
  @Min(1)
  @ApiPropertyOptional()
  chapterNum?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @ApiPropertyOptional()
  lessonNum?: number;

  @IsOptional()
  @IsBoolean()
  @ApiPropertyOptional()
  canDoExam?: boolean;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  @ApiPropertyOptional()
  progress?: number;
}
