import { useStudyText } from "@/hooks/useStudyText";
import React from "react";
import { CardSummary } from "./CardSummary";
import { useShadow } from "@/hooks/useShadow";
import { useNavigate } from "react-router-dom";
import { Image } from "@/components/Image/Image";
import { twJoin, twMerge } from "tailwind-merge";
import { Button } from "@/components/Button/Button";
import { Locale } from "@/components/Locale/Locale";
import { Flexbox } from "@/components/Flexbox/Flexbox";
import { DISCOVER_ROUTES } from "@/routes/discover.routes";
import { Typography } from "@/components/Typography/Typography";
import { ChildlessComponentProps } from "@/types/ComponentProps";
import { LearningTrackDTO } from "@/schemas/LearningTrackSchema";
import { useThemeMode } from "@/components/ThemeModeProvider/ThemeModeProvider";
import { useLocalization } from "@/components/LocalizationProvider/LocalizationProvider";

import locales from "@localization/learning_tracks_page.json";

export type LearningTrackCardProps =
    ChildlessComponentProps<HTMLButtonElement> &
        Either<
            {
                isSkeleton?: false;
                learningTrack: LearningTrackDTO;
            },
            {
                isSkeleton: true;
                learningTrack?: Partial<LearningTrackDTO>;
            }
        >;

export const LearningTrackCard: React.FC<LearningTrackCardProps> = ({
    id,
    ref,
    className,
    isSkeleton,
    learningTrack,
}) => {
    const shadow = useShadow();
    const StudyText = useStudyText();
    const Navigate = useNavigate();

    const { isDarkThemed } = useThemeMode();
    const { GetLocale, language, direction } = useLocalization();

    return (
        <Flexbox
            id={id}
            ref={ref}
            className={twMerge(
                isSkeleton && "animate-pulse",
                "border-background-darker relative place-self-stretch rounded-lg border-2 p-4 max-lg:flex-col lg:h-64",
                isDarkThemed
                    ? "bg-background-normal/50"
                    : "bg-background-dark/50",
                className
            )}
            gap="4"
            style={{ boxShadow: shadow }}
        >
            <div
                className={twJoin(
                    !isSkeleton &&
                        "[:is(:hover,:focus-within)]:scale-105 cursor-pointer transition duration-200",
                    "max-lg:mb-4 max-lg:h-64 lg:aspect-square"
                )}
                tabIndex={0}
                onClick={(_e) =>
                    !isSkeleton &&
                    Navigate(
                        DISCOVER_ROUTES.base.routes.learningTrackID.MapVariable(
                            learningTrack.id
                        )
                    )
                }
            >
                <Image
                    className="border-background-darker h-full rounded-lg border-2 [&>img]:h-full [&>img]:w-full [&>img]:object-cover"
                    hideNotFoundIcon
                    source={learningTrack?.image}
                    alternative={
                        learningTrack != null
                            ? StudyText("image-track", learningTrack.title)
                            : ""
                    }
                />
            </div>

            <Flexbox
                className="lg:grow"
                gap="4"
                direction="column"
                justifyContent="space-between"
            >
                <Typography
                    className={twMerge(
                        isSkeleton && "animate-pulse",
                        "bg-secondary-normal max-lg:top-63 flex place-items-center gap-2 place-self-start whitespace-nowrap rounded-full p-2 pr-4 font-bold text-white max-lg:absolute"
                    )}
                    variant="p"
                >
                    <span
                        className={twJoin(
                            direction == "ltr" ? "-ml-4" : "-mr-4",
                            "bg-secondary-light-active text-secondary-normal border-secondary-normal -my-4 flex aspect-square h-[calc(var(--spacing)*12)] place-content-center place-items-center rounded-full border-4"
                        )}
                    >
                        {learningTrack?.["courses-count"]}
                    </span>{" "}
                    <Locale>{locales.card.courses}</Locale>
                </Typography>
                {!isSkeleton && (
                    <Typography className="lg:hidden" variant="p" dir="ltr">
                        {learningTrack.description}
                    </Typography>
                )}
                {!isSkeleton && (
                    <Typography
                        className="text-justify max-lg:hidden"
                        dir="ltr"
                        variant="p"
                    >
                        {learningTrack["detailed-description"]}
                    </Typography>
                )}
            </Flexbox>

            {!isSkeleton && (
                <Flexbox
                    className="min-w-[max(20%,16rem)] place-self-end max-lg:w-full max-lg:grow"
                    gap="4"
                    direction="column"
                >
                    <CardSummary
                        className={twJoin(
                            direction == "ltr"
                                ? "lg:place-items-end"
                                : "lg:place-items-start",
                            "static max-lg:grow max-lg:[&>.typography:last-child]:flex max-lg:[&>.typography:last-child]:flex-col max-lg:[&>.typography:last-child]:place-content-end max-lg:[&>.typography]:grow max-lg:[&_.typography:last-child]:whitespace-normal lg:[&_.typography:last-child]:text-right"
                        )}
                        title={learningTrack.title}
                        rating={learningTrack.rating}
                        ratingCount={learningTrack["rating-count"]}
                        registerCount={learningTrack["specialized-count"]}
                        registerParagraph={GetLocale(
                            locales.card.specialization,
                            language
                        )}
                        reviewsParagraph={GetLocale(
                            locales.card.reviews,
                            language
                        )}
                    />
                    <Button
                        variant="primary"
                        onClick={(_e) =>
                            Navigate(
                                DISCOVER_ROUTES.base.routes.learningTrackID.MapVariable(
                                    learningTrack.id
                                )
                            )
                        }
                    >
                        <Locale>{locales.card.buttons.discover}</Locale>
                    </Button>
                </Flexbox>
            )}
        </Flexbox>
    );
};
