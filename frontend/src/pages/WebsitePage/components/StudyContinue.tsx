import { RefreshUserData, useMain } from "@/contexts";
import { useNavigate } from "react-router-dom";
import { useStudyText } from "@/hooks/useStudyText";
import { FC, useEffect, useState } from "react";
import { Button } from "@/components/Button/Button";
import { Flexbox } from "@/components/Flexbox/Flexbox";
import { Typography } from "@/components/Typography/Typography";
import { DISCOVER_ROUTES } from "@/routes/discover.routes";
import {
    EnrollInCourse,
    FetchCourse,
    FetchCourses,
    FetchEnrollment,
    FetchLessons,
    FetchModules,
} from "@/services/Backend";
import { useLocalization } from "@/components/LocalizationProvider/LocalizationProvider";

import locales from "@localization/home_page.json";

export const StudyContinue: FC = () => {
    const { myUser } = useMain();
    const { language, GetLocale } = useLocalization();
    const T = useStudyText();
    const Navigate = useNavigate();
    const [isEnrolling, setIsEnrolling] = useState(false);
    const [failed, setFailed] = useState(false);
    const [next, setNext] = useState<{
        courseID: string;
        enrolled: boolean;
        courseTitle: string;
        lessonTitle: string;
        href: string;
        finished: boolean;
    }>();

    useEffect(() => {
        let cancelled = false;
        (async () => {
            const courses = await FetchCourses();
            const course = courses.find((item) => !item.locked);
            if (course == null) {
                return;
            }
            const detailed = await FetchCourse(course.id);
            const modules = await FetchModules(detailed?.modules ?? []);
            const firstModule = modules[0];
            if (detailed == null || firstModule == null) {
                return;
            }
            const enrollment =
                myUser == null
                    ? undefined
                    : await FetchEnrollment(course.id, myUser.username);
            const progress = enrollment?.progress ?? [];
            const unfinished = modules.find((module, i) => {
                const finished = progress[i]?.["finished-lessons"] ?? 0;
                return finished < module["lesson-count"];
            });
            const courseFinished = myUser != null && unfinished == null;
            const current = unfinished ?? (courseFinished ? modules[modules.length - 1] : firstModule);
            const lessons = await FetchLessons(course.id, current.id);
            const finished =
                progress.find((item) => item.module == current.id)?.[
                    "finished-lessons"
                ] ?? 0;
            const lessonIndex = courseFinished
                ? Math.max(0, lessons.length - 1)
                : Math.min(finished, Math.max(0, lessons.length - 1));
            const lesson = lessons[lessonIndex] ?? lessons[0];
            if (lesson == null || cancelled) {
                return;
            }
            const lessonNumber = lessons.indexOf(lesson) + 1;
            setNext({
                courseID: course.id,
                enrolled: enrollment != null,
                courseTitle: course.title,
                lessonTitle: lesson.title,
                finished: courseFinished,
                href:
                    myUser == null
                        ? DISCOVER_ROUTES.base.routes.courseID.MapVariable(
                              course.id
                          )
                        : DISCOVER_ROUTES.base.routes.lessonID.MapVariables({
                              courseID: course.id,
                              moduleID: current.id,
                              lessonID: String(lessonNumber),
                          }),
            });
        })().catch(console.error);
        return () => {
            cancelled = true;
        };
    }, [myUser, language]);

    if (next == null) {
        return null;
    }

    return (
        <Flexbox
            className="border-background-darker w-full rounded-2xl border-2 p-4"
            direction="column"
            gap="3"
        >
            <Typography className="text-lg font-bold" variant="h2">
                {GetLocale(locales.study.title, language)}
            </Typography>
            <Typography variant="p">
                {GetLocale(locales.study.course, language)}: {next.courseTitle}
            </Typography>
            <Typography variant="p">
                {GetLocale(
                    next.finished ? locales.study.finished : locales.study.lesson,
                    language
                )}
                : {next.lessonTitle}
            </Typography>
            {myUser != null && !next.enrolled ? (
                <>
                    <Button
                        variant="primary"
                        disabled={isEnrolling}
                        onClick={async () => {
                            setIsEnrolling(true);
                            setFailed(false);
                            try {
                                await EnrollInCourse(next.courseID);
                                await RefreshUserData();
                                Navigate(next.href);
                            } catch (error) {
                                console.error(error);
                                setFailed(true);
                            } finally {
                                setIsEnrolling(false);
                            }
                        }}
                    >
                        {T("enroll-start")}
                    </Button>
                    {failed && (
                        <p role="alert" className="text-vibrant-red-normal">
                            {T("enroll-failed")}
                        </p>
                    )}
                </>
            ) : (
            <Button link={next.href} variant="primary">
                {GetLocale(
                    myUser == null
                        ? locales.study.open
                        : next.finished
                          ? locales.study.reread
                          : locales.study.continue,
                    language
                )}
            </Button>
            )}
        </Flexbox>
    );
};
