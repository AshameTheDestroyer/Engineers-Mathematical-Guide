import axios from "axios";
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
    typed?: boolean;
};

/** Fills a translated sentence with a number, kept left to right inside Arabic text. */
const WithNumbers: FC<{ text: string }> = ({ text }) => (
    <>
        {text.split(/\[([^\]]+)\]/).map((part, i) =>
            i % 2 ? (
                <bdi key={i} dir="ltr" className="[unicode-bidi:isolate] whitespace-nowrap">
                    {part}
                </bdi>
            ) : (
                part
            )
        )}
    </>
);

type Result = Awaited<ReturnType<typeof CheckLessonPractice>>;

const PracticeItem: FC<{
    lessonID: string;
    number: number;
    problem: PracticeProblem;
    solved: boolean;
    onSolved: (solved: Array<string>) => void;
}> = ({ lessonID, number, problem, solved, onSolved }) => {
    const { id, question, options, multiple, typed } = problem;
    const inputID = `practice-${lessonID}-${id}-value`;
    const [typedValue, setTypedValue] = useState("");
    const [invalid, setInvalid] = useState(false);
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

    async function Check() {
        if (busy) {
            return;
        }
        setBusy(true);
        setFailed(false);
        setInvalid(false);
        try {
            const checked = await CheckLessonPractice(
                lessonID,
                id,
                typed ? typedValue : chosen
            );
            setResult(checked);
            onSolved(checked.solved);
        } catch (error) {
            if (typed) {
                setResult(undefined);
            }
            if (axios.isAxiosError(error) && error.response?.data?.code == "invalid-number") {
                setInvalid(true);
            } else {
                console.error(error);
                setFailed(true);
            }
        } finally {
            setBusy(false);
        }
    }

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
            {typed && (
                <div className="flex min-w-0 flex-col gap-2">
                    <label className="font-bold" htmlFor={inputID}>
                        {T("typed-label")}
                    </label>
                    {/* A full keyboard, because phone number pads can lack "-" or "/". */}
                    <input
                        id={inputID}
                        className="border-tertiary-light-active focus:border-tertiary-normal-active w-full max-w-xs rounded-xl border-2 bg-transparent px-4 py-2 outline-none"
                        type="text"
                        inputMode="text"
                        dir="ltr"
                        style={{ direction: "ltr", unicodeBidi: "isolate", textAlign: "left" }}
                        autoComplete="off"
                        autoCorrect="off"
                        autoCapitalize="off"
                        spellCheck={false}
                        maxLength={100}
                        aria-invalid={invalid}
                        aria-describedby={invalid ? `${inputID}-hint` : undefined}
                        value={typedValue}
                        onChange={(e) => {
                            setTypedValue(e.target.value);
                            setInvalid(false);
                        }}
                        onKeyDown={(e) => {
                            if (e.key == "Enter" && !e.nativeEvent.isComposing) Check();
                        }}
                    />
                    {invalid && (
                        <p
                            id={`${inputID}-hint`}
                            role="alert"
                            dir={language == "ar" ? "rtl" : "ltr"}
                            className="text-vibrant-red-normal font-bold"
                        >
                            <WithNumbers text={T("typed-hint")} />
                        </p>
                    )}
                </div>
            )}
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
                disabled={busy || (!typed && chosen.length == 0)}
                onClick={() => Check()}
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
                    {!result.correct && result.expected != null && (
                        <p data-expected>
                            {GetLocale(locales.lessons.practice.answer, language)}{" "}
                            <bdi dir="ltr" className="[unicode-bidi:isolate] font-bold">
                                {result.expected}
                            </bdi>
                        </p>
                    )}
                    <FormulaText variant="p">{explanation}</FormulaText>
                    {!result.correct && result.expected == null && (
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
