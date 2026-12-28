import { CheckLessonPractice } from "@/services/Backend";
import { FC, useState } from "react";
import { Button } from "@/components/Button/Button";
import { Flexbox } from "@/components/Flexbox/Flexbox";
import { Typography } from "@/components/Typography/Typography";
import { Checkbox } from "@/components/Checkbox/Checkbox";
import { RichText } from "@/components/RichText/RichText";
import { MathExpression } from "@/components/MathExpression/MathExpression";
import { useLocalization } from "@/components/LocalizationProvider/LocalizationProvider";

import locales from "@localization/modules_page.json";

export type LessonPracticeProps = {
    lessonID: string;
    question: string;
    options: Array<string>;
    multiple: boolean;
    onChecked: (correct: boolean) => void;
};

export const LessonPractice: FC<LessonPracticeProps> = ({
    lessonID,
    question,
    options,
    multiple,
    onChecked,
}) => {
    const { language, direction, GetLocale } = useLocalization();
    const [chosen, setChosen] = useState<Array<number>>([]);
    const [busy, setBusy] = useState(false);
    const [result, setResult] = useState<{
        correct: boolean;
        explanation: string;
        correctOptions: Array<number>;
    }>();

    const explanationText = (
        value: { en?: string; ar?: string } | string | undefined
    ) => {
        if (value == null) {
            return "";
        }
        if (typeof value == "string") {
            return value;
        }
        return (language == "ar" ? value.ar : value.en) || value.en || value.ar || "";
    };

    return (
        <Flexbox
            className="border-background-darker rounded-2xl border-2 p-4"
            gap="4"
            direction="column"
        >
            <Typography className="text-lg font-bold" variant="h2">
                {GetLocale(locales.lessons.practice.title, language)}
            </Typography>
            <RichText
                variant="p"
                extractor="$"
                dir={direction}
                ExtractedTextRenders={(text) => (
                    <MathExpression className="inline-block" inline variant="span" dir="ltr">
                        {text}
                    </MathExpression>
                )}
            >
                {question}
            </RichText>
            {options.map((option, i) => (
                <Checkbox
                    key={i}
                    isControlled
                    isRadio={!multiple}
                    name={`practice-${lessonID}-${i}`}
                    checked={chosen.includes(i)}
                    label={
                            <RichText
                                variant="label"
                                extractor="$"
                                dir={direction}
                                ExtractedTextRenders={(text) => (
                                    <MathExpression
                                        className="inline-block"
                                        inline
                                        variant="span"
                                        dir="ltr"
                                    >
                                        {text}
                                    </MathExpression>
                                )}
                            >
                            {option}
                        </RichText>
                    }
                    onChange={(e) =>
                        setChosen((current) =>
                            multiple
                                ? e.target.checked
                                    ? [...current, i]
                                    : current.filter((value) => value != i)
                                : [i]
                        )
                    }
                />
            ))}
            <Button
                variant="primary"
                disabled={busy || chosen.length == 0}
                onClick={async () => {
                    setBusy(true);
                    try {
                        const checked = await CheckLessonPractice(lessonID, chosen);
                        const explanation = explanationText(checked.explanation);
                        setResult({
                            correct: checked.correct,
                            explanation,
                            correctOptions: checked.correctOptions,
                        });
                        onChecked(checked.correct);
                    } finally {
                        setBusy(false);
                    }
                }}
            >
                {GetLocale(locales.lessons.practice.check, language)}
            </Button>
            {result != null && (
                <Flexbox direction="column" gap="2">
                    <Typography
                        className={
                            result.correct
                                ? "text-vibrant-green-normal font-bold"
                                : "text-vibrant-red-normal font-bold"
                        }
                        variant="p"
                    >
                        {GetLocale(
                            result.correct
                                ? locales.lessons.practice.correct
                                : locales.lessons.practice.incorrect,
                            language
                        )}
                    </Typography>
                    <RichText
                        variant="p"
                        extractor="$"
                        dir={direction}
                        ExtractedTextRenders={(text) => (
                            <MathExpression
                                className="inline-block"
                                inline
                                variant="span"
                                dir="ltr"
                            >
                                {text}
                            </MathExpression>
                        )}
                    >
                        {result.explanation}
                    </RichText>
                    {!result.correct && (
                        <Typography variant="p">
                            {GetLocale(locales.lessons.practice.answer, language)}{" "}
                            {result.correctOptions
                                .map((index) => options[index])
                                .join(", ")}
                        </Typography>
                    )}
                </Flexbox>
            )}
        </Flexbox>
    );
};
