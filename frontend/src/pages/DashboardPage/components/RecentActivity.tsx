import { FC } from "react";
import { useQuery } from "@tanstack/react-query";
import { Locale } from "@/components/Locale/Locale";
import { FetchRecentActivity } from "@/services/Backend";
import { useLocalization } from "@/components/LocalizationProvider/LocalizationProvider";

import locales from "@localization/recent_activity.json";

export const RecentActivity: FC = () => {
    const { language, GetLocale } = useLocalization();
    const { data } = useQuery({
        queryKey: ["get-recent-activity"],
        queryFn: FetchRecentActivity,
        staleTime: 0,
    });
    const format = new Intl.DateTimeFormat(language == "ar" ? "ar" : "en-US", {
        dateStyle: "medium",
        timeStyle: "short",
    });

    return (
        <section
            aria-label={GetLocale(locales.title, language)}
            className="border-background-darker bg-background-light/50 flex flex-col gap-3 rounded-2xl border-2 p-4"
        >
            <Locale variant="h2" className="text-xl font-bold">
                {locales.title}
            </Locale>
            {data?.length == 0 && <Locale variant="p">{locales.empty}</Locale>}
            <ul className="flex max-h-56 flex-col gap-2 overflow-y-auto">
                {data?.map((activity) => (
                    <li
                        key={activity.id}
                        className="border-background-dark flex flex-wrap items-center gap-x-3 gap-y-1 border-b pb-2 last:border-b-0"
                    >
                        <span className="grow">
                            <strong>{activity.name}</strong>{" "}
                            {activity.chapter ? (
                                <>
                                    {GetLocale(locales.passed, language)}{" "}
                                    <strong>{activity.chapter}</strong>
                                    {activity.course && ` (${activity.course})`}
                                </>
                            ) : (
                                GetLocale(locales.active, language)
                            )}
                        </span>
                        {activity.xp > 0 && (
                            <span className="text-vibrant-green-normal font-bold">
                                +{activity.xp} {GetLocale(locales.xp, language)}
                            </span>
                        )}
                        <time className="opacity-75" dateTime={activity.date}>
                            {format.format(new Date(activity.date))}
                        </time>
                    </li>
                ))}
            </ul>
        </section>
    );
};
