import { useStudyText } from "@/hooks/useStudyText";
import { Locale } from "@/components/Locale/Locale";
import { Dispatch, FC, ReactNode, SetStateAction } from "react";
import { Flexbox } from "@/components/Flexbox/Flexbox";
import { Checkbox } from "@/components/Checkbox/Checkbox";
import { FormulaText } from "@/components/MathExpression/FormulaText";
import { Typography } from "@/components/Typography/Typography";
import { QuestionDTO, QuestionTypeEnum } from "@/schemas/QuestionSchema";

import locales from "@localization/modules_page.json";

export type QuestionContainerProps = QuestionDTO & {
    index: number;
    showCorrectAnswers: boolean;
    /** Replaces the choices. */
    children?: ReactNode;
} & Either<
        {
            type: QuestionTypeEnum.choose;
            chosenAnswer: number | undefined;
            setChosenAnswer: Dispatch<SetStateAction<number | undefined>>;
        } & Pick<QuestionDTO & { type: QuestionTypeEnum.choose }, "answer">,
        {
            type: QuestionTypeEnum.select;
            chosenAnswers: Array<number>;
            setChosenAnswers: Dispatch<SetStateAction<Array<number>>>;
        } & Pick<QuestionDTO & { type: QuestionTypeEnum.select }, "answers">
    >;

export const QuestionContainer: FC<QuestionContainerProps> = ({
    type,
    index,
    title,
    points,
    answer,
    answers,
    options,
    chosenAnswer,
    chosenAnswers,
    setChosenAnswer,
    setChosenAnswers,
    showCorrectAnswers,
    children,
}) => {
    const T = useStudyText();

    function GetVariant(i: number): Variant {
        if (!showCorrectAnswers) {
            return "default";
        }

        const isCorrect = (() => {
            switch (type) {
                case QuestionTypeEnum.choose:
                    return answer == i;
                case QuestionTypeEnum.select:
                    return answers.includes(i);
            }
        })();

        if (isCorrect) {
            const isChosen = (() => {
                switch (type) {
                    case QuestionTypeEnum.choose:
                        return chosenAnswer == i;
                    case QuestionTypeEnum.select:
                        return chosenAnswers.includes(i);
                }
            })();

            if (isChosen) {
                return "success";
            }

            return "primary";
        }

        const isMischosen = (() => {
            switch (type) {
                case QuestionTypeEnum.choose:
                    return chosenAnswer == i;
                case QuestionTypeEnum.select:
                    return chosenAnswers.includes(i);
            }
        })();

        if (isMischosen) {
            return "error";
        }

        return "default";
    }

    function Mark({ i }: { i: number }) {
        const variant = GetVariant(i);
        if (variant == "default") {
            return null;
        }
        const marks = [
            ...(variant == "error" ? [] : [`✓ ${T("review-correct")}`]),
            ...(variant == "primary" ? [] : [`${variant == "error" ? "✗ " : ""}${T("review-yours")}`]),
        ];
        return marks.map((mark) => (
            <span
                key={mark}
                className={`ms-2 inline-block rounded-full border-2 px-2 text-sm font-bold ${variant == "error" ? "border-vibrant-red-normal" : "border-current"}`}
            >
                {mark}
            </span>
        ));
    }

    return (
        <Flexbox gap="8" direction="column">
            <Flexbox
                className="gap-4 max-sm:gap-2"
                placeContent="space-between"
            >
                <FormulaText
                    variant="h3"
                    className="font-bold sm:text-lg">
                    {`${index}. ${title}`}
                </FormulaText>

                <Typography
                    className="bg-tertiary-normal text-tertiary-light place-self-start text-nowrap rounded-full px-4 py-2 font-bold"
                    variant="span">
                    {points}{" "}
                    <Locale>
                        {
                            locales.lessons.examination.question.points[
                                points <= 1 ? "singular" : "plural"
                            ]
                        }
                    </Locale>
                </Typography>
            </Flexbox>

            {children ?? <Flexbox
                // Each choice places its circle on mount, so every question needs fresh ones.
                key={`${index}-${chosenAnswer ?? -1}-${chosenAnswers?.length ?? 0}`}
                gap="4"
                direction="column"
            >
                {options.map((option, i) => (
                    <Checkbox
                        key={i}
                        className="[&>label]:bg-transparent"
                        isControlled
                        variant={GetVariant(i)}
                        name={`answer-${index}-${i}`}
                        isRadio={type == QuestionTypeEnum.choose}
                        checked={
                            type == QuestionTypeEnum.choose
                                ? chosenAnswer == i
                                : chosenAnswers.includes(i)
                        }
                        label={
                            <span>
                                <FormulaText variant="span">{option}</FormulaText>
                                {showCorrectAnswers && Mark({ i })}
                            </span>
                        }
                        onChange={(e) =>
                            !showCorrectAnswers &&
                            (type == QuestionTypeEnum.choose
                                ? setChosenAnswer(i)
                                : setChosenAnswers((answers) =>
                                      e.target.checked
                                          ? [...answers, i]
                                          : answers.filter(
                                                (answer) => answer != i
                                            )
                                  ))
                        }
                    />
                ))}
            </Flexbox>}
        </Flexbox>
    );
};
