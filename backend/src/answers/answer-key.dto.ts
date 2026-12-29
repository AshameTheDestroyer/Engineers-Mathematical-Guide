import { ArrayMaxSize, IsArray, IsIn, IsInt, IsOptional, IsString } from 'class-validator';
import { Kind, KINDS } from './answer-key';

/** The fields of a typed answer's key. The publish check decides whether they are complete. */
export class AnswerKeyDto {
  @IsOptional()
  @IsIn(KINDS)
  kind?: Kind;

  @IsOptional()
  @IsString()
  expected?: string;

  @IsOptional()
  @IsString()
  tolerance?: string;

  @IsOptional()
  @IsInt()
  rows?: number;

  @IsOptional()
  @IsInt()
  columns?: number;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(16)
  @IsString({ each: true })
  entries?: string[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @IsString({ each: true })
  rejected?: string[];
}
