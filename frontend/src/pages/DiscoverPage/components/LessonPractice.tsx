import { CheckLessonPractice } from "@/services/Backend";
import { FC, useState } from "react";
import { useStudyText } from "@/hooks/useStudyText";
import { Button } from "@/components/Button/Button";
import { Flexbox } from "@/components/Flexbox/Flexbox";
import { Typography } from "@/components/Typography/Typography";
import { Checkbox } from "@/components/Checkbox/Checkbox";
import { FormulaText } from "@/components/MathExpression/FormulaText";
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
    const { language, GetLocale } = useLocalization();
    const [chosen, setChosen] = useState<Array<number>>([]);
    const T = useStudyText();
    const [busy, setBusy] = useState(false);
    const [failed, setFailed] = useState(false);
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
            <FormulaText
                variant="p">
                {question}
            </FormulaText>
            {options.map((option, i) => (
                <Checkbox
                    key={i}
                    isControlled
                    isRadio={!multiple}
                    name={`practice-${lessonID}-${i}`}
                    checked={chosen.includes(i)}
                    label={
                            <FormulaText
                                variant="label"
                            >
                            {option}
                        </FormulaText>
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
                    setFailed(false);
                    try {
                        const checked = await CheckLessonPractice(lessonID, chosen);
                        const explanation = explanationText(checked.explanation);
                        setResult({
                            correct: checked.correct,
                            explanation,
                            correctOptions: checked.correctOptions,
                        });
                        onChecked(checked.correct);
                    } catch (error) {
                        console.error(error);
                        setFailed(true);
                    } finally {
                        setBusy(false);
                    }
                }}
            >
                {GetLocale(locales.lessons.practice.check, language)}
            </Button>
            {failed && (
                <p role="alert" className="text-vibrant-red-normal">
                    {T("practice-failed")}
                </p>
            )}
            {result != null && (
                <Flexbox direction="column" gap="2">
                    <Typography
                        className={
                            result.correct
                                ? "text-vibrant-green-normal font-bold"
                                : "text-vibrant-red-normal font-bold"
                        }
                        variant="p">
                        {GetLocale(
                            result.correct
                                ? locales.lessons.practice.correct
                                : locales.lessons.practice.incorrect,
                            language
                        )}
                    </Typography>
                    <FormulaText
                        variant="p">
                        {result.explanation}
                    </FormulaText>
                    {!result.correct && (
                        <FormulaText variant="p">
                            {`${GetLocale(locales.lessons.practice.answer, language)} ${result.correctOptions
                                .map((index) => options[index])
                                .join(language == "ar" ? "، " : ", ")}`}
                        </FormulaText>
                    )}
                </Flexbox>
            )}
        </Flexbox>
    );
};
