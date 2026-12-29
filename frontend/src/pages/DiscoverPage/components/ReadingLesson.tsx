import { FC, ReactNode, useState } from "react";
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
};

export const ReadingLesson: FC<ReadingLessonProps> = ({
    lesson,
    enrollment,
    onComplete,
    prompt,
}) => {
    const { isDarkThemed } = useThemeMode();
    const { language, GetLocale } = useLocalization();
    const [practiced, setPracticed] = useState(enrollment == "passed");

    const { data: markdowns } = useGetMarkdownByID(lesson.id, {
        usesSuspense: true,
    });
    const ready = lesson.ready != false && markdowns.length > 0;
    const needsPractice = lesson.practice != null && enrollment == "enrolled";
    const canComplete = ready && (!needsPractice || practiced);

    return (
        <Flexbox className="grow" gap="8" direction="column">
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
            {ready && prompt == null && lesson.practice != null && lesson["backend-id"] != null && (
                <LessonPractice
                    key={lesson["backend-id"]}
                    lessonID={lesson["backend-id"]}
                    question={lesson.practice.question}
                    options={lesson.practice.options}
                    multiple={lesson.practice.multiple}
                    onChecked={setPracticed}
                />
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
                    <Locale>
                        {
                            locales.lessons.buttons[
                                enrollment == "passed"
                                    ? "completed"
                                    : "mark-completeness"
                            ]
                        }
                    </Locale>
                </Button>
            </ButtonBox>
        </Flexbox>
    );
};
