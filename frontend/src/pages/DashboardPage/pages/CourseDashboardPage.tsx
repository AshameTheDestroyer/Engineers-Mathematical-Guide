import { FC, useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/Button/Button";
import { Flexbox } from "@/components/Flexbox/Flexbox";
import { SearchHeader } from "@/components/SearchHeader";
import { useSchematicSearch } from "@/hooks/useSchematicSearch";
import { useGetCourses } from "@/services/Courses/useGetCourses";
import { useLocalization } from "@/components/LocalizationProvider/LocalizationProvider";
import { useAdminControls } from "../components/AdminEditor";
import { CourseResource } from "../components/AdminResources";
import { RecentActivity } from "../components/RecentActivity";

import locales from "@localization/course_dashboard_page.json";

export const CourseDashboardPage: FC = () => {
    const { language, GetLocale } = useLocalization();
    const { searchQuery, setSearchQuery, debouncedSearchQuery } = useSchematicSearch();
    const coursesQuery = useGetCourses(debouncedSearchQuery);
    const [menu, setMenu] = useState<string>();
    const admin = useAdminControls(CourseResource);

    return (
        <Flexbox className="grow" variant="main" direction="column" gap="6">
            <SearchHeader
                buttons={admin.createButton}
                searchQuery={searchQuery}
                setSearchQuery={setSearchQuery}
                title={GetLocale(locales.title, language)}
                inputLabel={GetLocale(locales.inputs.search.label, language)}
            />
            <ul className="flex flex-col gap-3">
                {(coursesQuery.data ?? []).map((course) => (
                    <li key={course.id} className="border-background-darker flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 p-4">
                        <div className="min-w-0">
                            <Link className="text-lg font-bold underline" dir="auto" to={`/dashboard/courses/${course.id}?tab=content`}>{course.title}</Link>
                            <p>{course.locked ? (language == "ar" ? "مسودة" : "Draft") : (language == "ar" ? "منشور" : "Published")} · {course["enrollment-count"]} {language == "ar" ? "مسجّل" : "enrolled"}</p>
                        </div>
                        <div className="flex gap-2">
                            <Button link={`/dashboard/courses/${course.id}?tab=content`}>{language == "ar" ? "فتح" : "Open"}</Button>
                            <Button aria-label={language == "ar" ? "المزيد" : "More"} onClick={() => setMenu(menu == course.id ? undefined : course.id)}>{language == "ar" ? "المزيد" : "More"}</Button>
                            {menu == course.id && admin.actions.Render({ ...course, published: !course.locked } as never)}
                        </div>
                    </li>
                ))}
            </ul>
            {coursesQuery.data?.length == 0 && <p>{language == "ar" ? "لا توجد مقررات بعد." : "No courses yet."}</p>}
            <RecentActivity />
            {admin.modal}
        </Flexbox>
    );
};
