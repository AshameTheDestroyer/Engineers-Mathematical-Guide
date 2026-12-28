import { ApiProperty, PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsArray, IsNotEmpty, IsOptional, IsString, ValidateNested } from 'class-validator';
import { LocalString } from 'src/utils/local-string';

export class CreateLearningTrackDto {
  @IsNotEmpty()
  @ValidateNested()
  @Type(() => LocalString)
  @ApiProperty()
  title: LocalString;

  @IsNotEmpty()
  @ValidateNested()
  @Type(() => LocalString)
  @ApiProperty()
  description: LocalString;

  @IsOptional()
  @ValidateNested()
  @Type(() => LocalString)
  @ApiProperty({ required: false })
  detailedDescription?: LocalString;

  @IsOptional()
  @IsString()
  @ApiProperty({ required: false })
  image?: string;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => LocalString)
  @ApiProperty({ required: false, type: [LocalString] })
  tags?: LocalString[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  @ApiProperty({ required: false, type: [String] })
  courses?: string[];
}

export class UpdateLearningTrackDto extends PartialType(CreateLearningTrackDto) {}
