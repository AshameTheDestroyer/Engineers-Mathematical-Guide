import { FC, ReactNode, useEffect, useState } from "react";
import { useToast } from "@/components/ToastProvider/ToastProvider";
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
import { HasValidPracticeChoices } from "@/schemas/LessonSchema";
import {
    ChoicesDraft,
    FromChoices,
    FromPracticeDrafts,
    NewChoice,
    NewPractice,
    ToChoices,
} from "./PracticeDrafts";
import {
    AdminForm,
    AdminLabel,
    AdminResource,
    DeleteConfirmation,
    OptionalNumber,
    useAdminLocale,
} from "./AdminEditor";

const ListEditor: FC<{
    heading: AdminLabel;
    config: AdminResource;
    load: () => Promise<Array<AdminRecord>>;
    titleKey?: string;
    extra?: (item: AdminRecord) => ReactNode;
    reorder?: (ids: Array<string>) => Promise<void>;
    tools?: (count: number) => ReactNode;
}> = ({ heading, config, load, titleKey = "title", extra, reorder, tools }) => {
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
            {items != null && tools?.(items.length)}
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

/** How many questions of a module's bank each attempt asks. */
const ExamLength: FC<{ chapterID: string; bank: number }> = ({
    chapterID,
    bank,
}) => {
    const T = useAdminLocale();
    const { Alert } = useToast();
    const [value, setValue] = useState<string | number>();
    const [error, setError] = useState<string>();
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        AdminGet(`/chapters/${chapterID}`)
            .then((chapter) => setValue(chapter.quizLength ?? ""))
            .catch((e) => setError(ErrorMessage(e)));
    }, [chapterID]);

    async function Save(next: string | number) {
        setBusy(true);
        setError(undefined);
        try {
            const saved = await AdminSave("chapters", chapterID, {
                quizLength: next === "" ? null : Number(next),
            });
            setValue(saved.quizLength ?? "");
            Alert(T("saved"), { type: "success" });
        } catch (e) {
            setError(ErrorMessage(e));
        } finally {
            setBusy(false);
        }
    }

    return (
        <form
            id="exam-length"
            className="border-tertiary-light-active flex flex-col gap-2 rounded-xl border-2 p-3"
            onSubmit={(e) => {
                e.preventDefault();
                if (value != null && !busy) Save(value);
            }}
        >
            {value != null && (
                <>
                    <OptionalNumber
                        name="quizLength"
                        label={T("quiz-length")}
                        hint={`${T("quiz-bank")} ${bank}. ${T("quiz-length-hint")}`}
                        value={value}
                        onChange={setValue}
                    />
                    <div className="flex flex-wrap gap-2">
                        <Button
                            type="submit"
                            thickness="thin"
                            variant="primary"
                            disabled={busy}
                        >
                            {T("save")}
                        </Button>
                        <Button
                            type="button"
                            thickness="thin"
                            disabled={busy}
                            onClick={() => Save("")}
                        >
                            {T("clear-quiz-length")}
                        </Button>
                    </div>
                </>
            )}
            {error && (
                <p
                    role="alert"
                    className="text-vibrant-red-normal whitespace-pre-line font-bold"
                >
                    {error}
                </p>
            )}
        </form>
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
            fixed: {
                chapterId: view.chapterID,
                sortNumber: 1,
                video: "",
                XP: 0,
            },
            defaults: {
                duration: 300,
                content: { en: "", ar: "" },
                practice: FromPracticeDrafts([NewPractice()]),
            },
            fields: [
                {
                    name: "title",
                    label: "title",
                    kind: "localized",
                    required: true,
                },
                {
                    name: "content",
                    label: "content",
                    kind: "localized",
                    multiline: true,
                },
                {
                    name: "practice",
                    label: "practice-problems",
                    kind: "practice",
                },
                { name: "duration", label: "duration", kind: "number", min: 0 },

            ],
            load: (id) => AdminGet(`/lessons/${id}/admin`),
            save: (id, data) =>
                AdminSave("lessons", id, { ...data, type: "reading" }),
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
            defaults: { XP: 1, key: { choices: [NewChoice(), NewChoice(), NewChoice()], answer: [] } },
            fields: [
                {
                    name: "question",
                    label: "question",
                    kind: "localized",
                    required: true,
                    multiline: true,
                },
                { name: "key", label: "choices", kind: "choices" },
                {
                    name: "explanation",
                    label: "explanation",
                    kind: "localized",
                    multiline: true,
                },
                { name: "XP", label: "xp", kind: "number", min: 0 },
                {
                    name: "lessonId",
                    label: "linked-lesson",
                    kind: "module-lesson",
                    moduleID: view.chapterID,
                },
            ],
            load: async (id) => {
                const question = await AdminGet(`/questions/${id}`);
                const answer: Array<number> = [
                    ...new Set<number>(
                        (question.answer ?? []).map((text: string) =>
                            question.options.indexOf(text)
                        )
                    ),
                ].filter((i) => i >= 0);
                return {
                    ...question,
                    key: {
                        choices: ToChoices(question),
                        answer,
                        multiple: answer.length > 1,
                    },
                };
            },
            save: async (id, { key, ...data }) => {
                const { choices, answer } = key as ChoicesDraft;
                const { options, optionsAr } = FromChoices(choices);
                if (
                    !HasValidPracticeChoices(options.length) ||
                    options.some((option) => !option) ||
                    answer.length == 0
                ) {
                    throw new Error(T("invalid-exam-choices"));
                }
                // The key is stored as the text of its choice.
                if (new Set(options).size != options.length) {
                    throw new Error(T("duplicate-choices"));
                }
                await AdminSave("questions", id, {
                    ...data,
                    options,
                    optionsAr,
                    answer: answer.map((i) => options[i]),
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
                    tools={(bank) => (
                        <ExamLength chapterID={view.chapterID} bank={bank} />
                    )}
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
            quizXP: 0,
        },
        defaults: { quizDuration: 25 },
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
            {
                name: "quizLength",
                label: "quiz-length",
                hint: "quiz-length-hint",
                kind: "optional-number",
                only: "edit",
            },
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
            reorder={async (ids) => {
                await HTTPManager.patch(`/courses/${courseID}/chapters`, {
                    chapters: ids,
                });
            }}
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
