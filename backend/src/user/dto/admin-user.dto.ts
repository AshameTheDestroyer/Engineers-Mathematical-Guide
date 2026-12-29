import { IsPassword } from 'src/utils/password-policy';
import { ApiPropertyOptional, OmitType } from '@nestjs/swagger';
import { IsEmail, IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { UserRole } from 'src/utils/types';
import { CreateUserDTO } from './createUser.dto';
import { UpdateProfileDto } from './update-profile.dto';

export class AdminCreateUserDto extends OmitType(CreateUserDTO, ['salt'] as const) {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  @ApiPropertyOptional()
  city?: string;

  @IsOptional()
  @IsEnum(UserRole)
  @ApiPropertyOptional({ enum: UserRole })
  role?: UserRole;
}

export class AdminUpdateUserDto extends OmitType(UpdateProfileDto, ['settings'] as const) {
  @IsOptional()
  @IsEmail()
  @ApiPropertyOptional()
  email?: string;

  @IsOptional()
  @IsPassword()
  @ApiPropertyOptional()
  password?: string;

  @IsOptional()
  @IsEnum(UserRole)
  @ApiPropertyOptional({ enum: UserRole })
  role?: UserRole;

  @IsOptional()
  @IsString()
  @ApiPropertyOptional()
  profileImage?: string;

  @IsOptional()
  @IsString()
  @ApiPropertyOptional()
  coverImage?: string;
}
