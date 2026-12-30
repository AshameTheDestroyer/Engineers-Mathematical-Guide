import { useMain } from "@/contexts";
import { Link, useSearchParams } from "react-router-dom";
import { twJoin } from "tailwind-merge";
import { Icon } from "@/components/Icon/Icon";
import { FC, ReactNode, useEffect, useState } from "react";
import { useStudyText } from "@/hooks/useStudyText";
import {
    Examination,
    ExamQuestion,
    FetchExamReview,
} from "@/services/Backend";
import { Entry } from "@/schemas/EntrySchema";
import { ExamEntry, ExamEntryReview } from "./ExamEntry";
import { ExaminationResultModal } from "./ExaminationResultModal";
import { RetakeNotice, useRetakeRules } from "./RetakeRules";
import { ExamAccess } from "@/services/Backend";
import { RefreshUserData } from "@/contexts";
import { useGetCourseByID } from "@/services/Courses/useGetCourseByID";
import { DISCOVER_ROUTES } from "@/routes/discover.routes";
import { Button } from "@/components/Button/Button";
import { Locale } from "@/components/Locale/Locale";
import { Flexbox } from "@/components/Flexbox/Flexbox";
import { QuestionTypeEnum } from "@/schemas/QuestionSchema";
import { ButtonBox } from "@/components/ButtonBox/ButtonBox";
import { Typography } from "@/components/Typography/Typography";
import { LessonDTO, LessonTypeEnum } from "@/schemas/LessonSchema";
import { QuestionContainer, QuestionContainerProps } from "./QuestionContainer";
import { FormulaText, UnbrokenFormulas } from "@/components/MathExpression/FormulaText";
import { useThemeMode } from "@/components/ThemeModeProvider/ThemeModeProvider";
import { useExamination } from "@/components/ExaminationProvider/ExaminationProvider";
import { useLocalization } from "@/components/LocalizationProvider/LocalizationProvider";
import { SearchResultDisplay } from "@/components/SearchResultDisplay/SearchResultDisplay";

import arrow_icon from "@icons/arrow.svg";
import warning_icon from "@icons/warning.svg";
import hourglass_icon from "@icons/hourglass.svg";
import check_filled_icon from "@icons/check_filled.svg";

import locales from "@localization/modules_page.json";

import "./examination_lesson.css";

export type ExaminationLessonProps = {
    courseID: string;
    moduleID: string;
    lessonID: string;
    prompt?: ReactNode;
    notice?: ReactNode;
    enrollment: "passed" | "enrolled" | "unenrolled";
    lesson: LessonDTO & { type: LessonTypeEnum.examination };
};

