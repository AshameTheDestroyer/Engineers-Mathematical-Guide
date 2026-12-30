import { FC, ReactNode, useEffect, useState } from "react";
import { FetchPracticeStatus, PracticeDraw } from "@/services/Backend";
import { useStudyText } from "@/hooks/useStudyText";
import { twJoin } from "tailwind-merge";
import { Button } from "@/components/Button/Button";
import { Locale } from "@/components/Locale/Locale";
import { Flexbox } from "@/components/Flexbox/Flexbox";
import { Markdown } from "@/components/Markdown/Markdown";
import { ButtonBox } from "@/components/ButtonBox/ButtonBox";
import { Typography } from "@/components/Typography/Typography";
import { LessonDTO, LessonTypeEnum } from "@/schemas/LessonSchema";
import { useGetMarkdownByID } from "@/services/Markdown/useGetMarkdownByID";
import { useThemeMode } from "@/components/ThemeModeProvider/ThemeModeProvider";
import { JumpToStartButton } from "@/components/JumpToStartButton/JumpToStartButton";
import { useLocalization } from "@/components/LocalizationProvider/LocalizationProvider";
import { SearchResultDisplay } from "@/components/SearchResultDisplay/SearchResultDisplay";
import { LessonPractice } from "./LessonPractice";

import check_icon from "@icons/check.svg";
import check_filled_icon from "@icons/check_filled.svg";

import locales from "@localization/modules_page.json";

export type ReadingLessonProps = {
    lesson: LessonDTO & { type: LessonTypeEnum.reading };
    enrollment: "passed" | "enrolled" | "unenrolled";
    onComplete?: () => void;
    prompt?: ReactNode;
    notice?: ReactNode;
    goesToExam?: boolean;
};

