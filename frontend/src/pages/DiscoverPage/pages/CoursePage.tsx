import { FC, useState } from "react";
import { useMain } from "@/contexts";
import { RefreshUserData } from "@/contexts";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Title } from "@/components/Title/Title";
import { Button } from "@/components/Button/Button";
import { Flexbox } from "@/components/Flexbox/Flexbox";
import { Typography } from "@/components/Typography/Typography";
import { DISCOVER_ROUTES } from "@/routes/discover.routes";
import { ShowcaseNotice } from "../components/ShowcaseNotice";
import { EnrollmentPrompt } from "../components/EnrollmentPrompt";
import { CourseRatings } from "../components/CourseRatings";
import { useGetCourseByID } from "@/services/Courses/useGetCourseByID";
import { useGetModulesByIDs } from "@/services/Modules/useGetModulesByIDs";
import { useGetEnrollmentByID } from "@/services/Enrollments/useGetEnrollmentByID";
import { useGetLessons } from "@/services/Lessons/useGetLessons";
import { EnrollInCourse, ToggleBookmark, ToggleEnrollment } from "@/services/Backend";
import { UnlockedBy } from "../components/LockedModule";
import { useLocalization } from "@/components/LocalizationProvider/LocalizationProvider";
import { SearchResultDisplay } from "@/components/SearchResultDisplay/SearchResultDisplay";
import { Image } from "@/components/Image/Image";
import { LessonTypeEnum } from "@/schemas/LessonSchema";

import locales from "@localization/courses_page.json";
import shell from "@localization/shell.json";

const ModuleLessons: FC<{ courseID: string; moduleID: string; locked: boolean }> = ({ courseID, moduleID, locked }) => {
    const { data: lessons } = useGetLessons(courseID, moduleID, { usesSuspense: true, enabled: !locked });
    if (locked) return null;
    return (
        <ol className="mt-2 flex flex-col gap-1 ps-4">
            {(lessons ?? []).map((lesson, i) => (
                <li key={lesson.id}>
                    <Link className="underline" to={DISCOVER_ROUTES.base.routes.lessonID.MapVariables({ courseID, moduleID, lessonID: String(i + 1) })}>
                        {lesson.type == LessonTypeEnum.examination ? lesson.title : `${i + 1}. ${lesson.title}`}
                    </Link>
                </li>
            ))}
        </ol>
    );
};

