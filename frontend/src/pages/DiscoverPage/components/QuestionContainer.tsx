import { Locale } from "@/components/Locale/Locale";
import { Dispatch, FC, SetStateAction } from "react";
import { Flexbox } from "@/components/Flexbox/Flexbox";
import { Checkbox } from "@/components/Checkbox/Checkbox";
import { RichText } from "@/components/RichText/RichText";
import { Typography } from "@/components/Typography/Typography";
import { QuestionDTO, QuestionTypeEnum } from "@/schemas/QuestionSchema";
import { MathExpression } from "@/components/MathExpression/MathExpression";
import { useLocalization } from "@/components/LocalizationProvider/LocalizationProvider";

import locales from "@localization/modules_page.json";

export type QuestionContainerProps = QuestionDTO & {
    index: number;
    showCorrectAnswers: boolean;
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
}) => {
    const { direction } = useLocalization();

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

    return (
        <Flexbox gap="8" direction="column">
            <Flexbox
                className="gap-4 max-sm:gap-2"
                placeContent="space-between"
            >
                <RichText
                    variant="h3"
                    className="font-bold sm:text-lg"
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
                    {`${index}. ${title}`}
                </RichText>

                <Typography
                    className="bg-tertiary-normal text-tertiary-light place-self-start text-nowrap rounded-full px-4 py-2 font-bold"
                    variant="span"
                >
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

            <Flexbox
                key={`${chosenAnswer ?? -1}-${chosenAnswers?.length ?? 0}`}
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
            </Flexbox>
        </Flexbox>
    );
};
