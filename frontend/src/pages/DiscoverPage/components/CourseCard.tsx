import { useStudyText } from "@/hooks/useStudyText";
import { EnrollmentCountLocale } from "./EnrollmentCount";
import { FC } from "react";
import { useMain } from "@/contexts";
import { useUserAction } from "@/hooks/useUserAction";
import { ToggleBookmark } from "@/services/Backend";
import { Icon } from "@/components/Icon/Icon";
import { useShadow } from "@/hooks/useShadow";
import { useNavigate } from "react-router-dom";
import { twMerge } from "tailwind-merge";
import { Image } from "@/components/Image/Image";
import { CourseDTO } from "@/schemas/CourseSchema";
import { DISCOVER_ROUTES } from "@/routes/discover.routes";
import { IconButton } from "@/components/IconButton/IconButton";
import { Typography } from "@/components/Typography/Typography";
import { ChildlessComponentProps } from "@/types/ComponentProps";
import { useLocalization } from "@/components/LocalizationProvider/LocalizationProvider";

import locked_icon from "@icons/locked.svg";
import add_bookmark_icon from "@icons/bookmark_plus.svg";
import remove_bookmark_icon from "@icons/bookmark_minus.svg";

import { Flexbox } from "@/components/Flexbox/Flexbox";

export type CourseCardProps = ChildlessComponentProps<HTMLDivElement> &
    Either<
        {
            isSkeleton?: false;
            course: CourseDTO;
        },
        {
            isSkeleton: true;
            course?: Partial<CourseDTO>;
        }
    >;

export const CourseCard: FC<CourseCardProps> = ({
    id,
    ref,
    course,
    className,
    isSkeleton,
}) => {
    const shadow = useShadow();
    const StudyText = useStudyText();
    const Navigate = useNavigate();

    const { GetLocale, language } = useLocalization();

    const { myUser } = useMain();
    const { Run } = useUserAction();
    const haveIBookmarked =
        !isSkeleton && myUser?.["bookmarked-courses"].includes(course.id);

    return (
        <div
            id={id}
            ref={ref}
            className={twMerge(
                isSkeleton
                    ? "animate-pulse"
                    : "cursor-pointer transition duration-200 [&:is(:hover,:focus-within)]:scale-105",
                "bg-background-normal text-foreground-darker relative isolate flex flex-col overflow-hidden rounded-2xl text-start",
                className
            )}
            role="region"
            style={{ boxShadow: shadow }}
            tabIndex={isSkeleton ? -1 : 0}
            aria-label={isSkeleton ? undefined : course.title}
            onClick={(_e) =>
                !isSkeleton &&
                Navigate(
                    DISCOVER_ROUTES.base.routes.courseID.MapVariable(course.id)
                )
            }
        >
            {!isSkeleton && course.image != null && (
                <Image
                    className="h-36 w-full [&>img]:h-full [&>img]:w-full [&>img]:object-cover"
                    source={course.image}
                    alternative={StudyText("image-course", course.title)}
                />
            )}
            {!isSkeleton && (
                <div className="flex flex-col gap-2 p-4">
                    <Typography className="text-lg font-bold" variant="h2" dir="auto">{course.title}</Typography>
                    <Typography variant="p" dir="auto">{course.description}</Typography>
                    <Typography variant="p">{GetLocale(EnrollmentCountLocale(course["enrollment-count"]), language)}</Typography>
                </div>
            )}
            <figure className="contents">
                {!isSkeleton && myUser != null && (
                    <Flexbox
                        className="absolute right-3 top-3 z-[1]"
                        gap="4"
                        direction="column"
                        placeItems="center"
                        placeContent="center"
                    >
                        <IconButton
                            isSquare
                            className="[&_.icon]:drop-shadow-none"
                            variant={haveIBookmarked ? "error" : "success"}
                            icon={{
                                source: haveIBookmarked
                                    ? remove_bookmark_icon
                                    : add_bookmark_icon,
                            }}
                            onClick={(e) => (
                                e.stopPropagation(),
                                Run(() => ToggleBookmark(course.id))
                            )}
                        />
                        {course.locked && (
                            <Icon
                                className="text-vibrant-red-normal stroke-vibrant-red-dark aspect-square w-[24px] [&>svg]:h-full [&>svg]:w-full"
                                thickness={32}
                                source={locked_icon}
                            />
                        )}
                    </Flexbox>
                )}
            </figure>
        </div>
    );
};
