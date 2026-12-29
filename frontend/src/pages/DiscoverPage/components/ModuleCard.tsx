import { FC } from "react";
import { twJoin, twMerge } from "tailwind-merge";
import { RichText } from "@/components/RichText/RichText";
import { useStudyText } from "@/hooks/useStudyText";
import { ModuleDTO } from "@/schemas/ModuleSchema";
import { Locale } from "@/components/Locale/Locale";
import { Button } from "@/components/Button/Button";
import { Flexbox } from "@/components/Flexbox/Flexbox";
import { EnrollmentDTO } from "@/schemas/EnrollmentSchema";
import { DISCOVER_ROUTES } from "@/routes/discover.routes";
import { Typography } from "@/components/Typography/Typography";
import { ChildlessComponentProps } from "@/types/ComponentProps";
import { ProgressBar } from "@/components/ProgressBar/ProgressBar";
import { useThemeMode } from "@/components/ThemeModeProvider/ThemeModeProvider";
import { useScreenSize } from "@/components/ScreenSizeProvider/ScreenSizeProvider";
import { useLocalization } from "@/components/LocalizationProvider/LocalizationProvider";

import locked_icon from "@icons/locked.svg";
import flag_icon from "@icons/flag.svg";
import check_icon from "@icons/variant_success.svg";

import locales from "@localization/modules_page.json";

export type ModuleCardProps = ChildlessComponentProps<HTMLDivElement> & {
    courseID: string;
    module: ModuleDTO;
    enrollment: EnrollmentDTO | undefined;
    /** Title of the module whose exam unlocks this one. */
    unlockedBy?: string;
};

export const ModuleCard: FC<ModuleCardProps> = ({
    id,
    ref,
    module,
    courseID,
    className,
    enrollment,
    unlockedBy,
}) => {
    const T = useStudyText();
    const { direction } = useLocalization();
    const { orientation } = useScreenSize();
    const { isDarkThemed } = useThemeMode();

    const modulesEnrollments = Object.fromEntries(
        (enrollment?.progress ?? []).map((progress) => [
            progress.module,
            { ...Object.omit(progress, "module") },
        ])
    );

    const lessonCount = module["lesson-count"];
    const finishedLessons =
        modulesEnrollments[module.id]?.["finished-lessons"] ?? 0;

    const haveIEnrolled =
        enrollment != null && modulesEnrollments[module.id] != null;

    const haveIFinished =
        modulesEnrollments[module.id] != null &&
        finishedLessons == lessonCount &&
        modulesEnrollments[module.id].grade != null;

    return (
        <figure
            id={id}
            ref={ref}
            className={twMerge(
                "border-background-darker relative flex flex-col gap-4 rounded-lg border-2 p-6",
                isDarkThemed
                    ? "bg-background-normal/50"
                    : "bg-background-dark/50",
                orientation == "landscape" && "min-w-[20rem] max-w-[30rem]",
                orientation == "landscape" &&
                    haveIFinished &&
                    (direction == "ltr" ? "mr-6" : "ml-6"),
                className
            )}
        >
            {haveIFinished && (
                <span
                    className={twJoin(
                        direction == "ltr"
                            ? "right-4 translate-x-1/2"
                            : "left-4 -translate-x-1/2",
                        "z-1 bg-vibrant-green-normal border-vibrant-green-dark absolute top-4 flex aspect-square min-w-[calc(5ch+1rem)] -translate-y-1/2 place-content-center place-items-center rounded-full border-2 text-center font-bold text-white"
                    )}
                >
                    <p className="scale-80">
                        {Intl.NumberFormat("en-US", {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                        }).format(modulesEnrollments[module.id].grade!)}
                        %
                    </p>
                </span>
            )}
            <Typography
                className={twJoin(
                    direction == "ltr" ? "mr-12" : "ml-12 text-end",
                    "text-lg font-bold"
                )}
                dir="auto"
                variant="h3"
            >
                {module.title}
            </Typography>
            <Typography className="grow" variant="p" dir="auto">
                {module.description}
            </Typography>

            {haveIEnrolled && (
                <Flexbox direction="column" gap="4">
                    <Typography className="text-lg font-bold" variant="h4">
                        <Locale>{locales.card.progress}</Locale> (
                        {finishedLessons}/{lessonCount})
                    </Typography>
                    <ProgressBar
                        className={twJoin(
                            "my-4 w-[calc(100%-3rem)] place-self-center max-md:[&_[data-checkpoint]:not(:nth-of-type(2))]:scale-75 md:[&_[data-checkpoint]:nth-of-type(2)]:scale-125",
                            finishedLessons != lessonCount &&
                                finishedLessons > 0
                                ? "[&_[data-checkpoint]:nth-of-type(2)]:z-1"
                                : "[&_[data-checkpoint]:last-of-type]:z-1"
                        )}
                        minimum={0}
                        maximum={lessonCount}
                        value={finishedLessons}
                        variant={
                            haveIFinished
                                ? "success"
                                : haveIEnrolled
                                  ? "secondary"
                                  : "default"
                        }
                        checkpoints={[
                            finishedLessons,
                            {
                                value: 0,
                                icon: { source: flag_icon },
                            },
                            !haveIFinished
                                ? lessonCount
                                : {
                                      icon: {
                                          source: check_icon,
                                      },
                                      value: lessonCount,
                                  },
                        ]}
                    />
                </Flexbox>
            )}
            {unlockedBy != null && (
                <RichText
                    variant="p"
                    className="text-center"
                    ExtractedTextRenders={(text) => <strong>{text}</strong>}
                >
                    {T("locked-by", unlockedBy)}
                </RichText>
            )}
            <Button
                className={twJoin(haveIEnrolled && "font-bold")}
                disabled={unlockedBy != null}
                icon={
                    unlockedBy != null
                        ? { source: locked_icon, placement: "left" }
                        : undefined
                }
                variant={
                    haveIFinished
                        ? "success"
                        : haveIEnrolled
                          ? "secondary"
                          : "default"
                }
                link={
                    unlockedBy != null
                        ? undefined
                        : DISCOVER_ROUTES.base.routes.moduleID.MapVariables({
                              courseID,
                              moduleID: module.id,
                          })
                }
            >
                {unlockedBy != null ? (
                    T("locked")
                ) : (
                <Locale>
                    {
                        locales.card.buttons[
                            haveIFinished
                                ? "review"
                                : haveIEnrolled
                                  ? "continue"
                                  : "open"
                        ]
                    }
                </Locale>
                )}
            </Button>
        </figure>
    );
};
