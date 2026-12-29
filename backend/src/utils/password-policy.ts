import { applyDecorators } from '@nestjs/common';
import { IsString, Length } from 'class-validator';

/** Keep in step with backend/scripts/seed.js and frontend/src/schemas/PasswordSchema.ts. */
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 72;

export const IsPassword = () =>
  applyDecorators(
    IsString(),
    Length(PASSWORD_MIN_LENGTH, PASSWORD_MAX_LENGTH, {
      message: `Password must be ${PASSWORD_MIN_LENGTH} to ${PASSWORD_MAX_LENGTH} characters long`,
    }),
  );
