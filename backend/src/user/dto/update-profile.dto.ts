import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsEnum,
  IsIn,
  Matches,
  IsNotEmpty,
  IsObject,
  IsString,
  MaxLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { LocalString } from 'src/utils/local-string';
import { UserGender } from 'src/utils/types';

const Optional = () => ValidateIf((_object, value) => value !== undefined);

export class UserSettingsDto {
  @Optional()
  @Matches(/^[a-z]{2}$/)
  @ApiPropertyOptional()
  language?: string;

  @Optional()
  @Matches(/^[a-z0-9-]{1,40}$/)
  @ApiPropertyOptional()
  themePalette?: string;

  @Optional()
  @IsIn(['dark', 'light', 'system'])
  @ApiPropertyOptional()
  themeMode?: string;

  @Optional()
  @IsIn(['ltr', 'rtl', 'auto'])
  @ApiPropertyOptional()
  directionMode?: string;
}

export class UpdateProfileDto {
  @Optional()
  @IsObject()
  @ValidateNested()
  @Type(() => UserSettingsDto)
  @ApiPropertyOptional({ type: UserSettingsDto })
  settings?: UserSettingsDto;

  @Optional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  @ApiPropertyOptional()
  username?: string;

  @Optional()
  @IsObject()
  @ValidateNested()
  @Type(() => LocalString)
  @ApiPropertyOptional({ type: LocalString })
  name?: LocalString;

  @Optional()
  @IsObject()
  @ValidateNested()
  @Type(() => LocalString)
  @ApiPropertyOptional({ type: LocalString })
  surname?: LocalString;

  @Optional()
  @IsObject()
  @ValidateNested()
  @Type(() => LocalString)
  @ApiPropertyOptional({ type: LocalString })
  bio?: LocalString;

  @Optional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(30)
  @ApiPropertyOptional()
  phoneNumber?: string;

  @Optional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  @ApiPropertyOptional()
  country?: string;

  @Optional()
  @IsString()
  @MaxLength(100)
  @ApiPropertyOptional()
  city?: string;

  @Optional()
  @IsEnum(UserGender)
  @ApiPropertyOptional({ enum: UserGender })
  type?: UserGender;
}
