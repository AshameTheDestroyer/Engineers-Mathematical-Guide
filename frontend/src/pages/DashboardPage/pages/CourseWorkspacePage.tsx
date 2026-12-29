import { FC } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { Button } from "@/components/Button/Button";
import { CourseContentEditor } from "../components/CourseContentEditor";
import { CourseStatistics } from "../components/CourseStatistics";
import { useGetCourseByID } from "@/services/Courses/useGetCourseByID";
import { useLocalization } from "@/components/LocalizationProvider/LocalizationProvider";

export const CourseWorkspacePage: FC = () => {
    const { courseID } = useParams();
    const [params, setParams] = useSearchParams();
    const { language } = useLocalization();
    const tab = params.get("tab") ?? "content";
    const { data: course } = useGetCourseByID(courseID, { usesSuspense: true });
    const tabs = [
        ["details", language == "ar" ? "التفاصيل" : "Details"],
        ["content", language == "ar" ? "المحتوى" : "Content"],
        ["statistics", language == "ar" ? "الإحصاءات" : "Statistics"],
    ] as const;

    if (courseID == null || course == null) {
        return <p>{language == "ar" ? "المقرر غير موجود." : "Course not found."}</p>;
    }

    return (
        <div className="flex flex-col gap-4">
            <Link className="font-bold underline" to="/dashboard/courses">{language == "ar" ? "المقررات" : "Courses"}</Link>
            <h1 className="text-2xl font-bold" dir="auto">{course.title}</h1>
            <div className="flex flex-wrap gap-2">
                {tabs.map(([key, label]) => (
                    <Button key={key} variant={tab == key ? "primary" : "default"} onClick={() => setParams({ tab: key })}>{label}</Button>
                ))}
            </div>
            {tab == "details" && (
                <section className="flex flex-col gap-2">
                    <p dir="auto">{course.description}</p>
                    <p>{course.locked ? (language == "ar" ? "مسودة" : "Draft") : (language == "ar" ? "منشور" : "Published")}</p>
                    <p>{course["enrollment-count"]} {language == "ar" ? "طالب مسجّل" : "enrolled students"}</p>
                </section>
            )}
            {tab == "content" && <CourseContentEditor courseID={courseID} />}
            {tab == "statistics" && <CourseStatistics courseID={courseID} />}
        </div>
    );
};
