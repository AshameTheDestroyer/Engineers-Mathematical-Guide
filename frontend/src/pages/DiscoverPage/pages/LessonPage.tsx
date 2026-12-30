import { Button } from "@/components/Button/Button";
import { ShowcaseNotice } from "../components/ShowcaseNotice";
import { FC } from "react";
import { useStudyText } from "@/hooks/useStudyText";
import { useMain } from "@/contexts";
import { useUserAction } from "@/hooks/useUserAction";
import { CompleteLesson } from "@/services/Backend";
import { twJoin } from "tailwind-merge";
import { useNavigate, useParams } from "react-router-dom";
import { Title } from "@/components/Title/Title";
import { Flexbox } from "@/components/Flexbox/Flexbox";
import { LessonTypeEnum } from "@/schemas/LessonSchema";
import { VideoLesson } from "../components/VideoLesson";
import { DISCOVER_ROUTES } from "@/routes/discover.routes";
import { ReadingLesson } from "../components/ReadingLesson";
import { EnrollmentPrompt } from "../components/EnrollmentPrompt";
import { LockedModule, useModuleLock } from "../components/LockedModule";
import { LessonDropView } from "../components/LessonDropView";
import { LessonButtonProps } from "../components/LessonButton";
import { ExaminationLesson } from "../components/ExaminationLesson";
import { useGetCourseByID } from "@/services/Courses/useGetCourseByID";
import { useGetLessonByID } from "@/services/Lessons/useGetLessonByID";
import { useGetLessons } from "@/services/Lessons/useGetLessons";
import { useGetModuleByID } from "@/services/Modules/useGetModuleByID";
import { useThemeMode } from "@/components/ThemeModeProvider/ThemeModeProvider";
import { useGetEnrollmentByID } from "@/services/Enrollments/useGetEnrollmentByID";
import { useScreenSize } from "@/components/ScreenSizeProvider/ScreenSizeProvider";
import { useExamination } from "@/components/ExaminationProvider/ExaminationProvider";
import { useLocalization } from "@/components/LocalizationProvider/LocalizationProvider";
import { SearchResultDisplay } from "@/components/SearchResultDisplay/SearchResultDisplay";

import locales from "@localization/modules_page.json";

