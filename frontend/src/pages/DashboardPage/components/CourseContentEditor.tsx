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
    FromChoices,
    FromKeyDraft,
    IsTyped,
    KeyDraft,
    ToKeyDraft,
    FromPracticeDrafts,
    NewChoice,
    NewPractice,
    ToChoices,
} from "./PracticeDrafts";
import { CopyModule, Schedule, ScheduleRelease, useWatchSchedules, DraftEdits, EditsBadge, EditsNotice, EditsPrefix } from "./ModulePublishing";
import {
    AdminForm,
    AdminLabel,
    AdminResource,
    DeleteConfirmation,
    OptionalNumber,
    Toggle,
    useAdminLocale,
} from "./AdminEditor";

const ListEditor: FC<{
    heading: AdminLabel;
    config: AdminResource;
    load: () => Promise<Array<AdminRecord>>;
    titleKey?: string;
    extra?: (item: AdminRecord) => ReactNode;
    badge?: (item: AdminRecord) => ReactNode;
    details?: (item: AdminRecord, refresh: () => void) => ReactNode;
    reorder?: (ids: Array<string>) => Promise<void>;
    tools?: (count: number) => ReactNode;
    watcher?: (refresh: () => void) => ReactNode;
}> = ({ watcher, heading, config, load, titleKey = "title", extra, badge, details, reorder, tools }) => {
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
                resource={`${config.prefix ?? ""}${config.resource}`}
                id={action.id!}
                onDone={Done}
            />
        );
    }
    if (action != null) {
        return (config.forID?.(action.id ?? "") ?? config).prefix && action.id && config.forID ? (
            <div className="flex flex-col gap-4">
                <EditsNotice />
                <AdminForm config={config.forID(action.id)} id={action.id} onDone={Done} />
            </div>
        ) : (
            <AdminForm config={config} id={action.id} onDone={Done} />
        );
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
            {watcher?.(Refresh)}
            {items != null && tools?.(items.length)}
            {items?.length == 0 && <p>{T("empty")}</p>}
            {items?.map((item, index) => {
                const title = ToBilingual(item[titleKey]);
                return (
                    <div
                        key={item.id}
                        data-item={item.id}
                        className="border-tertiary-light-active flex flex-wrap items-center gap-2 rounded-xl border-2 p-3"
                    >
                        <span className="min-w-40 grow">
                            {title[language as "en" | "ar"] || title.en || title.ar}
                            {badge?.(item)}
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
                        {details?.(item, Refresh)}
                    </div>
                );
            })}
        </section>
    );
};

/** Makes a complete draft module visible to students. */
const Watcher: FC<{ schedules: Array<Schedule>; refresh: () => void }> = ({ schedules, refresh }) => {
    useWatchSchedules(schedules, refresh);
    return null;
};

const ReleaseDraft: FC<{ chapterID: string; label?: AdminLabel; onReleased: () => void }> = ({
    label = "release",
    chapterID,
    onReleased,
}) => {
    const T = useAdminLocale();
    const { Alert } = useToast();
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string>();
    return (
        <div className="flex w-full flex-col items-start gap-2">
            <Button
                type="button"
                thickness="thin"
                variant="success"
                disabled={busy}
                onClick={async () => {
                    setBusy(true);
                    setError(undefined);
                    try {
                        await HTTPManager.post(label == "schedule-now" ? `/releases/${chapterID}/now` : `/chapters/${chapterID}/release`);
                        Alert(T("released"), { type: "success" });
                        onReleased();
                    } catch (e) {
                        setError(ErrorMessage(e));
                    } finally {
                        setBusy(false);
                    }
                }}
            >
                {T(label)}
            </Button>
            {error && (
                <p role="alert" className="text-vibrant-red-normal whitespace-pre-line break-words font-bold">
                    {error}
                </p>
            )}
        </div>
    );
};

