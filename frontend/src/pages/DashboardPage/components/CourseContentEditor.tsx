import { FC, ReactNode, useEffect, useState } from "react";
import { Button } from "@/components/Button/Button";
import { useLocalization } from "@/components/LocalizationProvider/LocalizationProvider";
import { HTTPManager } from "@/managers/HTTPManager";
import {
    AdminGet,
    AdminListByIDs,
    AdminRecord,
    AdminSave,
    ErrorMessage,
    ToBilingual,
} from "@/services/Admin";
import {
    AdminForm,
    AdminLabel,
    AdminResource,
    DeleteConfirmation,
    useAdminLocale,
} from "./AdminEditor";

const ListEditor: FC<{
    heading: AdminLabel;
    config: AdminResource;
    load: () => Promise<Array<AdminRecord>>;
    titleKey?: string;
    extra?: (item: AdminRecord) => ReactNode;
    reorder?: (ids: Array<string>) => Promise<void>;
}> = ({ heading, config, load, titleKey = "title", extra, reorder }) => {
    const T = useAdminLocale();
    const { language } = useLocalization();
    const [items, setItems] = useState<Array<AdminRecord>>();
    const [error, setError] = useState<string>();
    const [action, setAction] = useState<{
        kind: "create" | "edit" | "delete";
        id?: string;
    }>();

    const Refresh = () =>
        load()
            .then(setItems)
            .catch((e) => setError(ErrorMessage(e)));

    useEffect(() => {
        Refresh();
    }, []);

    const Done = () => {
        setAction(undefined);
        Refresh();
    };

    if (action?.kind == "delete") {
        return (
            <DeleteConfirmation
                resource={config.resource}
                id={action.id!}
                onDone={Done}
            />
        );
    }
    if (action != null) {
        return <AdminForm config={config} id={action.id} onDone={Done} />;
    }

    return (
        <section className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-3">
                <h3 className="text-xl font-bold">{T(heading)}</h3>
                <Button
                    variant="primary"
                    onClick={() => setAction({ kind: "create" })}
                >
                    {T("create")}
                </Button>
            </div>
            {error && (
                <p role="alert" className="text-vibrant-red-normal whitespace-pre-line">
                    {error}
                </p>
            )}
            {items == null && !error && <p>{T("loading")}</p>}
            {items?.length == 0 && <p>{T("empty")}</p>}
            {items?.map((item, index) => {
                const title = ToBilingual(item[titleKey]);
                return (
                    <div
                        key={item.id}
                        className="border-tertiary-light-active flex flex-wrap items-center gap-2 rounded-xl border-2 p-3"
                    >
                        <span className="min-w-40 grow">
                            {title[language as "en" | "ar"] || title.en}
                        </span>
                        {reorder != null && (
                            <>
                                <Button
                                    thickness="thin"
                                    disabled={index == 0}
                                    onClick={async () => {
                                        const ids = items.map((entry) => entry.id);
                                        [ids[index - 1], ids[index]] = [
                                            ids[index],
                                            ids[index - 1],
                                        ];
                                        await reorder(ids).catch((e) =>
                                            setError(ErrorMessage(e))
                                        );
                                        Refresh();
                                    }}
                                >
                                    {T("move-up")}
                                </Button>
                                <Button
                                    thickness="thin"
                                    disabled={index == items.length - 1}
                                    onClick={async () => {
                                        const ids = items.map((entry) => entry.id);
                                        [ids[index + 1], ids[index]] = [
                                            ids[index],
                                            ids[index + 1],
                                        ];
                                        await reorder(ids).catch((e) =>
                                            setError(ErrorMessage(e))
                                        );
                                        Refresh();
                                    }}
                                >
                                    {T("move-down")}
                                </Button>
                            </>
                        )}
                        {extra?.(item)}
                        <Button
                            thickness="thin"
                            variant="information"
                            onClick={() =>
                                setAction({ kind: "edit", id: item.id })
                            }
                        >
                            {T("edit")}
                        </Button>
                        <Button
                            thickness="thin"
                            variant="error"
                            onClick={() =>
                                setAction({ kind: "delete", id: item.id })
                            }
                        >
                            {T("delete")}
                        </Button>
                    </div>
                );
            })}
        </section>
    );
};

