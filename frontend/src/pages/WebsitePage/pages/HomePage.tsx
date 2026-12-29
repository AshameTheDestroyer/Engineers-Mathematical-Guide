import { FC, useEffect, useState } from "react";
import { useMain } from "@/contexts";
import { Link } from "react-router-dom";
import { Button } from "@/components/Button/Button";
import { Flexbox } from "@/components/Flexbox/Flexbox";
import { Typography } from "@/components/Typography/Typography";
import { DISCOVER_ROUTES } from "@/routes/discover.routes";
import { useLocalization } from "@/components/LocalizationProvider/LocalizationProvider";
import {
    FetchCourse,
    FetchCourses,
    FetchEnrollment,
    FetchLessons,
    FetchModules,
} from "@/services/Backend";
import { CourseCard } from "@/pages/DiscoverPage/components/CourseCard";
import { useGetCoursesByIDs } from "@/services/Courses/useGetCoursesByIDs";

import locales from "@localization/home_page.json";

type Step = {
    courseID: string;
    courseTitle: string;
    lessonTitle: string;
    href: string;
    finished: boolean;
    done: number;
    total: number;
};

async function NextStep(courseID: string, username: string): Promise<Step | undefined> {
    const course = await FetchCourse(courseID);
    if (course == null) return undefined;
    const modules = await FetchModules(course.modules ?? []);
    if (modules.length == 0) return undefined;
    const enrollment = await FetchEnrollment(courseID, username);
    const finished = enrollment == null ? undefined : modules.find((module) => module.id == enrollment.current) == null && enrollment.current == null;
    const current = modules.find((module) => module.id == enrollment?.current) ?? modules[modules.length - 1];
    const lessons = await FetchLessons(courseID, current.id);
    const progress = enrollment?.progress.find((item) => item.module == current.id);
    const doneLessons = progress?.["finished-lessons"] ?? 0;
    const index = finished ? Math.max(0, lessons.length - 1) : Math.min(doneLessons, Math.max(0, lessons.length - 1));
    const lesson = lessons[index];
    if (lesson == null) return undefined;
    const total = modules.reduce((sum, module) => sum + (module["lesson-count"] ?? 0), 0);
    const done = (enrollment?.progress ?? []).reduce((sum, item) => sum + item["finished-lessons"], 0);
    return {
        courseID,
        courseTitle: course.title,
        lessonTitle: lesson.title,
        finished: finished == true,
        done,
        total: Math.max(total, 1),
        href: DISCOVER_ROUTES.base.routes.lessonID.MapVariables({
            courseID,
            moduleID: current.id,
            lessonID: String(lessons.indexOf(lesson) + 1),
        }),
    };
}

export const HomePage: FC = () => {
    const { myUser } = useMain();
    const { language, GetLocale } = useLocalization();
    const [featured, setFeatured] = useState<Awaited<ReturnType<typeof FetchCourses>>[number]>();
    const [step, setStep] = useState<Step>();
    const [others, setOthers] = useState<string[]>([]);
    const [catalog, setCatalog] = useState<Awaited<ReturnType<typeof FetchCourses>>>([]);

    useEffect(() => {
        let active = true;
        (async () => {
            const courses = (await FetchCourses()).filter((course) => !course.locked);
            if (!active) return;
            setCatalog(courses);
            setFeatured(courses[0]);
            if (myUser == null) return;
            const enrolled = myUser["enrolled-courses"].filter((id) => !myUser["finished-courses"].includes(id));
            const first = enrolled[0];
            if (first != null) {
                const next = await NextStep(first, myUser.username);
                if (active) {
                    setStep(next);
                    setOthers(enrolled.slice(1));
                }
            } else if (active) {
                setStep(undefined);
                setOthers([]);
            }
        })().catch(console.error);
        return () => { active = false; };
    }, [myUser, language]);

    const bookmarks = useGetCoursesByIDs(myUser?.["bookmarked-courses"] ?? [], { queryKey: ["home-bookmarks"], enabled: myUser != null });
    const otherCourses = useGetCoursesByIDs(others, { queryKey: ["home-others"], enabled: others.length > 0 });

    if (myUser == null) {
        return (
            <Flexbox className="mx-auto w-full max-w-3xl" direction="column" gap="6">
                <Typography className="text-2xl font-bold" variant="h1">Mathware</Typography>
                <Typography variant="p">{GetLocale(locales.pitch, language)}</Typography>
                {featured != null && (
                    <Button className="self-start" variant="primary" link={DISCOVER_ROUTES.base.routes.courseID.MapVariable(featured.id)}>
                        {GetLocale(locales.start, language)}
                    </Button>
                )}
                {featured != null && <CourseCard course={featured} />}
            </Flexbox>
        );
    }

    return (
        <Flexbox className="mx-auto w-full max-w-3xl" direction="column" gap="6">
            <Typography className="text-2xl font-bold" variant="h1">{GetLocale(locales.home, language)}</Typography>
            {step != null ? (
                <section className="border-background-darker flex flex-col gap-3 rounded-2xl border-2 p-5" data-continue>
                    <Typography className="text-lg font-bold" variant="h2">{GetLocale(locales.continue, language)}</Typography>
                    <p className="font-bold" dir="auto">{step.courseTitle}</p>
                    <p dir="auto">{step.finished ? GetLocale(locales.finished, language) : step.lessonTitle}</p>
                    <p>{GetLocale(locales.progress, language).replace("{done}", String(step.done)).replace("{total}", String(step.total))}</p>
                    <Button className="self-start" variant="primary" link={step.href}>
                        {step.finished ? GetLocale(locales.reread, language) : GetLocale(locales.continue, language)}
                    </Button>
                </section>
            ) : (
                <section className="flex flex-col gap-3">
                    <p>{GetLocale(locales.nothing, language)}</p>
                    <div className="grid gap-4 sm:grid-cols-2">
                        {catalog.slice(0, 4).map((course) => <CourseCard key={course.id} course={course} />)}
                    </div>
                    <Link className="font-bold underline" to={DISCOVER_ROUTES.base.routes.courses.absolute}>{GetLocale(locales.catalog, language)}</Link>
                </section>
            )}
            {(otherCourses.data?.length ?? 0) > 0 && (
                <section className="flex flex-col gap-3">
                    <h2 className="text-lg font-bold">{GetLocale(locales.other, language)}</h2>
                    <div className="grid gap-4 sm:grid-cols-2">
                        {otherCourses.data!.map((course) => <CourseCard key={course.id} course={course} />)}
                    </div>
                </section>
            )}
            {(bookmarks.data?.length ?? 0) > 0 && (
                <section className="flex flex-col gap-3">
                    <h2 className="text-lg font-bold">{GetLocale(locales.bookmarks, language)}</h2>
                    <div className="grid gap-4 sm:grid-cols-2">
                        {bookmarks.data!.map((course) => <CourseCard key={course.id} course={course} />)}
                    </div>
                </section>
            )}
        </Flexbox>
    );
};
