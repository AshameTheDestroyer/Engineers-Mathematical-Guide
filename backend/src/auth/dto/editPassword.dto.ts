import { IsPassword } from 'src/utils/password-policy';
import { ApiProperty } from '@nestjs/swagger';
import { IsString } from 'class-validator';

export class EditPasswordDTO {
  @IsPassword()
  @ApiProperty()
  newPassword: string;
}
