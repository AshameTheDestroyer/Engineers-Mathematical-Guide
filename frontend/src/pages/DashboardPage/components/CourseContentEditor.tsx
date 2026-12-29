import { FC, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useToast } from "@/components/ToastProvider/ToastProvider";
import { Button } from "@/components/Button/Button";
import { FormulaText } from "@/components/MathExpression/FormulaText";
import { useLocalization } from "@/components/LocalizationProvider/LocalizationProvider";
import { useScreenSize } from "@/components/ScreenSizeProvider/ScreenSizeProvider";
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
    ConfirmLeave,
    DeleteConfirmation,
    OptionalNumber,
    Toggle,
    useAdminLocale,
} from "./AdminEditor";

type TreeModule = AdminRecord & {
    edits?: boolean;
    lessons: Array<AdminRecord>;
    questions: Array<AdminRecord>;
};

type Place = { module?: string; item?: string };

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

const ExamLength: FC<{ courseID: string; chapterID: string; bank: number; prefix: string }> = ({
    courseID,
    prefix,
    chapterID,
    bank,
}) => {
    const T = useAdminLocale();
    const { Alert } = useToast();
    const [value, setValue] = useState<string | number>();
    const [duration, setDuration] = useState<string | number>("");
    const [shuffle, setShuffle] = useState(false);
    const [rules, setRules] = useState<{ attemptLimit: string | number; retakeWait: string | number }>({ attemptLimit: "", retakeWait: "" });
    const [error, setError] = useState<string>();
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        AdminGet(`/${prefix}chapters/${chapterID}`)
            .then((chapter) => {
                setValue(chapter.quizLength ?? "");
                setDuration(chapter.quizDuration ?? "");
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
                quizDuration: duration === "" ? undefined : Number(duration),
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
                    <label className="flex flex-col gap-1 font-bold">
                        {T("quiz-duration")}
                        <input className="border-tertiary-light-active max-w-40 rounded-xl border-2 bg-transparent px-3 py-2" type="number" min={0} max={90} value={duration} onChange={(e) => setDuration(e.target.value)} />
                    </label>
                    <OptionalNumber
                        name="quizLength"
                        label={T("quiz-length")}
                        hint={`${T("quiz-bank")} ${bank}. ${T("quiz-length-hint")}`}
                        value={value}
                        onChange={setValue}
                    />
                    <Toggle name="shuffleChoices" label={T("shuffle")} value={shuffle} onChange={setShuffle} />
                    <OptionalNumber name="attemptLimit" label={T("attempt-limit")} hint={T("attempt-limit-hint")} value={rules.attemptLimit} onChange={(attemptLimit) => setRules({ ...rules, attemptLimit })} />
                    <Link className="font-bold underline" to={`/dashboard/courses/${courseID}?tab=statistics`}>{T("reset-link")}</Link>
                    <OptionalNumber name="retakeWait" label={T("retake-wait")} hint={T("retake-wait-hint")} value={rules.retakeWait} onChange={(retakeWait) => setRules({ ...rules, retakeWait })} />
                    <div className="sticky bottom-0 flex flex-wrap gap-2 bg-background-light py-2">
                        <Button type="submit" thickness="thin" variant="primary" disabled={busy}>{T("save")}</Button>
                        <Button type="button" thickness="thin" disabled={busy} onClick={() => Save("")}>{T("clear-quiz-length")}</Button>
                    </div>
                </>
            )}
            {error && (
                <p role="alert" className="text-vibrant-red-normal whitespace-pre-line font-bold">{error}</p>
            )}
        </form>
    );
};

