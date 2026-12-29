import { ApiProperty, PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsOptional, ValidateNested } from 'class-validator';
import { LocalString } from 'src/utils/local-string';
import { CreateCourseDto } from './create-course.dto';

export class UpdateCourseDto extends PartialType(CreateCourseDto) {
  @IsOptional()
  @ValidateNested()
  @Type(() => LocalString)
  @ApiProperty({ required: false })
  showcaseNotice?: LocalString;
}
