import { RefreshUserData, useMain } from "@/contexts";
import { Examination } from "@/services/Backend";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import { useStudyText } from "@/hooks/useStudyText";
import { DISCOVER_ROUTES } from "@/routes/discover.routes";
import { createPortal } from "react-dom";
import { FC, useMemo, useState } from "react";
import { Icon } from "@/components/Icon/Icon";
import { twJoin, twMerge } from "tailwind-merge";
import { Modal } from "@/components/Modal/Modal";
import { Locale } from "@/components/Locale/Locale";
import { Button } from "@/components/Button/Button";
import { Flexbox } from "@/components/Flexbox/Flexbox";
import { useNetworkStatus } from "@/hooks/useNetworkStatus";
import { ButtonBox } from "@/components/ButtonBox/ButtonBox";
import { Typography } from "@/components/Typography/Typography";
import { ChildlessComponentProps } from "@/types/ComponentProps";
import { LessonDTO, LessonTypeEnum } from "@/schemas/LessonSchema";
import Fireworks from "react-canvas-confetti/dist/presets/fireworks";
import { useGetLessonByID } from "@/services/Lessons/useGetLessonByID";
import { EnvironmentVariables } from "@/managers/EnvironmentVariables";
import { useThemeMode } from "@/components/ThemeModeProvider/ThemeModeProvider";
import { RetakeNotice, useRetakeRules } from "./RetakeRules";
import { useExamination } from "@/components/ExaminationProvider/ExaminationProvider";

import face_sad_icon from "@icons/face_sad.svg";
import face_happy_icon from "@icons/face_happy.svg";
import face_amazed_icon from "@icons/face_amazed.svg";
import information_icon from "@icons/information.svg";
import face_grimace_icon from "@icons/face_grimace.svg";
import face_straight_icon from "@icons/face_straight.svg";

import locales from "@localization/modules_page.json";

export type ExaminationResultModalProps =
    ChildlessComponentProps<HTMLDivElement>;

