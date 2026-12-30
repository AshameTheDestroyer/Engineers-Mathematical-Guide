import { IsPassword } from 'src/utils/password-policy';
import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty, IsString } from 'class-validator';

export class LoginDTO {
  @IsEmail()
  @IsNotEmpty()
  @ApiProperty()
  email: string;
  
  @IsPassword()
  @ApiProperty()
  password: string;
}