export const CoursePage: FC = () => {
    const Navigate = useNavigate();
    const { language, GetLocale } = useLocalization();
    const { courseID } = useParams();
    const [params] = useSearchParams();
    const { myUser } = useMain();
    const { data: course } = useGetCourseByID(courseID, { usesSuspense: true });
    const { data: modules } = useGetModulesByIDs(course?.modules ?? [], { usesSuspense: true });
    const { data: enrollment } = useGetEnrollmentByID(courseID, myUser?.username, {
        usesSuspense: true,
        enabled: courseID != null && myUser != null,
    });
    const [open, setOpen] = useState<string | undefined>(params.get("module") ?? undefined);
    const [menu, setMenu] = useState(false);
    const [busy, setBusy] = useState(false);

    if (course == null || courseID == null) {
        return (
            <SearchResultDisplay
                className="grow"
                iconType="empty"
                title={language == "ar" ? "المقرر غير موجود" : "Course not found"}
                paragraph={language == "ar" ? "هذا المقرر غير موجود أو غير متاح." : "This course does not exist or is not available."}
                buttons={<Button link={DISCOVER_ROUTES.base.routes.courses.absolute}>{GetLocale(shell.courses, language)}</Button>}
            />
        );
    }

    const enrolled = myUser?.["enrolled-courses"].includes(course.id) == true;
    const finished = myUser?.["finished-courses"].includes(course.id) == true;
    const bookmarked = myUser?.["bookmarked-courses"].includes(course.id) == true;
    const currentModule = modules.find((module) => module.id == enrollment?.current) ?? modules[0];
    const progress = enrollment?.progress.find((item) => item.module == currentModule?.id);
    const nextLesson = Math.min((progress?.["finished-lessons"] ?? 0) + 1, currentModule?.["lesson-count"] ?? 1);
    const continueHref = currentModule == null ? undefined : DISCOVER_ROUTES.base.routes.lessonID.MapVariables({
        courseID: course.id,
        moduleID: currentModule.id,
        lessonID: String(finished ? currentModule["lesson-count"] : nextLesson),
    });
    const done = (enrollment?.progress ?? []).reduce((sum, item) => sum + item["finished-lessons"], 0);
    const total = modules.reduce((sum, module) => sum + module["lesson-count"], 0);

    async function Enroll() {
        setBusy(true);
        try {
            await EnrollInCourse(course!.id);
            await RefreshUserData();
            const first = modules[0];
            if (first != null) {
                Navigate(DISCOVER_ROUTES.base.routes.lessonID.MapVariables({ courseID: course!.id, moduleID: first.id, lessonID: "1" }));
            }
        } finally {
            setBusy(false);
        }
    }

    return (
        <Flexbox className="mx-auto w-full max-w-4xl" variant="main" direction="column" gap="5">
            <Title>{course.title}</Title>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
                {course.image != null && (
                    <Image className="h-36 w-full shrink-0 overflow-hidden rounded-2xl sm:w-56 [&>img]:h-full [&>img]:w-full [&>img]:object-cover" source={course.image} alternative={course.title} />
                )}
                <div className="flex min-w-0 grow flex-col gap-3">
                    <Typography className="text-2xl font-bold" variant="h1" dir="auto">{course.title}</Typography>
                    <Typography variant="p" dir="auto">{course.description}</Typography>
                    {enrolled && <p>{language == "ar" ? `أُنجز ${done} من ${total} من الدروس` : `${done} of ${total} lessons done`}</p>}
                    <div className="flex flex-wrap items-center gap-2">
                        {myUser == null ? (
                            <EnrollmentPrompt courseID={course.id} message="join-course" />
                        ) : finished ? (
                            <Button variant="primary" link={continueHref}>{language == "ar" ? "مراجعة" : "Review"}</Button>
                        ) : enrolled ? (
                            <Button variant="primary" link={continueHref}>{language == "ar" ? "تابع" : "Continue"}</Button>
                        ) : (
                            <Button variant="primary" disabled={busy || course.locked} onClick={Enroll}>{language == "ar" ? "سجّل في المقرر" : "Enroll"}</Button>
                        )}
                        {myUser != null && (
                            <Button onClick={() => ToggleBookmark(course.id).then(() => RefreshUserData())}>
                                {bookmarked ? (language == "ar" ? "إزالة من المحفوظات" : "Remove bookmark") : (language == "ar" ? "حفظ المقرر" : "Bookmark")}
                            </Button>
                        )}
                        {enrolled && !finished && (
                            <div className="relative">
                                <Button aria-label={language == "ar" ? "المزيد" : "More"} onClick={() => setMenu((value) => !value)}>{language == "ar" ? "المزيد" : "More"}</Button>
                                {menu && (
                                    <div className="bg-background-light absolute z-30 mt-1 rounded-xl border-2 p-2 shadow">
                                        <Button
                                            variant="error"
                                            onClick={async () => {
                                                if (!window.confirm(language == "ar" ? "هل تريد مغادرة هذا المقرر؟" : "Leave this course?")) return;
                                                await ToggleEnrollment(course.id);
                                                await RefreshUserData();
                                                setMenu(false);
                                            }}
                                        >
                                            {GetLocale(locales.profile.buttons.deroll, language)}
                                        </Button>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            </div>
            <ShowcaseNotice text={course["showcase-notice"]} />
            <section className="flex flex-col gap-3">
                <h2 className="text-lg font-bold">{GetLocale(locales.profile.modules, language)}</h2>
                {modules.map((module) => {
                    const lockedBy = UnlockedBy(course.modules, module.id, enrollment ?? null);
                    const locked = lockedBy != null;
                    const item = enrollment?.progress.find((entry) => entry.module == module.id);
                    const expanded = open == module.id;
                    return (
                        <article key={module.id} className="border-background-darker rounded-2xl border-2 p-4">
                            <button
                                type="button"
                                className="flex w-full items-center justify-between gap-3 text-start font-bold"
                                aria-expanded={expanded}
                                onClick={() => setOpen(expanded ? undefined : module.id)}
                            >
                                <span dir="auto">{module.title}</span>
                                <span className="text-sm font-normal" dir="ltr">
                                    {locked
                                        ? (language == "ar" ? "مقفلة" : "Locked")
                                        : item == null
                                          ? `${module["lesson-count"]} ${language == "ar" ? "دروس" : "lessons"}`
                                          : `${item["finished-lessons"]} / ${module["lesson-count"]}`}
                                </span>
                            </button>
                            {expanded && locked && (
                                <p className="mt-2">
                                    {language == "ar"
                                        ? `اجتز امتحان ${modules.find((entry) => entry.id == lockedBy)?.title ?? ""} لفتح هذه الوحدة.`
                                        : `Pass the ${modules.find((entry) => entry.id == lockedBy)?.title ?? ""} exam to unlock this module.`}
                                    {continueHref != null && (
                                        <> <Link className="font-bold underline" to={continueHref}>{language == "ar" ? "اذهب إلى خطوتك الحالية" : "Go to my current step"}</Link></>
                                    )}
                                </p>
                            )}
                            {expanded && !locked && <ModuleLessons courseID={course.id} moduleID={module.id} locked={false} />}
                        </article>
                    );
                })}
            </section>
            {course.tags.length > 0 && (
                <div className="flex flex-wrap gap-2">
                    {course.tags.map((tag) => (
                        <Link key={tag} className="bg-background-dark rounded-full px-3 py-1" to={`${DISCOVER_ROUTES.base.routes.courses.absolute}?query=${encodeURIComponent(tag)}`}>
                            {tag.replaceAll("-", " ")}
                        </Link>
                    ))}
                </div>
            )}
            <CourseRatings courseID={course.id} />
        </Flexbox>
    );
};
