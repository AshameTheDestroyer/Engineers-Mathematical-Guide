import { FC, useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { Button } from "@/components/Button/Button";
import { CourseContentEditor } from "../components/CourseContentEditor";
import { CourseStatistics } from "../components/CourseStatistics";
import { AdminForm, ConfirmLeave, useAdminLocale } from "../components/AdminEditor";
import { CourseResource } from "../components/AdminResources";
import { AdminGet, AdminRecord, ErrorMessage, ToBilingual } from "@/services/Admin";
import { useLocalization } from "@/components/LocalizationProvider/LocalizationProvider";

export const CourseWorkspacePage: FC = () => {
    const { courseID } = useParams();
    const [params, setParams] = useSearchParams();
    const { language } = useLocalization();
    const T = useAdminLocale();
    const tab = params.get("tab") ?? "content";
    const [course, setCourse] = useState<AdminRecord>();
    const [error, setError] = useState<string>();

    useEffect(() => {
        if (courseID == null) return;
        AdminGet(`/courses/${courseID}`).then(setCourse).catch((e) => setError(ErrorMessage(e)));
    }, [courseID, tab]);

    if (courseID == null) return <p>{language == "ar" ? "المقرر غير موجود." : "Course not found."}</p>;
    if (error) return <p role="alert">{error}</p>;

    const title = course ? (ToBilingual(course.title)[language == "ar" ? "ar" : "en"] || ToBilingual(course.title).en) : "";
    const tabs = [
        ["details", language == "ar" ? "التفاصيل" : "Details"],
        ["content", language == "ar" ? "المحتوى" : "Content"],
        ["statistics", language == "ar" ? "الإحصاءات" : "Statistics"],
    ] as const;

    const OpenTab = (next: string) => {
        if (!ConfirmLeave(T("unsaved"))) return;
        setParams({ tab: next });
    };

    return (
        <div className="flex flex-col gap-4">
            <Link className="font-bold underline" to="/dashboard/courses">{language == "ar" ? "المقررات" : "Courses"}</Link>
            <h1 className="text-2xl font-bold" dir="auto">{title}</h1>
            <div className="flex flex-wrap gap-2">
                {tabs.map(([key, label]) => (
                    <Button key={key} variant={tab == key ? "primary" : "default"} onClick={() => OpenTab(key)}>{label}</Button>
                ))}
            </div>
            {tab == "details" && (
                <AdminForm config={CourseResource} id={courseID} onDone={() => AdminGet(`/courses/${courseID}`).then(setCourse)} />
            )}
            {tab == "content" && (
                <CourseContentEditor
                    courseID={courseID}
                    moduleID={params.get("module") ?? undefined}
                    item={params.get("item") ?? undefined}
                    onOpen={(place) => {
                        const next = new URLSearchParams({ tab: "content" });
                        if (place.module) next.set("module", place.module);
                        if (place.item) next.set("item", place.item);
                        setParams(next);
                    }}
                />
            )}
            {tab == "statistics" && (
                <>
                    <h2 className="text-xl font-bold" dir="auto">{title}</h2>
                    <CourseStatistics courseID={courseID} />
                </>
            )}
        </div>
    );
};
