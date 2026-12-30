import { z } from "zod";
import { PasswordSchema } from "./PasswordSchema";

export const LoginSchema = z.object({
    email: z.string({ required_error: "required" }).email("pattern"),
    password: PasswordSchema,
});

export type LoginDTO = z.infer<typeof LoginSchema>;
