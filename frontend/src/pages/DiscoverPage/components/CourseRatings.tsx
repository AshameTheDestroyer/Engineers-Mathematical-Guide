import { FC, useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { queryClient, useMain } from "@/contexts";
import { Icon } from "@/components/Icon/Icon";
import { Locale } from "@/components/Locale/Locale";
import { Button } from "@/components/Button/Button";
import { Rating } from "@/components/Rating/Rating";
import { Flexbox } from "@/components/Flexbox/Flexbox";
import { ErrorMessage } from "@/services/Admin";
import { GET_COURSES_KEY } from "@/services/Courses/useGetCourses";
import { GET_COURSE_BY_ID_KEY } from "@/services/Courses/useGetCourseByID";
import { useLocalization } from "@/components/LocalizationProvider/LocalizationProvider";
import {
    FetchCourseRatings,
    RemoveCourseRating,
    SaveCourseRating,
} from "@/services/Backend";

import star_icon from "@icons/star.svg";
import star_outlined_icon from "@icons/star_outlined.svg";
import locales from "@localization/course_rating.json";

export const CourseRatings: FC<{ courseID: string }> = ({ courseID }) => {
    const { myUser } = useMain();
    const { language, GetLocale } = useLocalization();
    const queryKey = ["get-course-ratings", courseID, myUser?.username];
    const { data: ratings } = useQuery({
        queryKey,
        queryFn: () => FetchCourseRatings(courseID),
    });
    const mine = ratings?.find((rating) => rating.isMine);
    const [value, setValue] = useState(0);
    const [feedback, setFeedback] = useState("");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string>();

    useEffect(() => {
        setValue(mine?.rating ?? 0);
        setFeedback(mine?.feedback ?? "");
    }, [mine?.id, mine?.rating, mine?.feedback]);

    async function Run(action: () => Promise<void>) {
        setBusy(true);
        setError(undefined);
        try {
            await action();
            await Promise.all([
                queryClient.invalidateQueries({ queryKey }),
                queryClient.invalidateQueries({
                    queryKey: [GET_COURSE_BY_ID_KEY],
                }),
                queryClient.invalidateQueries({ queryKey: [GET_COURSES_KEY] }),
            ]);
        } catch (e) {
            setError(ErrorMessage(e));
        } finally {
            setBusy(false);
        }
    }

    return (
        <Flexbox direction="column" gap="4">
            <Locale className="text-lg font-bold" variant="h2">
                {locales.title}
            </Locale>
            {myUser != null && (
                <form
                    className="border-background-dark flex flex-col gap-3 rounded-2xl border-2 p-4"
                    onSubmit={(e) => {
                        e.preventDefault();
                        if (value > 0) {
                            Run(() =>
                                SaveCourseRating(
                                    courseID,
                                    mine?.id,
                                    value,
                                    feedback.trim()
                                )
                            );
                        }
                    }}
                >
                    <div className="flex flex-wrap items-center gap-3">
                        <Locale variant="p">{locales.yours}</Locale>
                        <div className="flex">
                            {[1, 2, 3, 4, 5].map((star) => (
                                <button
                                    key={star}
                                    type="button"
                                    className="cursor-pointer"
                                    aria-label={GetLocale(
                                        locales.star,
                                        language
                                    ).replace("#n", String(star))}
                                    aria-pressed={value == star}
                                    onClick={() => setValue(star)}
                                >
                                    <Icon
                                        className="text-vibrant-yellow-normal"
                                        width={28}
                                        height={28}
                                        source={
                                            star <= value
                                                ? star_icon
                                                : star_outlined_icon
                                        }
                                    />
                                </button>
                            ))}
                        </div>
                    </div>
                    <textarea
                        id="input-course-feedback"
                        className="border-tertiary-light-active w-full rounded-xl border-2 bg-transparent px-4 py-2"
                        rows={2}
                        maxLength={1000}
                        placeholder={GetLocale(locales.feedback, language)}
                        aria-label={GetLocale(locales.feedback, language)}
                        value={feedback}
                        onChange={(e) => setFeedback(e.target.value)}
                    />
                    {error && (
                        <p role="alert" className="text-vibrant-red-normal">
                            {error}
                        </p>
                    )}
                    <div className="flex flex-wrap gap-3">
                        <Button
                            type="submit"
                            variant="primary"
                            disabled={busy || value == 0}
                        >
                            {GetLocale(
                                mine ? locales.update : locales.submit,
                                language
                            )}
                        </Button>
                        {mine && (
                            <Button
                                variant="error"
                                disabled={busy}
                                onClick={() =>
                                    Run(() => RemoveCourseRating(mine.id))
                                }
                            >
                                {GetLocale(locales.remove, language)}
                            </Button>
                        )}
                    </div>
                </form>
            )}
            {ratings?.map((rating) => (
                <div key={rating.id} className="flex flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-3">
                        <span className="font-bold">{rating.name}</span>
                        <Rating
                            value={rating.rating}
                            withoutNumber
                            iconProps={{ width: 18, height: 18 }}
                        />
                    </div>
                    {rating.feedback && <p dir="auto">{rating.feedback}</p>}
                </div>
            ))}
        </Flexbox>
    );
};
