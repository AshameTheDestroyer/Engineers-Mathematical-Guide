import { IsPassword } from 'src/utils/password-policy';
import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class ChangePasswordDTO {
  @IsString()
  @IsNotEmpty()
  @ApiProperty()
  currentPassword: string;

  @IsPassword()
  @ApiProperty()
  newPassword: string;
}