export const CourseContentEditor: FC<{ courseID: string }> = ({ courseID }) => {
    const T = useAdminLocale();
    const [view, setView] = useState<{
        kind: "lessons" | "questions";
        chapterID: string;
    }>();

    if (view?.kind == "lessons") {
        const lessons: AdminResource = {
            resource: "lessons",
            fixed: { chapterId: view.chapterID, sortNumber: 1 },
            defaults: {
                duration: 300,
                XP: 0,
                type: "reading",
                content: { en: "", ar: "" },
                practiceQuestion: { en: "", ar: "" },
                practiceOptions: [],
                practiceOptionsAr: [],
                practiceAnswers: "",
                practiceExplanation: { en: "", ar: "" },
            },
            fields: [
                {
                    name: "title",
                    label: "title",
                    kind: "localized",
                    required: true,
                },
                {
                    name: "type",
                    label: "type",
                    kind: "select",
                    options: ["reading", "video"],
                },
                { name: "video", label: "video", kind: "text" },
                {
                    name: "content",
                    label: "content",
                    kind: "localized",
                    multiline: true,
                },
                {
                    name: "practiceQuestion",
                    label: "practice-question",
                    kind: "localized",
                    multiline: true,
                },
                {
                    name: "practiceOptions",
                    label: "practice-options",
                    kind: "lines",
                },
                {
                    name: "practiceOptionsAr",
                    label: "practice-options-ar",
                    kind: "lines",
                },
                {
                    name: "practiceAnswers",
                    label: "practice-answers",
                    kind: "text",
                },
                {
                    name: "practiceExplanation",
                    label: "practice-explanation",
                    kind: "localized",
                    multiline: true,
                },
                { name: "duration", label: "duration", kind: "number", min: 0 },

                { name: "XP", label: "xp", kind: "number", min: 0 },
            ],
            load: async (id) => {
                const lesson = await AdminGet(`/lessons/${id}/admin`);
                return {
                    ...lesson,
                    practiceAnswers: (lesson.practiceAnswer ?? [])
                        .map((index: number) => index + 1)
                        .join(","),
                };
            },
            save: (id, data) => {
                if (data.type == "video" && data.video && !URL.canParse(data.video)) {
                    return Promise.reject(new Error(T("invalid-video")));
                }
                const options: Array<string> = data.practiceOptions ?? [];
                const indexes = String(data.practiceAnswers ?? "")
                    .split(",")
                    .map((value) => Number(value.trim()) - 1)
                    .filter((value) => Number.isInteger(value));
                return AdminSave("lessons", id, {
                    ...data,
                    type: "reading",
                    video: data.video ?? "",
                    practiceAnswer: indexes,
                    practiceOptions: options,
                    practiceOptionsAr: data.practiceOptionsAr ?? [],
                });
            },
        };
        return (
            <div className="flex flex-col gap-4">
                <Button
                    className="self-start"
                    onClick={() => setView(undefined)}
                >
                    {T("back")}
                </Button>
                <ListEditor
                    heading="lessons"
                    config={lessons}
                    load={async () =>
                        AdminListByIDs(
                            "lessons",
                            (await AdminGet(`/chapters/${view.chapterID}`))
                                .lessons ?? []
                        )
                    }
                    reorder={async (ids) => {
                        await HTTPManager.patch(
                            `/chapters/${view.chapterID}/lessons`,
                            { lessons: ids }
                        );
                    }}
                />
            </div>
        );
    }

    if (view?.kind == "questions") {
        const questions: AdminResource = {
            resource: "questions",
            fixed: { chapterId: view.chapterID, courseId: courseID },
            defaults: { XP: 1 },
            fields: [
                {
                    name: "question",
                    label: "question",
                    kind: "localized",
                    required: true,
                    multiline: true,
                },
                {
                    name: "options",
                    label: "options",
                    kind: "lines",
                    required: true,
                },
                {
                    name: "optionsAr",
                    label: "options-ar",
                    kind: "lines",
                },
                {
                    name: "answers",
                    label: "answers",
                    kind: "text",
                    required: true,
                },
                {
                    name: "explanation",
                    label: "explanation",
                    kind: "localized",
                    multiline: true,
                },
                { name: "XP", label: "xp", kind: "number", min: 0 },
            ],
            load: async (id) => {
                const question = await AdminGet(`/questions/${id}`);
                return {
                    ...question,
                    answers: (question.answer ?? [])
                        .map(
                            (answer: string) =>
                                question.options.indexOf(answer) + 1
                        )
                        .join(","),
                };
            },
            save: async (id, { answers, ...data }) => {
                const options: Array<string> = data.options;
                const indexes = String(answers)
                    .split(",")
                    .map((value) => Number(value.trim()) - 1);
                if (
                    options.length < 2 ||
                    options.length > 4 ||
                    indexes.some(
                        (i) =>
                            !Number.isInteger(i) || i < 0 || i >= options.length
                    )
                ) {
                    throw new Error(T("invalid-options"));
                }
                await AdminSave("questions", id, {
                    ...data,
                    optionsAr: data.optionsAr ?? [],
                    answer: [...new Set(indexes)].map((i) => options[i]),
                });
            },
        };
        return (
            <div className="flex flex-col gap-4">
                <Button
                    className="self-start"
                    onClick={() => setView(undefined)}
                >
                    {T("back")}
                </Button>
                <ListEditor
                    heading="questions"
                    titleKey="question"
                    config={questions}
                    load={async () =>
                        AdminListByIDs(
                            "questions",
                            (await AdminGet(`/chapters/${view.chapterID}`))
                                .quizQuestions ?? []
                        )
                    }
                />
            </div>
        );
    }

    const chapters: AdminResource = {
        resource: "chapters",
        fixed: {
            courseId: courseID,
            lessons: [],
            quizQuestions: [],
            sortNumber: 1,
        },
        defaults: { quizDuration: 25, quizXP: 0 },
        fields: [
            {
                name: "title",
                label: "title",
                kind: "localized",
                required: true,
            },
            {
                name: "description",
                label: "description",
                kind: "localized",
                required: true,
                multiline: true,
            },
            {
                name: "quizDuration",
                label: "quiz-duration",
                kind: "number",
                min: 0,
                max: 90,
            },
            { name: "quizXP", label: "quiz-xp", kind: "number", min: 0 },
        ],
    };

    return (
        <ListEditor
            heading="modules"
            config={chapters}
            load={async () =>
                AdminListByIDs(
                    "chapters",
                    (await AdminGet(`/courses/${courseID}`)).chapters ?? []
                )
            }
            extra={(chapter) => (
                <>
                    <Button
                        thickness="thin"
                        variant="secondary"
                        onClick={() =>
                            setView({ kind: "lessons", chapterID: chapter.id })
                        }
                    >
                        {T("lessons")}
                    </Button>
                    <Button
                        thickness="thin"
                        variant="secondary"
                        onClick={() =>
                            setView({
                                kind: "questions",
                                chapterID: chapter.id,
                            })
                        }
                    >
                        {T("questions")}
                    </Button>
                </>
            )}
        />
    );
};
