import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsArray, ValidateNested } from 'class-validator';
import { LocalString } from 'src/utils/local-string';

export class SetCourseTagsDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => LocalString)
  @ApiProperty({ type: [LocalString] })
  tags: LocalString[];
}
