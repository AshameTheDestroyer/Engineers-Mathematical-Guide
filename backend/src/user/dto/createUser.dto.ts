import { IsPassword } from 'src/utils/password-policy';
import { ApiProperty } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsEmail, IsEnum, IsNotEmpty, IsOptional, IsString, ValidateNested } from 'class-validator';
import { LocalString } from 'src/utils/local-string';
import { UserGender } from 'src/utils/types';

export class CreateUserDTO {
  @IsString()
  @IsNotEmpty()
  username: string;

  @IsNotEmpty()
  @IsEmail()
  email: string;

  @IsPassword()
  password: string;

  @Transform(({ value }) => (value === '' || value == null ? undefined : value))
  @IsString()
  @IsOptional()
  phoneNumber?: string;

  @ValidateNested()
  @Type(() => LocalString)
  @ApiProperty({example:{"ar":"مرحبا","en":"Hello"}})
  name: LocalString;

  @ValidateNested()
  @Type(() => LocalString)
  @ApiProperty({example:{"ar":"مرحبا","en":"Hello"}})
  surname: LocalString;

  @IsString()
  @IsNotEmpty()
  country: string;

  @IsString()
  @IsOptional()
  profileImage: string;
  
  @IsString()
  @IsOptional()
  coverImage: string;

  @ValidateNested()
  @Type(() => LocalString)
  @ApiProperty({example:{"ar":"مرحبا","en":"Hello"}})
  bio: LocalString;

  @ApiProperty({ 
      enum: UserGender, 
      example: UserGender.MALE
  })
  @IsEnum(UserGender, { message: 'Invalid UserGender male OR female' })
  @IsNotEmpty({ message: 'UserGender is required' })
  type: UserGender

  @IsOptional()
  salt?: string;
}
