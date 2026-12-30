import { z } from "zod";

/** Keep in step with backend/src/utils/password-policy.ts. */
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 72;

export const PasswordSchema = z
    .string({ required_error: "required" })
    .min(PASSWORD_MIN_LENGTH, "minimum")
    .max(PASSWORD_MAX_LENGTH, "maximum");

export const IsValidPassword = (value: string) =>
    PasswordSchema.safeParse(value).success;