export const ReadingLesson: FC<ReadingLessonProps> = ({
    lesson,
    enrollment,
    onComplete,
    prompt,
    notice,
    goesToExam,
}) => {
    const { isDarkThemed } = useThemeMode();
    const { language, GetLocale } = useLocalization();
    const T = useStudyText();
    const [solved, setSolved] = useState<Array<string>>([]);
    const Solve = (ids: Array<string>) =>
        setSolved((current) => [...new Set([...current, ...ids])]);
    const [draws, setDraws] = useState<{ lessonID: string; list: Array<PracticeDraw> }>();
    const [practiceError, setPracticeError] = useState(false);
    const [practiceRound, setPracticeRound] = useState(0);
    const backendID = lesson["backend-id"];
    const problems = lesson.practice ?? [];
    const hasProblems = problems.length > 0 && backendID != null;
    const lessonID = hasProblems && prompt == null ? backendID : undefined;

    useEffect(() => {
        if (lessonID != null) {
            setPracticeError(false);
            FetchPracticeStatus(lessonID)
                .then((status) => {
                    Solve(status.solved);
                    setDraws({ lessonID, list: status.draws ?? [] });
                })
                .catch((e) => {
                    console.error(e);
                    setPracticeError(true);
                });
        }
    }, [lessonID, practiceRound]);

    const markdownQuery = useGetMarkdownByID(lesson.id, {
        usesSuspense: false,
    });
    const markdowns = markdownQuery.data ?? [];
    const contentFailed =
        markdownQuery.isError ||
        (markdownQuery.failureCount > 0 && markdownQuery.data == null);
    const ready = lesson.ready != false && markdowns.length > 0;
    if (contentFailed) {
        return (
            <div role="alert" className="flex flex-col gap-2">
                <p>
                    {language == "ar"
                        ? "تعذّر تحميل الدرس."
                        : "This lesson could not be loaded."}
                </p>
                <Button
                    variant="primary"
                    onClick={() => markdownQuery.refetch()}
                >
                    {language == "ar" ? "إعادة المحاولة" : "Retry"}
                </Button>
            </div>
        );
    }
    if (markdownQuery.isPending && markdownQuery.data == null) {
        return <p>{language == "ar" ? "جارٍ التحميل…" : "Loading…"}</p>;
    }
    const practiced = problems.every((problem) => solved.includes(problem.id));
    const needsPractice = hasProblems && enrollment == "enrolled";
    const canComplete = ready && (!needsPractice || practiced);

    return (
        <Flexbox className="min-w-0 grow" gap="8" direction="column">
            {notice}
            <Flexbox gap="4" placeItems="end" placeContent="space-between">
                <Typography
                    className="text-xl font-bold max-sm:text-lg"
                    variant="h1"
                    dir={language == "ar" ? "rtl" : "ltr"}
                >
                    <bdi>{lesson.title}</bdi>{" "}
                    <bdi dir={language == "ar" ? "rtl" : "ltr"}>
                        {`(${Math.max(1, Math.round(lesson["estimated-reading-time"] / 60))} ${GetLocale(locales.lessons.reading.minutes, language)})`}
                    </bdi>
                </Typography>
            </Flexbox>
            <Flexbox
                className={twJoin(
                    "sm:border-background-darker grow overflow-auto sm:h-[60dvh] sm:rounded-2xl sm:border-2 sm:p-8 max-sm:[&::-webkit-scrollbar]:hidden",
                    isDarkThemed
                        ? "sm:bg-background-normal/50"
                        : "sm:bg-background-dark/50"
                )}
                gap="8"
                direction="column"
            >
                {ready ? (
                    markdowns.map((markdown, i) => (
                        <Markdown key={i} {...markdown} />
                    ))
                ) : (
                    <SearchResultDisplay
                        className="-translate-1/2 absolute left-1/2 top-1/2"
                        iconType="empty"
                        title={GetLocale(
                            locales.lessons.reading.empty.title,
                            language
                        )}
                        paragraph={GetLocale(
                            locales.lessons.reading.empty.paragraph,
                            language
                        ).replace(/\*\*([^\*]+)\*\*/, `**"${lesson.title}"**`)}
                    />
                )}

                <JumpToStartButton
                    className="right-0! left-0! bottom-0! place-self-end"
                    isContainerized
                    orientation="vertical"
                />
            </Flexbox>
            {prompt}
            {practiceError && (
                <div role="alert" className="flex flex-col gap-2">
                    <p>
                        {language == "ar"
                            ? "تعذّر تحميل مسائل التدريب."
                            : "Practice could not be loaded."}
                    </p>
                    <Button
                        variant="primary"
                        onClick={() => setPracticeRound((n) => n + 1)}
                    >
                        {language == "ar" ? "إعادة المحاولة" : "Retry"}
                    </Button>
                </div>
            )}
            {ready && lessonID != null && !practiceError && (
                <LessonPractice
                    key={lessonID}
                    lessonID={lessonID}
                    problems={problems}
                    solved={solved}
                    onSolved={Solve}
                    draws={draws?.lessonID == lessonID ? draws.list : undefined}
                />
            )}
            {ready && needsPractice && !practiced && (
                <p className="text-end">{T("practice-reminder")}</p>
            )}
            <ButtonBox direction="reverse-row">
                <Button
                    className={twJoin(
                        enrollment == "passed" && "font-bold",
                        enrollment == "unenrolled" &&
                            "pointer-events-none opacity-0"
                    )}
                    thickness="thick"
                    variant={enrollment == "passed" ? "success" : "default"}
                    disabled={enrollment != "enrolled" || !canComplete}
                    onClick={(_e) => onComplete?.()}
                    tabIndex={enrollment != "enrolled" ? 0 : -1}
                    icon={{
                        placement: "right",
                        source:
                            enrollment == "passed"
                                ? check_filled_icon
                                : check_icon,
                    }}
                >
                    {enrollment == "passed" ? (
                        <Locale>{locales.lessons.buttons.completed}</Locale>
                    ) : goesToExam ? (
                        T("complete-exam")
                    ) : (
                        T("complete-continue")
                    )}
                </Button>
            </ButtonBox>
        </Flexbox>
    );
};