export const LessonPage: FC = () => {
    const { myUser } = useMain();
    const { Run } = useUserAction();
    const { isDarkThemed } = useThemeMode();
    const { isScreenSize } = useScreenSize();
    const { language, GetLocale } = useLocalization();

    const { courseID, moduleID, lessonID } =
        useParams<keyof typeof DISCOVER_ROUTES.base.routes>();

    const { examinationInformation } = useExamination();

    const T = useStudyText();
    const { data: course } = useGetCourseByID(courseID, { usesSuspense: true });

    const { data: module } = useGetModuleByID(courseID, moduleID, {
        usesSuspense: true,
    });

    const unlockedBy = useModuleLock(courseID, moduleID);

    const lessonQuery = useGetLessonByID(courseID, moduleID, lessonID, {
        usesSuspense: false,
        enabled:
            courseID != null &&
            moduleID != null &&
            lessonID != null &&
            unlockedBy == null,
    });
    const lesson = lessonQuery.data;
    const lessonsQuery = useGetLessons(courseID, moduleID, {
        usesSuspense: false,
        enabled: courseID != null && moduleID != null,
    });
    const lessons = lessonsQuery.data;
    const Navigate = useNavigate();

    const { data: enrollment } = useGetEnrollmentByID(
        courseID,
        myUser?.username,
        { usesSuspense: true, enabled: courseID != null && myUser != null }
    );

    const moduleEnrollment = enrollment?.progress.find(
        (progress) => progress.module == module?.id
    );

    // Past the end of an open module, for example after a lesson was deleted.
    const recoverTo = (() => {
        if (
            courseID == null || module == null || moduleEnrollment == null ||
            !Number.isInteger(Number(lessonID)) ||
            Number(lessonID) <= module["lesson-count"]
        ) {
            return undefined;
        }
        const current = enrollment?.progress.find(
            (progress) => progress.module == enrollment.current
        );
        return DISCOVER_ROUTES.base.routes.lessonID.MapVariables({
            courseID,
            moduleID: current?.module ?? module.id,
            lessonID: String(
                current ? current["finished-lessons"] + 1 : module["lesson-count"]
            ),
        });
    })();

    const lessonFailed =
        lessonQuery.isError ||
        lessonsQuery.isError ||
        (lessonQuery.failureCount > 0 && lessonQuery.data == null) ||
        (lessonsQuery.failureCount > 0 && lessonsQuery.data == null);

    if (lessonFailed) {
        return (
            <SearchResultDisplay
                className="grow"
                iconType="error"
                title={
                    language == "ar"
                        ? "تعذّر تحميل الدرس"
                        : "This lesson could not be loaded"
                }
                paragraph={language == "ar" ? "حاول مرة أخرى." : "Try again."}
                buttons={
                    <Button
                        variant="primary"
                        onClick={() => {
                            lessonQuery.refetch();
                            lessonsQuery.refetch();
                        }}
                    >
                        {language == "ar" ? "إعادة المحاولة" : "Retry"}
                    </Button>
                }
            />
        );
    }

    if (lessonQuery.isLoading || lessonsQuery.isLoading) {
        return (
            <p className="p-4">
                {language == "ar" ? "جارٍ التحميل…" : "Loading…"}
            </p>
        );
    }

    if (course == null || (lessonID != null && (module == null || (lesson == null && unlockedBy == null)))) {
        return (
            <SearchResultDisplay
                className="grow"
                iconType="empty"
                title={T("lesson-missing")}
                paragraph={T("lesson-missing-text")}
                buttons={
                    recoverTo != null && (
                        <Button variant="primary" link={recoverTo}>
                            {T("go-to-current")}
                        </Button>
                    )
                }
            />
        );
    }

    if (courseID == null || moduleID == null) {
        return (
            <SearchResultDisplay
                className="grow"
                iconType="empty"
                title={GetLocale(locales.display["empty"].title, language)}
                paragraph={GetLocale(
                    locales.display["empty"].paragraph,
                    language
                ).replace(/\*\*([^\*]+)\*\*/, `**"${courseID}"**`)}
            />
        );
    }

    if (unlockedBy != null && module != null) {
        return <LockedModule courseID={courseID} unlockedBy={unlockedBy} />;
    }

    if (lessonID == null || lesson == null) {
        return (
            <SearchResultDisplay
                className="grow"
                iconType="empty"
                title={GetLocale(locales.lessons["empty"].title, language)}
                paragraph={GetLocale(
                    locales.lessons["empty"].paragraph,
                    language
                ).replace(/\*\*([^\*]+)\*\*/, `**"${moduleID}"**`)}
            />
        );
    }

    const notice = <ShowcaseNotice text={course["showcase-notice"]} />;
    const index = Number(lessonID ?? 0) - 1;
    const onComplete = () =>
        Run(async () => {
            await CompleteLesson(courseID, moduleID, lessonID);
            const next = Number(lessonID) + 1;
            if (next <= (module?.["lesson-count"] ?? next)) {
                Navigate(
                    DISCOVER_ROUTES.base.routes.lessonID.MapVariables({
                        courseID,
                        moduleID,
                        lessonID: String(next),
                    })
                );
            }
        });
    const goesToExam =
        lessons?.[Number(lessonID)]?.type == LessonTypeEnum.examination;

    const prompt =
        enrollment == null && module != null ? (
            <EnrollmentPrompt courseID={courseID} message="join-lesson" />
        ) : undefined;

    const enrollment_: LessonButtonProps["enrollment"] =
        enrollment == null
            ? "unenrolled"
            : moduleEnrollment == null
              ? "unenrolled"
              : index < moduleEnrollment["finished-lessons"]
                ? "passed"
                : index > moduleEnrollment["finished-lessons"]
                  ? "unenrolled"
                  : "enrolled";

    return (
        <Flexbox
            data-lesson-page
            className="grow"
            gap="8"
            variant="main"
            direction={isScreenSize["max-xl"] ? "column-reverse" : "row"}
        >
            <Title>{lesson.title}</Title>

            <LessonDropView
                className={twJoin(
                    "border-background-darker rounded-2xl border-2 xl:max-h-[calc(100dvh-var(--spacing-page)*2-var(--spacing)*16)] xl:min-w-[32rem] xl:max-w-[32rem] xl:overflow-y-auto xl:overflow-x-hidden",
                    isDarkThemed
                        ? "bg-background-normal/50"
                        : "bg-background-dark/50"
                )}
                orientation={
                    isScreenSize["max-sm"] || isScreenSize.xl
                        ? "portrait"
                        : "landscape"
                }
            />

            {(() => {
                switch (lesson.type) {
                    case LessonTypeEnum.video:
                        return (
                            <VideoLesson
                                key={lesson.id}
                                onComplete={onComplete}
                                lesson={lesson}
                                enrollment={enrollment_}
                                goesToExam={goesToExam}
                            />
                        );
                    case LessonTypeEnum.reading:
                        return (
                            <ReadingLesson
                                prompt={prompt}
                                notice={notice}
                                key={lesson.id}
                                onComplete={onComplete}
                                lesson={lesson}
                                enrollment={enrollment_}
                                goesToExam={goesToExam}
                            />
                        );
                    case LessonTypeEnum.examination:
                        return (
                            <ExaminationLesson
                                prompt={prompt}
                                notice={notice}
                                key={`${lesson.id}:${examinationInformation?.["finishes-at"] ?? ""}:${examinationInformation?.finalized ?? false}${examinationInformation?.["check-my-answers"] ?? false}`}
                                lesson={lesson}
                                enrollment={enrollment_}
                                {...{ courseID, moduleID, lessonID }}
                            />
                        );
                }
            })()}
        </Flexbox>
    );
};
