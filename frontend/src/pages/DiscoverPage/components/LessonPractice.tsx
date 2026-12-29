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

export type PracticeProblem = {
    id: string;
    question: string;
    options: Array<string>;
    multiple: boolean;
};

type Result = Awaited<ReturnType<typeof CheckLessonPractice>>;

const PracticeItem: FC<{
    lessonID: string;
    number: number;
    problem: PracticeProblem;
    solved: boolean;
    onSolved: (solved: Array<string>) => void;
}> = ({ lessonID, number, problem, solved, onSolved }) => {
    const { id, question, options, multiple } = problem;
    const { language, GetLocale } = useLocalization();
    const [chosen, setChosen] = useState<Array<number>>([]);
    const T = useStudyText();
    const [busy, setBusy] = useState(false);
    const [failed, setFailed] = useState(false);
    const [result, setResult] = useState<Result>();

    const value = result?.explanation;
    const explanation =
        value == null || typeof value == "string"
            ? (value ?? "")
            : (language == "ar" ? value.ar : value.en) ?? "";

    return (
        <section
            aria-label={T("practice-problem", String(number))}
            className="border-background-darker flex min-w-0 flex-col gap-4 rounded-2xl border-2 p-4"
        >
            <div className="flex flex-wrap items-center justify-between gap-2">
                <Typography className="font-bold" variant="h3">
                    {T("practice-problem", String(number))}
                </Typography>
                {solved && (
                    <span className="border-vibrant-green-normal text-vibrant-green-normal rounded-full border-2 px-3 text-sm font-bold">
                        ✓ {T("practice-solved")}
                    </span>
                )}
            </div>
            <FormulaText variant="p">{question}</FormulaText>
            {options.map((option, i) => (
                <Checkbox
                    key={i}
                    isControlled
                    isRadio={!multiple}
                    name={`practice-${lessonID}-${id}-${i}`}
                    checked={chosen.includes(i)}
                    label={<FormulaText variant="span">{option}</FormulaText>}
                    onChange={(e) =>
                        setChosen((current) =>
                            multiple
                                ? e.target.checked
                                    ? [...current, i]
                                    : current.filter((other) => other != i)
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
                        const checked = await CheckLessonPractice(
                            lessonID,
                            id,
                            chosen
                        );
                        setResult(checked);
                        onSolved(checked.solved);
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
                        variant="p"
                    >
                        {GetLocale(
                            result.correct
                                ? locales.lessons.practice.correct
                                : locales.lessons.practice.incorrect,
                            language
                        )}
                    </Typography>
                    <FormulaText variant="p">{explanation}</FormulaText>
                    {!result.correct && (
                        <FormulaText variant="p">
                            {`${GetLocale(locales.lessons.practice.answer, language)} ${result.correctOptions
                                .map((index) => options[index])
                                .join(language == "ar" ? "، " : ", ")}`}
                        </FormulaText>
                    )}
                </Flexbox>
            )}
        </section>
    );
};

export const LessonPractice: FC<{
    lessonID: string;
    problems: Array<PracticeProblem>;
    solved: Array<string>;
    onSolved: (solved: Array<string>) => void;
}> = ({ lessonID, problems, solved, onSolved }) => {
    const { language, GetLocale } = useLocalization();
    const T = useStudyText();
    const done = problems.filter((p) => solved.includes(p.id)).length;

    return (
        <Flexbox
            id="lesson-practice"
            className="min-w-0"
            gap="4"
            direction="column"
        >
            <div className="flex flex-wrap items-center justify-between gap-2">
                <Typography className="text-lg font-bold" variant="h2">
                    {GetLocale(locales.lessons.practice.title, language)}
                </Typography>
                <p aria-live="polite" className="font-bold" id="practice-count">
                    {T("practice-count")
                        .replace("{done}", String(done))
                        .replace("{total}", String(problems.length))}
                </p>
            </div>
            {problems.map((problem, i) => (
                <PracticeItem
                    key={problem.id}
                    lessonID={lessonID}
                    number={i + 1}
                    problem={problem}
                    solved={solved.includes(problem.id)}
                    onSolved={onSolved}
                />
            ))}
        </Flexbox>
    );
};