/** How many questions of a module's bank each attempt asks. */
const ExamLength: FC<{ chapterID: string; bank: number; prefix: string }> = ({
    prefix,
    chapterID,
    bank,
}) => {
    const T = useAdminLocale();
    const { Alert } = useToast();
    const [value, setValue] = useState<string | number>();
    const [shuffle, setShuffle] = useState(false);
    const [rules, setRules] = useState<{ attemptLimit: string | number; retakeWait: string | number }>({ attemptLimit: "", retakeWait: "" });
    const [error, setError] = useState<string>();
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        AdminGet(`/${prefix}chapters/${chapterID}`)
            .then((chapter) => {
                setValue(chapter.quizLength ?? "");
                setShuffle(chapter.shuffleChoices === true);
                setRules({ attemptLimit: chapter.attemptLimit ?? "", retakeWait: chapter.retakeWait ?? "" });
            })
            .catch((e) => setError(ErrorMessage(e)));
    }, [chapterID, prefix]);

    async function Save(next: string | number) {
        setBusy(true);
        setError(undefined);
        try {
            const saved = await AdminSave(`${prefix}chapters`, chapterID, {
                quizLength: next === "" ? null : Number(next),
                shuffleChoices: shuffle,
                ...Object.fromEntries(Object.entries(rules).map(([key, rule]) => [key, rule === "" ? null : Number(rule)])),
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
                    <Toggle name="shuffleChoices" label={T("shuffle")} value={shuffle} onChange={setShuffle} />
                    <OptionalNumber name="attemptLimit" label={T("attempt-limit")} hint={T("attempt-limit-hint")} value={rules.attemptLimit} onChange={(attemptLimit) => setRules({ ...rules, attemptLimit })} />
                    <OptionalNumber name="retakeWait" label={T("retake-wait")} hint={T("retake-wait-hint")} value={rules.retakeWait} onChange={(retakeWait) => setRules({ ...rules, retakeWait })} />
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
    const { language } = useLocalization();
    const [view, setView] = useState<{
        kind: "lessons" | "questions";
        chapterID: string;
        edits?: boolean;
    }>();
    const [editing, setEditing] = useState<Array<string>>([]);
    const [published, setPublished] = useState(false);
    const [schedules, setSchedules] = useState<Array<Schedule>>([]);

    const prefix = view?.edits ? EditsPrefix(view.chapterID) : "";

    if (view?.kind == "lessons") {
        const lessons: AdminResource = {
            resource: "lessons",
            prefix,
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
                    required: !prefix,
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
            load: (id) => AdminGet(`/${prefix}lessons/${id}/admin`),
            save: (id, data) =>
                AdminSave(`${prefix}lessons`, id, { ...data, type: "reading" }),
        };
        return (
            <div className="flex flex-col gap-4">
                <Button
                    className="self-start"
                    onClick={() => setView(undefined)}
                >
                    {T("back")}
                </Button>
                {prefix && <EditsNotice />}
                <ListEditor
                    heading="lessons"
                    config={lessons}
                    load={async () =>
                        AdminListByIDs(
                            `${prefix}lessons`,
                            (await AdminGet(`/${prefix}chapters/${view.chapterID}`))
                                .lessons ?? []
                        )
                    }
                    reorder={async (ids) => {
                        await HTTPManager.patch(
                            `/${prefix}chapters/${view.chapterID}/lessons`,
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
            prefix,
            fixed: { chapterId: view.chapterID, courseId: courseID },
            defaults: { XP: 1, key: { choices: [NewChoice(), NewChoice(), NewChoice()], answer: [] } },
            fields: [
                {
                    name: "question",
                    label: "question",
                    kind: "localized",
                    required: !prefix,
                    multiline: true,
                },
                { name: "key", label: "choices", kind: "choices" },
                { name: "keepOrder", label: "keep-order", hint: "keep-order-hint", kind: "toggle", shownWhen: ({ key }) => !IsTyped(key) },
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
                    prefix,
                },
            ],
            load: async (id) => {
                const question = await AdminGet(`/${prefix}questions/${id}`);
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
                        ...ToKeyDraft(question),
                        choices: ToChoices(question),
                        answer,
                        multiple: answer.length > 1,
                    },
                };
            },
            save: async (id, { key, ...data }) => {
                const draft = key as KeyDraft;
                if (IsTyped(draft)) {
                    await AdminSave(`${prefix}questions`, id, { ...data, ...FromKeyDraft(draft), options: [], optionsAr: [], answer: [] });
                    return;
                }
                const { choices, answer } = draft;
                const { options, optionsAr } = FromChoices(choices);
                if (
                    !prefix &&
                    (!HasValidPracticeChoices(options.length) ||
                    options.some((option) => !option) ||
                    answer.length == 0)
                ) {
                    throw new Error(T("invalid-exam-choices"));
                }
                // The key is stored as the text of its choice.
                if (new Set(options).size != options.length) {
                    throw new Error(T("duplicate-choices"));
                }
                await AdminSave(`${prefix}questions`, id, {
                    ...data,
                    kind: "choice",
                    options,
                    optionsAr,
                    answer: answer.map((i) => options[i]).filter((choice) => !prefix || choice),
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
                {prefix && <EditsNotice />}
                <ListEditor
                    heading="questions"
                    titleKey="question"
                    tools={(bank) => (
                        <>
                            <ExamLength prefix={prefix} chapterID={view.chapterID} bank={bank} />
                            {bank > 1 && <p id="question-order-hint">{T("question-order-hint")}</p>}
                        </>
                    )}
                    config={questions}
                    load={async () => {
                        const chapter = await AdminGet(`/${prefix}chapters/${view.chapterID}`);
                        const [bank, lessons] = await Promise.all([
                            AdminListByIDs(`${prefix}questions`, chapter.quizQuestions ?? []),
                            AdminListByIDs(`${prefix}lessons`, chapter.lessons ?? []),
                        ]);
                        return bank.map((question) => {
                            const index = lessons.findIndex((lesson) => lesson.id == question.lessonId);
                            return index < 0
                                ? question
                                : { ...question, lesson: { number: index + 1, title: ToBilingual(lessons[index].title) } };
                        });
                    }}
                    badge={({ lesson }) =>
                        lesson && (
                            <span data-linked-lesson className="mt-1 block text-sm opacity-80">
                                {T("row-lesson")} {lesson.number}:{" "}
                                {lesson.title[language] || lesson.title.en || lesson.title.ar}
                            </span>
                        )
                    }
                    reorder={async (ids) => {
                        await HTTPManager.patch(
                            `/${prefix}chapters/${view.chapterID}/questions`,
                            { quizQuestions: ids }
                        );
                    }}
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
            { name: "shuffleChoices", label: "shuffle", kind: "toggle" },
            { name: "attemptLimit", label: "attempt-limit", hint: "attempt-limit-hint", kind: "optional-number" },
            { name: "retakeWait", label: "retake-wait", hint: "retake-wait-hint", kind: "optional-number" },
        ],
        forID: (id) =>
            editing.includes(id)
                ? { ...chapters, prefix: EditsPrefix(id), fields: chapters.fields.map((field) => ({ ...field, required: false })) }
                : chapters,
    };

    return (
        <ListEditor
            heading="modules"
            config={chapters}
            load={async () => {
                const [course, edits, planned] = await Promise.all([
                    AdminGet(`/courses/${courseID}`),
                    AdminGet<Array<{ chapterId: string }>>(`/module-edits?courseId=${courseID}`),
                    AdminGet<Array<Schedule>>(`/releases?courseId=${courseID}`),
                ]);
                setPublished(course.published == true);
                const open = edits.map((edit) => edit.chapterId);
                const modules = await Promise.all(
                    (await AdminListByIDs("chapters", course.chapters ?? [])).map(async (chapter) =>
                        open.includes(chapter.id) ? { ...(await AdminGet(`/${EditsPrefix(chapter.id)}chapters/${chapter.id}`)), edits: true } : chapter
                    )
                );
                setEditing(open);
                setSchedules(planned);
                return modules;
            }}
            tools={() => published && <p>{T("draft-hint")}</p>}
            badge={(chapter) =>
                chapter.edits ? (
                    <EditsBadge />
                ) : chapter.draft && (
                    <span
                        data-draft
                        className="bg-tertiary-normal text-tertiary-light mx-2 inline-block rounded-full px-3 text-sm font-bold"
                    >
                        {T("draft")}
                    </span>
                )
            }
            watcher={(refresh) => <Watcher schedules={schedules} refresh={refresh} />}
            details={(chapter, refresh) => {
                const schedule = schedules.find((s) => s.chapterId == chapter.id);
                const soon = schedule?.state == "pending";
                const planning = published && (chapter.draft || chapter.edits) && (
                    <ScheduleRelease chapterID={chapter.id} schedule={schedule} onChange={refresh} />
                );
                return (
                    <>
                        {chapter.draft ? (
                            <ReleaseDraft chapterID={chapter.id} label={soon ? "schedule-now" : "release"} onReleased={refresh} />
                        ) : (
                            (published || chapter.edits) && (
                                <DraftEdits key={chapter.edits ? "open" : "closed"} chapterID={chapter.id} open={chapter.edits == true} applyNow={soon ? "schedule-now" : "edits-apply"} onChange={refresh} />
                            )
                        )}
                        {planning}
                        <CopyModule chapterID={chapter.id} courseID={courseID} hasEdits={chapter.edits == true} onCopied={refresh} />
                    </>
                );
            }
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
                            setView({ kind: "lessons", chapterID: chapter.id, edits: chapter.edits })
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
                                edits: chapter.edits,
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
