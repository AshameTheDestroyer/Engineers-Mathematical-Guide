import { IsPassword } from 'src/utils/password-policy';
import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { Transform } from 'class-transformer';
import { IsEmail, IsEnum, IsNotEmpty, IsOptional, IsString, ValidateNested } from 'class-validator';
import { LocalString } from 'src/utils/local-string';
import { UserGender } from "src/utils/types";

export class SignUpDTO {
  @IsString()
  @IsNotEmpty()
  @ApiProperty()
  username: string;

  @IsEmail()
  @IsNotEmpty()
  @ApiProperty()
  email: string;

  @IsPassword()
  @ApiProperty()
  password: string;

  @Transform(({ value }) => (value === '' || value == null ? undefined : value))
  @IsOptional()
  @IsString()
  @ApiProperty({ required: false })
  phoneNumber?: string;

  @ValidateNested()
  @Type(() => LocalString)
  @ApiProperty({example:{"ar":"مرحبا","en":"Hello"}})
  name: LocalString;

  @IsOptional()
  @ValidateNested()
  @Type(() => LocalString)
  @ApiProperty({example:{"ar":"مرحبا","en":"Hello"}})
  surname: LocalString;

  @Transform(({ value }) => (value === '' || value == null ? undefined : value))
  @IsOptional()
  @IsString()
  @ApiProperty({ required: false })
  country?: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => LocalString)
  @ApiProperty({example:{"ar":"مرحبا","en":"Hello"}})
  bio: LocalString;

  @IsOptional()
  @ApiProperty({
    type: 'string',
    format: 'binary',
    description: 'Profile image file (optional)',
    required: false
  })
  profileImage: any;

  @IsOptional()
  @ApiProperty({
    type: 'string',
    format: 'binary',
    description: 'Cover image file (optional)',
    required: false
  })
  coverImage: any;

    @ApiProperty({
        enum: UserGender,
        example: UserGender.MALE,
        required: false
    })
    @IsOptional()
    @IsEnum(UserGender, { message: 'Invalid UserGender male OR female' })
    type?: UserGender

}