export const CourseContentEditor: FC<{
    courseID: string;
    moduleID?: string;
    item?: string;
    onOpen: (place: Place) => void;
}> = ({ courseID, moduleID, item, onOpen }) => {
    const T = useAdminLocale();
    const { language } = useLocalization();
    const { isScreenSize } = useScreenSize();
    const [modules, setModules] = useState<Array<TreeModule>>();
    const [published, setPublished] = useState(false);
    const [schedules, setSchedules] = useState<Array<Schedule>>([]);
    const [error, setError] = useState<string>();
    const [deleting, setDeleting] = useState<{ resource: string; id: string; name: string; draft?: boolean }>();
    const narrow = isScreenSize["max-lg"];
    const Show = (value: unknown) => {
        const text = ToBilingual(value);
        return text[language == "ar" ? "ar" : "en"] || text.en || text.ar;
    };

    const Refresh = () =>
        Promise.all([
            AdminGet(`/courses/${courseID}`),
            AdminGet<Array<{ chapterId: string }>>(`/module-edits?courseId=${courseID}`),
            AdminGet<Array<Schedule>>(`/releases?courseId=${courseID}`),
        ]).then(async ([course, edits, planned]) => {
            setPublished(course.published == true);
            setSchedules(planned);
            const open = new Set(edits.map((edit) => edit.chapterId));
            const loaded = await Promise.all((await AdminListByIDs("chapters", course.chapters ?? [])).map(async (chapter) => {
                const prefix = open.has(chapter.id) ? EditsPrefix(chapter.id) : "";
                const source = prefix ? await AdminGet(`/${prefix}chapters/${chapter.id}`) : chapter;
                const [lessons, questions] = await Promise.all([
                    AdminListByIDs(`${prefix}lessons`, source.lessons ?? []),
                    AdminListByIDs(`${prefix}questions`, source.quizQuestions ?? []),
                ]);
                return { ...source, id: chapter.id, edits: open.has(chapter.id), lessons, questions };
            }));
            setModules(loaded);
        }).catch((e) => setError(ErrorMessage(e)));

    useEffect(() => {
        Refresh();
    }, [courseID]);

    const Open = (place: Place) => {
        if (!ConfirmLeave(T("unsaved"))) return;
        onOpen(place);
    };

    const current = modules?.find((module) => module.id == moduleID);
    const prefix = current?.edits ? EditsPrefix(current.id) : "";

    const lessons: AdminResource | undefined = current && {
        resource: "lessons",
        prefix,
        fixed: { chapterId: current.id, sortNumber: 1, video: "", XP: 0 },
        defaults: { duration: 300, content: { en: "", ar: "" }, practice: FromPracticeDrafts([NewPractice()]) },
        fields: [
            { name: "title", label: "title", kind: "localized", required: !prefix },
            { name: "content", label: "content", kind: "localized", multiline: true },
            { name: "practice", label: "practice-problems", kind: "practice" },
            { name: "duration", label: "duration", kind: "number", min: 0 },
        ],
        load: (id) => AdminGet(`/${prefix}lessons/${id}/admin`),
        save: (id, data) => AdminSave(`${prefix}lessons`, id, { ...data, type: "reading" }),
    };

    const questions: AdminResource | undefined = current && {
        resource: "questions",
        prefix,
        fixed: { chapterId: current.id, courseId: courseID },
        defaults: { XP: 1, key: { choices: [NewChoice(), NewChoice(), NewChoice()], answer: [] } },
        fields: [
            { name: "question", label: "question", kind: "localized", required: !prefix, multiline: true },
            { name: "key", label: "choices", kind: "choices" },
            { name: "keepOrder", label: "keep-order", hint: "keep-order-hint", kind: "toggle", shownWhen: ({ key }) => !IsTyped(key) },
            { name: "explanation", label: "explanation", kind: "localized", multiline: true },
            { name: "XP", label: "xp", kind: "number", min: 0 },
            { name: "lessonId", label: "linked-lesson", kind: "module-lesson", moduleID: current.id, prefix },
        ],
        load: async (id) => {
            const question = await AdminGet(`/${prefix}questions/${id}`);
            const answer: Array<number> = [
                ...new Set<number>((question.answer ?? []).map((text: string) => question.options.indexOf(text))),
            ].filter((i) => i >= 0);
            return {
                ...question,
                key: { ...ToKeyDraft(question), choices: ToChoices(question), answer, multiple: answer.length > 1 },
            };
        },
        save: async (id, { key, ...data }) => {
            const draft = key as KeyDraft;
            if (IsTyped(draft)) {
                return AdminSave(`${prefix}questions`, id, { ...data, ...FromKeyDraft(draft), options: [], optionsAr: [], answer: [] });
            }
            const { choices, answer } = draft;
            const { options, optionsAr } = FromChoices(choices);
            if (!prefix && (!HasValidPracticeChoices(options.length) || options.some((option) => !option) || answer.length == 0)) {
                throw new Error(T("invalid-exam-choices"));
            }
            if (new Set(options).size != options.length) throw new Error(T("duplicate-choices"));
            return AdminSave(`${prefix}questions`, id, {
                ...data,
                kind: "choice",
                options,
                optionsAr,
                answer: answer.map((i) => options[i]).filter((choice) => !prefix || choice),
            });
        },
    };

    const chapters: AdminResource = {
        resource: "chapters",
        fixed: { courseId: courseID, lessons: [], quizQuestions: [], sortNumber: 1, quizXP: 0 },
        defaults: { quizDuration: 25 },
        fields: [
            { name: "title", label: "title", kind: "localized", required: true },
            { name: "description", label: "description", kind: "localized", required: true, multiline: true },
        ],
        forID: (id) => modules?.find((module) => module.id == id)?.edits
            ? { ...chapters, prefix: EditsPrefix(id), fields: chapters.fields.map((field) => ({ ...field, required: false })) }
            : chapters,
    };

    const Move = async (kind: "chapters" | "lessons" | "questions", ids: Array<string>, index: number, delta: number) => {
        const next = [...ids];
        const swap = index + delta;
        if (swap < 0 || swap >= next.length) return;
        [next[index], next[swap]] = [next[swap], next[index]];
        const path = kind == "chapters" ? `/courses/${courseID}/chapters` : `/${prefix}chapters/${moduleID}/${kind}`;
        const body = kind == "chapters" ? { chapters: next } : kind == "lessons" ? { lessons: next } : { quizQuestions: next };
        await HTTPManager.patch(path, body);
        Refresh();
    };

    const showTree = !narrow || item == null;
    const showEditor = !narrow || item != null;

    if (deleting) {
        return (
            <DeleteConfirmation
                resource={deleting.resource}
                id={deleting.id}
                name={deleting.name}
                note={deleting.draft ? T("delete-draft") : undefined}
                onDone={() => {
                    setDeleting(undefined);
                    onOpen({ module: moduleID });
                    Refresh();
                }}
            />
        );
    }

    return (
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
            <Watcher schedules={schedules} refresh={Refresh} />
            {showTree && (
                <aside className="border-background-darker flex w-full flex-col gap-3 rounded-2xl border-2 p-3 lg:sticky lg:top-20 lg:w-80 lg:shrink-0" data-course-tree>
                    <div className="flex items-center justify-between gap-2">
                        <h2 className="text-lg font-bold">{T("contents")}</h2>
                        <Button thickness="thin" variant="primary" onClick={() => Open({ item: "new-module" })}>{T("add-module")}</Button>
                    </div>
                    {published && <p className="text-sm">{T("draft-hint")}</p>}
                    {error && <p role="alert" className="text-vibrant-red-normal">{error}</p>}
                    {modules == null && !error && <p>{T("loading")}</p>}
                    {modules?.map((module, index) => {
                        const schedule = schedules.find((entry) => entry.chapterId == module.id);
                        return (
                            <div key={module.id} className="flex flex-col gap-1">
                                <button type="button" className={"rounded-xl px-2 py-1 text-start font-bold " + (moduleID == module.id && (item == "module" || item == null) ? "bg-primary-normal text-white" : "hover:bg-background-dark")} onClick={() => Open({ module: module.id, item: "module" })}>
                                    {Show(module.title)}
                                </button>
                                <div className="flex flex-wrap gap-1 px-2">
                                    {module.edits ? <EditsBadge /> : module.draft && <span data-draft className="text-sm font-bold">{T("draft")}</span>}
                                    {schedule?.state == "pending" && <span className="text-sm">{T("schedule-at")}</span>}
                                    {schedule?.state == "failed" && <span data-schedule-reasons className="text-vibrant-red-normal text-sm">{schedule.reasons.join(" ")}</span>}
                                    <Button thickness="thin" disabled={index == 0} onClick={() => Move("chapters", modules.map((entry) => entry.id), index, -1)}>{T("move-up")}</Button>
                                    <Button thickness="thin" disabled={index == modules.length - 1} onClick={() => Move("chapters", modules.map((entry) => entry.id), index, 1)}>{T("move-down")}</Button>
                                </div>
                                <ul className="ms-3 flex flex-col">
                                    {module.lessons.map((lesson) => (
                                        <li key={lesson.id}>
                                            <button type="button" className={"w-full rounded-lg px-2 py-1 text-start " + (item == lesson.id ? "bg-primary-normal text-white" : "hover:bg-background-dark")} onClick={() => Open({ module: module.id, item: lesson.id })}>
                                                {Show(lesson.title)}
                                            </button>
                                        </li>
                                    ))}
                                    <li>
                                        <button type="button" className={"w-full rounded-lg px-2 py-1 text-start font-bold " + (moduleID == module.id && (item == "exam" || module.questions.some((question) => question.id == item)) ? "bg-background-dark" : "hover:bg-background-dark")} onClick={() => Open({ module: module.id, item: "exam" })}>
                                            {T("questions")}
                                        </button>
                                    </li>
                                </ul>
                            </div>
                        );
                    })}
                </aside>
            )}
            {showEditor && (
                <section className="flex min-w-0 grow flex-col gap-4">
                    {narrow && (
                        <Button className="self-start" onClick={() => Open({ module: moduleID })}>{T("contents")}</Button>
                    )}
                    {current?.edits && <EditsNotice />}
                    {item == "new-module" && (
                        <AdminForm config={chapters} onDone={(saved) => { Refresh(); OpenAfter(saved); }} />
                    )}
                    {current && item == "module" && (
                        <>
                            <AdminForm key={current.id} config={chapters.forID?.(current.id) ?? chapters} id={current.id} onDone={() => Refresh()} />
                            {current.draft ? (
                                <ReleaseDraft chapterID={current.id} label={schedules.find((s) => s.chapterId == current.id)?.state == "pending" ? "schedule-now" : "release"} onReleased={Refresh} />
                            ) : (
                                (published || current.edits) && <DraftEdits key={current.edits ? "open" : "closed"} chapterID={current.id} open={current.edits == true} applyNow={schedules.find((s) => s.chapterId == current.id)?.state == "pending" ? "schedule-now" : "edits-apply"} onChange={Refresh} />
                            )}
                            {published && (current.draft || current.edits) && (
                                <ScheduleRelease chapterID={current.id} schedule={schedules.find((s) => s.chapterId == current.id)} onChange={Refresh} />
                            )}
                            <CopyModule chapterID={current.id} courseID={courseID} hasEdits={current.edits == true} onCopied={Refresh} />
                            <Button variant="error" onClick={() => setDeleting({ resource: "chapters", id: current.id, name: Show(current.title) })}>{T("delete")}</Button>
                        </>
                    )}
                    {current && lessons && item == "new-lesson" && (
                        <AdminForm config={lessons} onDone={(saved) => { Refresh(); if (saved?.id) onOpen({ module: current.id, item: saved.id }); }} />
                    )}
                    {current && lessons && current.lessons.some((lesson) => lesson.id == item) && (
                        <>
                            <div className="flex flex-wrap gap-2">
                                <Button thickness="thin" onClick={() => Open({ module: current.id, item: "new-lesson" })}>{T("add-lesson")}</Button>
                                <Button thickness="thin" disabled={current.lessons.findIndex((lesson) => lesson.id == item) == 0} onClick={() => Move("lessons", current.lessons.map((lesson) => lesson.id), current.lessons.findIndex((lesson) => lesson.id == item), -1)}>{T("move-up")}</Button>
                                <Button thickness="thin" disabled={current.lessons.findIndex((lesson) => lesson.id == item) == current.lessons.length - 1} onClick={() => Move("lessons", current.lessons.map((lesson) => lesson.id), current.lessons.findIndex((lesson) => lesson.id == item), 1)}>{T("move-down")}</Button>
                                <Button thickness="thin" variant="error" onClick={() => setDeleting({ resource: `${prefix}lessons`, id: item!, name: Show(current.lessons.find((lesson) => lesson.id == item)?.title), draft: current.edits })}>{T("delete")}</Button>
                            </div>
                            <AdminForm key={item} config={lessons} id={item} onDone={() => Refresh()} />
                        </>
                    )}
                    {current && item == "exam" && questions && (
                        <>
                            <ExamLength courseID={courseID} prefix={prefix} chapterID={current.id} bank={current.questions.length} />
                            <div className="flex items-center justify-between gap-2">
                                <h3 className="text-lg font-bold">{T("questions")}</h3>
                                <Button thickness="thin" variant="primary" onClick={() => Open({ module: current.id, item: "new-question" })}>{T("add-question")}</Button>
                            </div>
                            {current.questions.length > 1 && <p>{T("question-order-hint")}</p>}
                            <ul className="flex flex-col gap-2">
                                {current.questions.map((question, index) => (
                                    <li key={question.id} className="border-background-darker flex flex-wrap items-center gap-2 rounded-xl border-2 p-3">
                                        <button type="button" className="min-w-0 grow text-start" onClick={() => Open({ module: current.id, item: question.id })}>
                                            <FormulaText variant="span">{Show(question.question)}</FormulaText>
                                        </button>
                                        <Button thickness="thin" disabled={index == 0} onClick={() => Move("questions", current.questions.map((entry) => entry.id), index, -1)}>{T("move-up")}</Button>
                                        <Button thickness="thin" disabled={index == current.questions.length - 1} onClick={() => Move("questions", current.questions.map((entry) => entry.id), index, 1)}>{T("move-down")}</Button>
                                    </li>
                                ))}
                            </ul>
                        </>
                    )}
                    {current && questions && item == "new-question" && (
                        <AdminForm config={questions} onDone={(saved) => { Refresh(); if (saved?.id) onOpen({ module: current.id, item: saved.id }); }} />
                    )}
                    {current && questions && current.questions.some((question) => question.id == item) && (
                        <>
                            <Button className="self-start" thickness="thin" variant="error" onClick={() => setDeleting({ resource: `${prefix}questions`, id: item!, name: Show(current.questions.find((question) => question.id == item)?.question), draft: current.edits })}>{T("delete")}</Button>
                            <AdminForm key={item} config={questions} id={item} onDone={(saved) => { Refresh(); if (saved?.id && saved.id != item) onOpen({ module: current.id, item: saved.id }); }} />
                        </>
                    )}
                    {item == null && <p>{T("choose-item")}</p>}
                    {current && item == "module" && (
                        <Button thickness="thin" onClick={() => Open({ module: current.id, item: "new-lesson" })}>{T("add-lesson")}</Button>
                    )}
                </section>
            )}
        </div>
    );

    function OpenAfter(saved?: AdminRecord) {
        if (saved?.id) onOpen({ module: saved.id, item: "module" });
    }
};