export const ExaminationLesson: FC<ExaminationLessonProps> = ({
    lesson,
    courseID,
    moduleID,
    lessonID,
    enrollment,
    prompt,
    notice,
}) => {
    const { myUser } = useMain();
    const { isDarkThemed } = useThemeMode();
    const { direction, language, GetGenderedLocale } = useLocalization();

    const {
        StoreTab,
        entries,
        TypeEntry,
        ReviewExamination,
        LeaveReview,
        StartExamination,
        FinalizeExamination,
        SubmitExamination,
        TerminateExamination,
        examinationInformation: activeExam,
        SetExaminationChosenAnswers,
    } = useExamination();
    const examinationInformation =
        activeExam?.courseID == courseID && activeExam.moduleID == moduleID
            ? activeExam
            : undefined;
    const otherExam =
        examinationInformation == null && activeExam?.result == null
            ? activeExam
            : undefined;

    const [searchParams, setSearchParams] = useSearchParams();
    const questionCount =
        examinationInformation?.questions?.length ??
        lesson.questions?.length ??
        0;
    const QuestionIndex = (count: number, fallback: number) => {
        const asked = Number(searchParams.get("tab"));
        if (
            searchParams.get("tab") != null &&
            Number.isInteger(asked) &&
            asked >= 1 &&
            asked <= count
        ) {
            return asked - 1;
        }
        if (count <= 0) {
            return Math.max(fallback, 0);
        }
        return Math.min(Math.max(fallback, 0), count - 1);
    };

    const [timer, setTimer] = useState(CalculateTimeLeft());
    const [tab, setTab] = useState(
        QuestionIndex(questionCount, examinationInformation?.["last-tab"] ?? 0)
    );

    const [isStarting, setIsStarting] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const T = useStudyText();
    const [review, setReview] = useState<Examination>();
    const hasExam = examinationInformation?.moduleID == moduleID;

    useEffect(() => {
        if (myUser == null || hasExam) {
            return;
        }
        let active = true;
        FetchExamReview(moduleID)
            .then((saved) => active && setReview(saved))
            .catch(console.error);
        return () => {
            active = false;
        };
    }, [moduleID, hasExam, myUser?.username]);

    const rules = useRetakeRules(
        moduleID,
        `${examinationInformation?.["finishes-at"]}:${examinationInformation?.result != null}`,
        myUser != null && enrollment == "enrolled" && (examinationInformation == null || examinationInformation.result?.passed == false)
    );

    const [loadedExam, setLoadedExam] = useState<string>();
    const examKey =
        examinationInformation?.moduleID == moduleID
            ? examinationInformation["finishes-at"]
            : undefined;
    if (examKey != loadedExam) {
        setLoadedExam(examKey);
        if (examKey != null) {
            setTab(
                QuestionIndex(
                    questionCount,
                    examinationInformation!["last-tab"]
                )
            );
        }
    }

    useEffect(() => {
        if (examKey != null) {
            StoreTab(tab);
        }
        if (examKey == null || questionCount == 0) {
            return;
        }
        const next = `${tab + 1}`;
        if (searchParams.get("tab") == next) {
            return;
        }
        const updated = new URLSearchParams(searchParams);
        updated.set("tab", next);
        setSearchParams(updated, { replace: true });
    }, [tab, examKey]);

    useEffect(() => {
        if (examinationInformation == null) {
            return;
        }

        const intervalID = setInterval(() => {
            if (examinationInformation == null) {
                clearInterval(intervalID);
            }

            setTimer(CalculateTimeLeft());
        }, 500);

        return () => {
            clearInterval(intervalID);
        };
    }, [examinationInformation?.["finishes-at"]]);

    const CreateSetChosenAnswer = (tab: number) =>
        ((chosenAnswer) =>
            SetExaminationChosenAnswers((allChosenAnswers) =>
                allChosenAnswers.with(
                    tab,
                    typeof chosenAnswer == "number"
                        ? chosenAnswer
                        : chosenAnswer?.(
                              allChosenAnswers[tab] as number | undefined
                          )
                )
            )) as (QuestionContainerProps & {
            type: QuestionTypeEnum.choose;
        })["setChosenAnswer"];

    const CreateSetChosenAnswers = (tab: number) =>
        ((chosenAnswers) =>
            SetExaminationChosenAnswers((allChosenAnswers) =>
                allChosenAnswers.with(
                    tab,
                    Array.isArray(chosenAnswers)
                        ? chosenAnswers
                        : chosenAnswers?.(
                              allChosenAnswers[tab] as Array<number>
                          )
                )
            )) as (QuestionContainerProps & {
            type: QuestionTypeEnum.select;
        })["setChosenAnswers"];

    function CalculateTimeLeft() {
        if (examinationInformation == null) {
            return lesson.time * 60 * 1000;
        }

        return Math.max(
            -1,
            new Date(examinationInformation["finishes-at"]).getTime() -
                Date.now()
        );
    }

    function FormatTimer(timer: number) {
        const totalSeconds = Math.floor(Math.max(0, timer) / 1000);

        const minutes = Math.floor(totalSeconds / 60);
        const seconds = totalSeconds % 60;

        return `${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;
    }

    const questions: Array<ExamQuestion> =
        examinationInformation?.questions?.map(
            (question) => question[language == "ar" ? "ar" : "en"]
        ) ?? lesson.questions;

    const isExaminationDue =
        examinationInformation != null &&
        [
            examinationInformation.courseID == courseID,
            examinationInformation.moduleID == moduleID,
            examinationInformation.lessonID == lessonID,
        ].every(Boolean);

    const isExaminationFinished =
        isExaminationDue &&
        ((!examinationInformation.finalized &&
                examinationInformation["chosen-answers"]
                    .map((answer) =>
                        Array.isArray(answer)
                            ? answer.length > 0
                            : answer != null
                    )
                    .every(Boolean)));

    const showCorrectAnswers =
        isExaminationDue &&
        examinationInformation.finalized &&
        examinationInformation.result != null &&
        examinationInformation["check-my-answers"];

    function Start() {
        setIsStarting(true);
        StartExamination(courseID, moduleID)
            .catch((error) => {
                if (!rules.Refused(error)) console.error(error);
            })
            .finally(() => setIsStarting(false));
    }
    const limited = rules.access?.left != null || rules.blocked;

    useEffect(() => {
        if (examinationInformation?.finalized && examinationInformation.result == null && examinationInformation.moduleID == moduleID) {
            SubmitExamination().catch(console.error);
        }
    }, [examinationInformation?.finalized, examinationInformation?.result, moduleID]);

    return (
        <Flexbox className="grow" gap="8" direction="column">
            <ExaminationResultModal />
            {notice}
            <Flexbox gap="4" placeItems="end" placeContent="space-between">
                <Typography
                    className="text-xl font-bold max-sm:text-lg"
                    variant="h1">
                    {lesson.title}
                </Typography>
                {isExaminationDue && !examinationInformation.finalized && timer >= 0 && (
                    <Flexbox
                        className={twJoin(
                            "border-background-darker max-sm:text-md translate-y-2 text-nowrap rounded-2xl border-2 px-4 py-2 text-lg",
                            isDarkThemed
                                ? "bg-background-normal/50"
                                : "bg-background-dark/50"
                        )}
                        gap="2"
                        placeItems="center"
                    >
                        <Icon
                            className="hourglass-icon aspect-square max-sm:w-[24px] [&>svg]:h-full [&>svg]:w-full"
                            source={hourglass_icon}
                        />
                        <span className="min-w-[5ch] text-end">
                            {FormatTimer(timer)}
                        </span>
                    </Flexbox>
                )}
            </Flexbox>
            <Flexbox
                className={twJoin(
                    "sm:border-background-darker relative min-h-[60dvh] grow p-4 max-sm:-mx-8 max-sm:-mt-4 sm:rounded-2xl sm:border-2",
                    isDarkThemed
                        ? "sm:bg-background-normal/50"
                        : "sm:bg-background-dark/50"
                )}
            >
                {otherExam != null && enrollment == "enrolled" ? (
                    <SearchResultDisplay
                        className="sm:-translate-1/2 sm:absolute sm:left-1/2 sm:top-1/2"
                        iconType="custom"
                        iconProps={{ source: warning_icon }}
                        title={T("other-exam-title")}
                        paragraph={T("other-exam")}
                        buttons={
                            <Button
                                thickness="thick"
                                link={DISCOVER_ROUTES.base.routes.lessonID.MapVariables(
                                    {
                                        courseID: otherExam.courseID,
                                        moduleID: otherExam.moduleID,
                                        lessonID: otherExam.lessonID,
                                    }
                                )}
                            >
                                {T("go-to-exam")}
                            </Button>
                        }
                    />
                ) : examinationInformation == null ? (
                    <SearchResultDisplay
                        className={limited ? "m-auto py-4" : "sm:-translate-1/2 sm:absolute sm:left-1/2 sm:top-1/2"}
                        iconType="custom"
                        iconProps={{
                            source:
                                review?.result?.passed || enrollment == "passed"
                                    ? check_filled_icon
                                    : warning_icon,
                        }}
                        title={
                            review?.result != null
                                ? T("review-title", `${review.result.grade}%`)
                                : GetGenderedLocale(
                                      locales.lessons.examination.disclaimer
                                          .title,
                                      language,
                                      myUser?.gender ?? "male"
                                  )
                        }
                        paragraph={
                            review != null && otherExam != null
                                ? T("review-blocked")
                                : review?.result != null
                                ? T(
                                      review.result.passed
                                          ? "review-passed"
                                          : rules.blocked
                                            ? "review-failed-blocked"
                                            : "review-failed"
                                  )
                                : enrollment == "passed"
                                  ? T("no-review")
                                  : (() => {
                                      const asked = lesson.asked ?? lesson.questions.length;
                                      return language == "ar"
                                          ? `هذا الامتحان فيه ${asked == 1 ? "سؤال واحد" : `${asked} أسئلة`}، ومدته ${lesson.time} دقيقة. تحتاج إلى 70٪ للنجاح. لا يمكنك فتح صفحات أخرى حتى ينتهي الامتحان.`
                                          : `This exam has ${asked} ${asked == 1 ? "question" : "questions"} and lasts ${lesson.time} minutes. You need 70% to pass. Other pages are unavailable until the exam ends.`;
                                  })()
                        }
                        buttons={
                            <>
                            <RetakeNotice access={rules.access} />
                            <ButtonBox className="justify-center">
                                {review != null && otherExam != null ? (
                                    <Button
                                        thickness="thick"
                                        variant="primary"
                                        link={DISCOVER_ROUTES.base.routes.lessonID.MapVariables({
                                            courseID: otherExam.courseID,
                                            moduleID: otherExam.moduleID,
                                            lessonID: otherExam.lessonID,
                                        })}
                                    >
                                        {T("go-to-exam")}
                                    </Button>
                                ) : review != null && (
                                    <Button
                                        thickness="thick"
                                        variant="primary"
                                        onClick={() => ReviewExamination(review)}
                                    >
                                        {T("review-open")}
                                    </Button>
                                )}
                                {enrollment != "passed" && (
                                        <Button
                                            thickness="thick"
                                            disabled={
                                                isStarting ||
                                                rules.blocked ||
                                                enrollment != "enrolled" ||
                                                lesson.questions.length == 0
                                            }
                                            onClick={Start}
                                        >
                                            {review != null ? (
                        T("retake")
                    ) : (
                    <Locale gender={myUser?.gender ?? "male"}>
                                                {
                                                    locales.lessons.examination.disclaimer
                                                        .buttons.proceed
                                                }
                                            </Locale>
                    )}
                                        </Button>
                                )}
                            </ButtonBox>
                            </>
                        }
                    />
                ) : timer == -1 && !examinationInformation.finalized ? (
                    <SearchResultDisplay
                        className="sm:-translate-1/2 sm:absolute sm:left-1/2 sm:top-1/2"
                        iconType="custom"
                        iconProps={{ source: hourglass_icon }}
                        title={GetGenderedLocale(
                            locales.lessons.examination["times-up"].title,
                            language,
                            myUser?.gender ?? "male"
                        )}
                        paragraph={GetGenderedLocale(
                            locales.lessons.examination["times-up"].paragraph,
                            language,
                            myUser?.gender ?? "male"
                        ).replace(/\*\*([^\*]+)\*\*/g, (text) =>
                            text.startsWith("**#") ? `**${lesson.time}**` : text
                        )}
                        buttons={
                            <Button
                                thickness="thick"
                                onClick={(_e) => (
                                    TerminateExamination(), setTimer(Infinity)
                                )}
                            >
                                <Locale gender={myUser?.gender ?? "male"}>
                                    {
                                        locales.lessons.examination["times-up"]
                                            .buttons.reset
                                    }
                                </Locale>
                            </Button>
                        }
                    />
                ) : examinationInformation.result != null && !examinationInformation["check-my-answers"] && examinationInformation.result.passed == false ? (
                    <ExamResult
                        courseID={courseID}
                        moduleID={moduleID}
                        result={examinationInformation.result}
                        blocked={rules.blocked}
                        access={rules.access}
                        onReview={() => ReviewExamination({ ...examinationInformation, "check-my-answers": true })}
                        onRetake={Start}
                    />
                ) : (
                    <Flexbox
                        className="exam-text w-full min-w-0 sm:p-4"
                        gap="8"
                        direction="column"
                    >
                      <UnbrokenFormulas value>
                        {showCorrectAnswers && (
                            <Typography
                                variant="p"
                                className="text-primary-normal font-bold"
                            >
                                {T(
                                    "reviewing",
                                    `${examinationInformation.result!.grade}%`
                                )}
                            </Typography>
                        )}
                        {(() => {
                            const question = questions[tab];
                            const solution =
                                examinationInformation.result?.solutions[tab] ??
                                [];
                            const explanationValue =
                                examinationInformation.result?.explanations?.[
                                    tab
                                ];
                            const explanation =
                                typeof explanationValue == "string"
                                    ? explanationValue
                                    : language == "ar"
                                      ? explanationValue?.ar
                                      : explanationValue?.en;
                            const key = examinationInformation.result?.keys?.[tab];
                            const questionView = (() => {
                                if (question?.shape != null) {
                                    const given = examinationInformation["chosen-answers"][tab] as Entry | undefined;
                                    return (
                                        <QuestionContainer
                                            {...(question as QuestionContainerProps & { type: QuestionTypeEnum.choose })}
                                            index={tab + 1}
                                            showCorrectAnswers={false}
                                        >
                                            {showCorrectAnswers && key ? (
                                                <ExamEntryReview {...key} shape={question.shape} given={given} />
                                            ) : (
                                                <ExamEntry
                                                    key={`${examKey}-${tab}`}
                                                    index={tab + 1}
                                                    shape={question.shape}
                                                    typed={examinationInformation.finalized ? undefined : entries[tab]}
                                                    saved={given}
                                                    disabled={examinationInformation.finalized}
                                                    onChange={(entry) => TypeEntry(tab, entry)}
                                                />
                                            )}
                                        </QuestionContainer>
                                    );
                                }
                                switch (question?.type) {
                                    case QuestionTypeEnum.choose:
                                        return (
                                            <QuestionContainer
                                                index={tab + 1}
                                                {...question}
                                                answer={solution[0]}
                                                showCorrectAnswers={
                                                    showCorrectAnswers
                                                }
                                                setChosenAnswer={CreateSetChosenAnswer(
                                                    tab
                                                )}
                                                chosenAnswer={
                                                    examinationInformation[
                                                        "chosen-answers"
                                                    ][tab] as number | undefined
                                                }
                                            />
                                        );
                                    case QuestionTypeEnum.select:
                                        return (
                                            <QuestionContainer
                                                index={tab + 1}
                                                {...question}
                                                answers={solution}
                                                showCorrectAnswers={
                                                    showCorrectAnswers
                                                }
                                                setChosenAnswers={CreateSetChosenAnswers(
                                                    tab
                                                )}
                                                chosenAnswers={
                                                    examinationInformation[
                                                        "chosen-answers"
                                                    ][tab] as Array<number>
                                                }
                                            />
                                        );
                                }
                            })();
                            const chosen =
                                examinationInformation["chosen-answers"][tab];
                            const picked = Array.isArray(chosen)
                                ? chosen
                                : [chosen];
                            const missed = key
                                ? !key.correct
                                : picked.length != solution.length ||
                                  solution.some((index) => !(picked as Array<unknown>).includes(index));
                            return (
                                <>
                                    {questionView}
                                    {showCorrectAnswers && explanation && (
                                        <FormulaText
                                            variant="p">
                                            {explanation}
                                        </FormulaText>
                                    )}
                                    {showCorrectAnswers && missed && question?.lesson && (
                                        <Link
                                            data-review-lesson
                                            className="text-primary-normal self-start break-words font-bold underline"
                                            to={DISCOVER_ROUTES.base.routes.lessonID.MapVariables({
                                                courseID,
                                                moduleID,
                                                lessonID: question.lesson.number,
                                            })}
                                        >
                                            {T("review-lesson", question.lesson.title)}
                                        </Link>
                                    )}
                                </>
                            );
                        })()}
                        <Flexbox
                            className={twJoin(
                                "mt-auto",
                                questions.length == 0 && "hidden"
                            )}
                            placeContent="space-between"
                        >
                            <Button
                                className="min-w-[calc(8ch+1rem)]"
                                disabled={tab == 0}
                                icon={{
                                    placement: "left",
                                    source: arrow_icon,
                                    className:
                                        direction == "ltr"
                                            ? "rotate-270"
                                            : "rotate-90",
                                }}
                                onClick={(_e) => setTab((tab) => tab! - 1)}
                            >
                                <Locale>
                                    {
                                        locales.lessons.examination.question
                                            .buttons.previous
                                    }
                                </Locale>
                            </Button>
                            <Typography
                                className="bg-tertiary-normal text-tertiary-light min-w-[calc(3ch+2rem)] place-self-start text-nowrap rounded-full px-4 py-2 text-center font-bold"
                                variant="p">
                                {language == "ar" ? `${tab + 1} من ${questions.length}` : `${tab + 1} of ${questions.length}`}
                            </Typography>
                            <Button
                                className="min-w-[calc(8ch+1rem)]"
                                disabled={tab >= questions.length - 1}
                                icon={{
                                    placement: "right",
                                    source: arrow_icon,
                                    className:
                                        direction == "ltr"
                                            ? "rotate-90"
                                            : "rotate-270",
                                }}
                                onClick={(_e) => setTab((tab) => tab! + 1)}
                            >
                                <Locale>
                                    {
                                        locales.lessons.examination.question
                                            .buttons.next
                                    }
                                </Locale>
                            </Button>
                        </Flexbox>
                      </UnbrokenFormulas>
                    </Flexbox>
                )}
            </Flexbox>
            {prompt}
            {showCorrectAnswers && <RetakeNotice access={rules.access} />}
            {showCorrectAnswers ? (
                <ButtonBox direction="reverse-row">
                    {!examinationInformation.result!.passed &&
                        enrollment == "enrolled" && (
                            <Button
                                thickness="thick"
                                variant="primary"
                                className={rules.blocked ? "opacity-50 grayscale" : undefined}
                                disabled={isStarting || rules.blocked}
                                onClick={Start}
                            >
                                {T("retake")}
                            </Button>
                        )}
                    <Button thickness="thick" onClick={() => LeaveReview()}>
                        {T("close-review")}
                    </Button>
                </ButtonBox>
            ) : (
                isExaminationDue &&
                !examinationInformation.finalized &&
                timer != -1 && (
                    <div className="flex flex-col items-end gap-2">
                        {!isExaminationFinished && (
                            <p>{language == "ar" ? "أجب عن كل سؤال قبل التسليم." : "Every question needs an answer before you submit."}</p>
                        )}
                        <Button
                            thickness="thick"
                            variant="primary"
                            disabled={!isExaminationFinished || submitting}
                            onClick={async () => {
                                if (!window.confirm(language == "ar" ? "هل تريد تسليم الامتحان؟" : "Submit this exam?")) return;
                                setSubmitting(true);
                                try {
                                    FinalizeExamination();
                                    await SubmitExamination();
                                    await RefreshUserData();
                                } catch (error) {
                                    console.error(error);
                                } finally {
                                    setSubmitting(false);
                                }
                            }}
                        >
                            {language == "ar" ? "تسليم" : "Submit"}
                        </Button>
                    </div>
                )
            )}
        </Flexbox>
    );
};

const ExamResult: FC<{
    courseID: string;
    moduleID: string;
    result: { grade: number; XP: number; passed: boolean };
    blocked: boolean;
    access?: ExamAccess;
    onReview: () => void;
    onRetake: () => void;
}> = ({ courseID, moduleID, result, blocked, access, onReview, onRetake }) => {
    const { language } = useLocalization();
    const { data: course } = useGetCourseByID(courseID, { usesSuspense: true });
    const index = course?.modules.indexOf(moduleID) ?? -1;
    const next = index >= 0 ? course?.modules[index + 1] : undefined;
    const nextHref = next == null
        ? DISCOVER_ROUTES.base.routes.courseID.MapVariable(courseID)
        : DISCOVER_ROUTES.base.routes.lessonID.MapVariables({ courseID, moduleID: next, lessonID: "1" });
    return (
        <section className="flex w-full flex-col gap-3 p-4" data-exam-result>
            <h2 className="text-xl font-bold">
                {result.passed
                    ? (language == "ar" ? "نجحت في الامتحان" : "You passed")
                    : (language == "ar" ? "لم تنجح في الامتحان" : "You did not pass")}
            </h2>
            <p>{language == "ar" ? `النتيجة ${result.grade}٪. حد النجاح 70٪. نقاط الخبرة ${result.XP}.` : `Score ${result.grade}%. Pass mark 70%. XP ${result.XP}.`}</p>
            {result.passed ? (
                <Button variant="primary" link={nextHref}>
                    {next == null
                        ? (language == "ar" ? "العودة إلى المقرر" : "Back to the course")
                        : (language == "ar" ? "الوحدة التالية" : "Next module")}
                </Button>
            ) : (
                <>
                    <Button variant="primary" onClick={onReview}>{language == "ar" ? "مراجعة إجاباتي" : "Review my answers"}</Button>
                    {!blocked && <Button onClick={onRetake}>{language == "ar" ? "إعادة المحاولة" : "Retake"}</Button>}
                    <RetakeNotice access={access} />
                </>
            )}
        </section>
    );
};
