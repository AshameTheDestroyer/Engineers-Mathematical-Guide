import { FC } from "react";
import { useMain } from "@/contexts";
import { Link, useParams } from "react-router-dom";
import { DISCOVER_ROUTES } from "@/routes/discover.routes";
import { useGetLessons } from "@/services/Lessons/useGetLessons";
import { useGetCourseByID } from "@/services/Courses/useGetCourseByID";
import { useGetModulesByIDs } from "@/services/Modules/useGetModulesByIDs";
import { useGetEnrollmentByID } from "@/services/Enrollments/useGetEnrollmentByID";
import { LessonTypeEnum } from "@/schemas/LessonSchema";
import { useLocalization } from "@/components/LocalizationProvider/LocalizationProvider";

export const LessonOutline: FC<{ className?: string }> = ({ className }) => {
    const { myUser } = useMain();
    const { language } = useLocalization();
    const { courseID, moduleID, lessonID } = useParams();
    const { data: course } = useGetCourseByID(courseID, { usesSuspense: false });
    const { data: modules } = useGetModulesByIDs(course?.modules ?? [], { usesSuspense: false });
    const lessonsQuery = useGetLessons(courseID, moduleID, { usesSuspense: false });
    const lessons = lessonsQuery.data;
    const { data: enrollment } = useGetEnrollmentByID(courseID, myUser?.username, {
        usesSuspense: false,
        enabled: courseID != null && myUser != null,
    });
    const progress = enrollment?.progress.find((item) => item.module == moduleID);
    const current = Number(lessonID);

    return (
        <aside className={className} data-outline>
            <h2 className="mb-2 text-base font-bold">{language == "ar" ? "المحتوى" : "Outline"}</h2>
            {lessonsQuery.isError && (
                <button type="button" className="font-bold underline" onClick={() => lessonsQuery.refetch()}>{language == "ar" ? "إعادة المحاولة" : "Retry"}</button>
            )}
            <ol className="flex flex-col gap-1">
                {(lessons ?? []).map((lesson, i) => {
                    const number = i + 1;
                    const done = progress != null && number <= progress["finished-lessons"];
                    const state = number == current ? "current" : done ? "done" : "upcoming";
                    return (
                        <li key={lesson.id}>
                            <Link
                                aria-current={state == "current" ? "page" : undefined}
                                className={"block rounded-lg px-2 py-1 text-sm " + (state == "current" ? "bg-primary-normal font-bold text-white" : "hover:bg-background-dark")}
                                to={DISCOVER_ROUTES.base.routes.lessonID.MapVariables({ courseID: courseID!, moduleID: moduleID!, lessonID: String(number) })}
                            >
                                {state == "done" ? "✓ " : ""}
                                {lesson.type == LessonTypeEnum.examination ? lesson.title : `${number}. ${lesson.title}`}
                            </Link>
                        </li>
                    );
                })}
            </ol>
            <h3 className="mt-4 mb-1 text-sm font-bold">{language == "ar" ? "الوحدات" : "Modules"}</h3>
            <ul className="flex flex-col gap-1">
                {(modules ?? []).map((module) => (
                    <li key={module.id}>
                        <Link
                            className="text-sm underline"
                            to={`${DISCOVER_ROUTES.base.routes.courseID.MapVariable(courseID!)}?module=${encodeURIComponent(module.id)}`}
                        >
                            {module.title}
                        </Link>
                    </li>
                ))}
            </ul>
        </aside>
    );
};