export const ExaminationResultModal: FC<ExaminationResultModalProps> = ({
    id,
    ref,
    className,
}) => {
    const { myUser } = useMain();
    const { isDarkThemed } = useThemeMode();
    const { isOnline } = useNetworkStatus();
    const {
        examinationInformation,
        TerminateExamination,
        CheckMyAnswers,
        SubmitExamination,
        StartExamination,
    } = useExamination();
    const [isSubmitting, setIsSubmitting] = useState(false);
    const rules = useRetakeRules(
        examinationInformation?.moduleID,
        examinationInformation?.["finishes-at"] ?? "",
        examinationInformation?.result?.passed == false && !examinationInformation["check-my-answers"]
    );
    const T = useStudyText();
    const Navigate = useNavigate();

    const { data: examination } = useGetLessonByID(
        examinationInformation?.courseID,
        examinationInformation?.moduleID,
        examinationInformation?.lessonID,
        {
            usesSuspense: true,
            transform: (data) =>
                data as LessonDTO & { type: LessonTypeEnum.examination },
        }
    );


    const results =
        examinationInformation?.result != null && examination != null
            ? ToResults(examinationInformation)
            : undefined;

    type ResultKey = ReturnType<typeof ToResults>;

    const rankInformation = useMemo(() => {
        if (results == null) {
            return undefined;
        }

        switch (results.rank) {
            case "failed":
                return {
                    modalClassName: "from-vibrant-red-normal",
                    speed: 0.1,
                    icon: face_sad_icon,
                    colours: [
                        "--color-vibrant-red-light",
                        "--color-vibrant-red-normal",
                        "--color-vibrant-red-dark",
                    ],
                };
            case "close":
                return {
                    modalClassName: "from-vibrant-yellow-normal",
                    speed: 0.5,
                    icon: face_grimace_icon,
                    colours: [
                        "--color-vibrant-yellow-light",
                        "--color-vibrant-yellow-normal",
                        "--color-vibrant-yellow-dark",
                    ],
                };
            case "passed":
                return {
                    modalClassName: "from-vibrant-purple-normal",
                    speed: 1,
                    icon: face_straight_icon,
                    colours: [
                        "--color-vibrant-purple-light",
                        "--color-vibrant-purple-normal",
                        "--color-vibrant-purple-dark",
                    ],
                };
            case "good":
                return {
                    modalClassName: "from-vibrant-blue-normal",
                    speed: 2,
                    icon: face_happy_icon,
                    colours: [
                        "--color-vibrant-blue-light",
                        "--color-vibrant-blue-normal",
                        "--color-vibrant-blue-dark",
                    ],
                };
            case "excellent":
                return {
                    modalClassName: "from-vibrant-green-normal",
                    speed: 3,
                    icon: face_amazed_icon,
                    colours: [
                        "--color-vibrant-green-light",
                        "--color-vibrant-green-normal",
                        "--color-vibrant-green-dark",
                    ],
                };
        }
    }, [results]);

    function CalculateTime(
        startedAt: string,
        finishedAt: string,
        examinationTime: number
    ): string {
        const startTime = new Date(startedAt).getTime();
        const finishTime = new Date(finishedAt).getTime();
        const difference = Math.max(0, finishTime - startTime);

        const totalSeconds = Math.min(
            Math.round(difference / 1000),
            examinationTime * 60
        );
        const pad = (value: number) => value.toString().padStart(2, "0");
        return `${pad(Math.floor(totalSeconds / 60))}:${pad(totalSeconds % 60)}`;
    }

    function CalculateRank(grade: number, passed: boolean): Rank {
        if (!passed) {
            return grade < 40 ? "failed" : "close";
        }
        if (grade < 80) {
            return "passed";
        }
        return (
            [
                { limit: 20, rank: "failed" },
                { limit: 40, rank: "close" },
                { limit: 60, rank: "passed" },
                { limit: 80, rank: "good" },
                { limit: Infinity, rank: "excellent" },
            ] as Array<{ limit: number; rank: Rank }>
        ).find((level) => grade < level.limit)!.rank;
    }

    function ToResults(examination_: Examination) {
        const finishesAt = new Date(examination_["finishes-at"]);
        const startedAt =
            examination_["started-at"] ??
            new Date(
                finishesAt.getTime() - examination.time * 60 * 1000
            ).toISOString();

        const time = CalculateTime(
            startedAt,
            examination_["finished-at"]!,
            examination.time
        );

        const { grade, XP, passed } = examination_.result!;

        return {
            time,
            rank: CalculateRank(grade, passed),
            grade: `${grade}%`,
            points: T("xp", `${XP}`),
        };
    }

    function ResultSuspense() {
        return (
            <>
                <Flexbox gap="4">
                    <Icon source={information_icon} />
                    <Locale
                        className="text-lg font-bold"
                        variant="h1"
                        gender={myUser?.gender ?? "male"}
                    >
                        {
                            locales.lessons.examination.modals[
                                "result-suspense"
                            ].title
                        }
                    </Locale>
                </Flexbox>
                <Locale
                    className="max-w-[16rem]"
                    variant="p"
                    gender={myUser?.gender ?? "male"}
                >
                    {
                        locales.lessons.examination.modals["result-suspense"]
                            .paragraph
                    }
                </Locale>
                <Button
                    className="w-full"
                    disabled={isSubmitting}
                    onClick={(_e) => {
                        setIsSubmitting(true);
                        SubmitExamination()
                            .then(() => RefreshUserData())
                            .catch((error) => {
                                console.error(error);
                                const status = axios.isAxiosError(error)
                                    ? error.response?.status
                                    : undefined;
                                if ([403, 404, 409].includes(status ?? 0)) {
                                    TerminateExamination();
                                }
                            })
                            .finally(() => setIsSubmitting(false));
                    }}
                >
                    <Locale>
                        {
                            locales.lessons.examination.modals[
                                "result-suspense"
                            ].buttons["show-results"]
                        }
                    </Locale>
                </Button>
            </>
        );
    }

    function ResultDisplay() {
        return (
            <>
                {createPortal(
                    <Fireworks
                        className="pointer-events-none fixed inset-0 z-[100000] h-screen w-screen"
                        autorun={{
                            speed: rankInformation!.speed,
                        }}
                        decorateOptions={(options) => ({
                            colors: rankInformation!.colours.map((colour) =>
                                document.body
                                    .computedStyleMap()
                                    .get(colour)!
                                    .toString()
                            ),
                            ...options,
                        })}
                    />,
                    document.body
                )}

                <Icon
                    className="aspect-square w-[128px] place-self-center [&>svg]:h-full [&>svg]:w-full"
                    source={rankInformation!.icon}
                />
                <Locale
                    className="text-lg font-bold"
                    variant="h1"
                    gender={myUser?.gender ?? "male"}
                >
                    {
                        locales.lessons.examination.modals["result-display"]
                            .title[results!.rank]
                    }
                </Locale>
                <Locale
                    className="max-w-[16rem]"
                    variant="p"
                    gender={myUser?.gender ?? "male"}
                >
                    {
                        locales.lessons.examination.modals["result-display"]
                            .paragraph[results!.rank]
                    }
                </Locale>
                <Flexbox
                    className="bg-background-light -m-8 -mt-4 p-8"
                    gap="8"
                    direction="column"
                >
                    <div className="columns-3 gap-4">
                        {(
                            ["time", "points", "grade"] as Array<
                                keyof Omit<ResultKey, "rank">
                            >
                        ).map((key, i) => (
                            <Flexbox
                                key={i}
                                className={twJoin(
                                    "border-3 overflow-hidden rounded-2xl",
                                    [
                                        "bg-secondary-normal border-secondary-normal [&>div]:bg-secondary-light [&>div]:text-secondary-normal",
                                        isDarkThemed
                                            ? "bg-tertiary-light border-tertiary-light [&>div]:text-tertiary-light [&>div]:bg-white/75"
                                            : "bg-tertiary-normal border-tertiary-normal [&>div]:bg-tertiary-light [&>div]:text-tertiary-normal",
                                        "bg-primary-normal border-primary-normal [&>div]:bg-primary-light [&>div]:text-primary-normal",
                                    ][i]
                                )}
                                direction="column"
                            >
                                <div className="p-4">
                                    <Typography
                                        className="text-center font-bold max-sm:scale-125 max-sm:text-sm"
                                        dir="auto"
                                        variant="p"
                                    >
                                        {results![key]}
                                    </Typography>
                                </div>
                                <Locale
                                    className="px-4 py-1 text-center font-bold text-white"
                                    variant="h4"
                                >
                                    {
                                        locales.lessons.examination.modals[
                                            "result-display"
                                        ].information[key]
                                    }
                                </Locale>
                            </Flexbox>
                        ))}
                    </div>
                    {examinationInformation?.result?.passed == false && (
                      <>
                        <RetakeNotice access={rules.access} />
                        <Button
                            className={rules.blocked ? "w-full opacity-50 grayscale" : "w-full"}
                            variant="secondary"
                            disabled={isSubmitting || rules.blocked}
                            onClick={() => {
                                setIsSubmitting(true);
                                StartExamination(
                                    examinationInformation.courseID,
                                    examinationInformation.moduleID
                                )
                                    .catch((error) => {
                                        if (!rules.Refused(error)) console.error(error);
                                    })
                                    .finally(() => setIsSubmitting(false));
                            }}
                        >
                            {T("retake")}
                        </Button>
                      </>
                    )}
                    <ButtonBox className="w-full">
                        <Button
                            className="flex-[0.4]"
                            onClick={(_e) => TerminateExamination()}
                        >
                            <Locale>
                                {
                                    locales.lessons.examination.modals[
                                        "result-display"
                                    ].buttons.exit
                                }
                            </Locale>
                        </Button>
                        {examinationInformation?.result != null && (
                            <Button
                                className="flex-1"
                                variant="primary"
                                onClick={(_e) => {
                                    const { courseID, moduleID, lessonID } =
                                        examinationInformation;
                                    CheckMyAnswers();
                                    Navigate(
                                        DISCOVER_ROUTES.base.routes.lessonID.MapVariables(
                                            { courseID, moduleID, lessonID }
                                        ),
                                        { replace: true }
                                    );
                                }}
                            >
                                <Locale>
                                    {
                                        locales.lessons.examination.modals[
                                            "result-display"
                                        ].buttons["check-my-answers"]
                                    }
                                </Locale>
                            </Button>
                        )}
                    </ButtonBox>
                </Flexbox>
            </>
        );
    }

    return (
        <Modal
            id={id}
            ref={ref}
            className={twMerge(
                "bg-background-light gap-4 overflow-hidden max-sm:w-[90vw]",
                results != null &&
                    "to-background-light bg-gradient-to-b to-50%",
                results != null && rankInformation!.modalClassName,
                className
            )}
            hasCloseButton={(results != null) as true}
            closeButtonProps={results != null ? { isSquare: true } : {}}
            setIsOpen={() => results != null && TerminateExamination()}
            isOpen={
                (examinationInformation?.finalized ?? false) &&
                !(examinationInformation?.["check-my-answers"] ?? false) &&
                (EnvironmentVariables.ENVIRONMENT == "development" || isOnline)
            }
        >
            {results == null ? <ResultSuspense /> : <ResultDisplay />}
        </Modal>
    );
};
