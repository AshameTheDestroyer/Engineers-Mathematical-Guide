import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsArray, IsNotEmpty, IsString, ValidateNested } from 'class-validator';
import { LocalString } from 'src/utils/local-string';

export class CreateMathEquationDto {
  @IsString()
  @IsNotEmpty()
  @ApiProperty()
  title: string;

  @IsString()
  @IsNotEmpty()
  @ApiProperty()
  equation: string;

  @ValidateNested()
  @Type(() => LocalString)
  @ApiProperty()
  description: LocalString;

  @ValidateNested()
  @Type(() => LocalString)
  @ApiProperty()
  discoverer: LocalString;

  @IsArray()
  @IsString({ each: true })
  @ApiProperty({ type: [String] })
  relatedCourses: string[];

  @IsString()
  @IsNotEmpty()
  @ApiProperty()
  level: string;
}
