import { z } from "zod";
import { EntryShapeSchema } from "./EntrySchema";

export enum QuestionTypeEnum {
    choose = "choose",
    select = "select",
}

export type QuestionType = ExtractEnumValue<QuestionTypeEnum>;

export const QuestionSchema = z.intersection(
    z.object({
        title: z.string({ required_error: "required" }),
        /** Set for a typed answer, which has no options. */
        shape: EntryShapeSchema.optional(),
        options: z
            .array(z.string({ required_error: "required" }))
            .max(4, "maximum"),
        points: z
            .number({ required_error: "required" })
            .int("integer")
            .nonnegative("nonnegative"),
    }).refine(({ shape, options }) => shape != null || options.length >= 2, { message: "minimum", path: ["options"] }),
    z.union([
        z.object({
            type: z.nativeEnum(Object.pick(QuestionTypeEnum, "choose"), {
                errorMap: () => ({ message: "required" }),
            }),
            answer: z
                .number()
                .int("integer")
                .min(0, "minimum")
                .max(3, "maximum")
                .optional(),
        }),
        z.object({
            type: z.nativeEnum(Object.pick(QuestionTypeEnum, "select"), {
                errorMap: () => ({ message: "required" }),
            }),
            answers: z
                .array(
                    z
                        .number({ required_error: "required" })
                        .int("integer")
                        .min(0, "minimum")
                        .max(3, "maximum")
                )
                .max(4, "maximum"),
        }),
    ])
);

export type QuestionDTO = z.infer<typeof QuestionSchema>;
