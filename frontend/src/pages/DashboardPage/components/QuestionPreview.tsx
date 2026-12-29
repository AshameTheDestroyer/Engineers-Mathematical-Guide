import { FC } from "react";
import { twJoin } from "tailwind-merge";
import { Bilingual } from "@/services/Admin";
import { FormulaText } from "@/components/MathExpression/FormulaText";

import locales from "@localization/admin.json";

export type PreviewedQuestion = {
    question: Bilingual;
    choices: Array<Bilingual>;
    answer: Array<number>;
    explanation: Bilingual;
    typed?: boolean;
    expected?: string;
    tolerance?: string;
};

/** How a practice or exam question reads in each language, with its key marked. */
export const QuestionPreview: FC<{ value: PreviewedQuestion }> = ({
    value,
}) => (
    <div className="grid min-w-0 gap-3 md:grid-cols-2">
        {(["en", "ar"] as const).map((language) => {
            const dir = language == "ar" ? "rtl" : "ltr";
            const T = (key: keyof typeof locales) => locales[key][language];
            return (
                <div
                    key={language}
                    lang={language}
                    dir={dir}
                    data-preview={language}
                    className="border-background-darker flex min-w-0 flex-col gap-2 overflow-x-auto rounded-xl border p-2 text-start"
                >
                    <p className="text-sm font-bold opacity-70">
                        {T("preview")} ({T(language == "en" ? "english" : "arabic")})
                    </p>
                    <FormulaText variant="p" dir={dir}>
                        {value.question[language] || "…"}
                    </FormulaText>
                    {value.typed ? (
                        <p className="border-vibrant-green-normal rounded-lg border-2 px-2 py-1">
                            ✓ {T("expected")}:{" "}
                            <bdi dir="ltr" className="font-bold">
                                {value.expected?.trim() || "…"}
                            </bdi>{" "}
                            ({T("tolerance")}:{" "}
                            <bdi dir="ltr">{value.tolerance?.trim() || "0"}</bdi>)
                        </p>
                    ) : (
                    <ol className="flex flex-col gap-1">
                        {value.choices.map((choice, i) => {
                            const correct = value.answer.includes(i);
                            return (
                                <li
                                    key={i}
                                    className={twJoin(
                                        "flex flex-wrap items-center gap-2 rounded-lg border-2 px-2 py-1",
                                        correct
                                            ? "border-vibrant-green-normal"
                                            : "border-transparent"
                                    )}
                                >
                                    <span>{i + 1}.</span>
                                    <FormulaText variant="span" dir={dir}>
                                        {choice[language] || "…"}
                                    </FormulaText>
                                    {correct && (
                                        <span className="text-sm font-bold">
                                            ✓ {T("correct-choice")}
                                        </span>
                                    )}
                                </li>
                            );
                        })}
                    </ol>
                    )}
                    <p className="text-sm font-bold opacity-70">
                        {T("explanation")}
                    </p>
                    <FormulaText variant="p" dir={dir}>
                        {value.explanation[language] || "…"}
                    </FormulaText>
                </div>
            );
        })}
    </div>
);
