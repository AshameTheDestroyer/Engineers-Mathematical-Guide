import { FC, useEffect, useState } from "react";
import { useLocalization } from "@/components/LocalizationProvider/LocalizationProvider";
import { useToast } from "@/components/ToastProvider/ToastProvider";
import { Button } from "@/components/Button/Button";
import { queryClient } from "@/contexts";
import { HTTPManager } from "@/managers/HTTPManager";
import { AdminList, AdminRecord, ErrorMessage, ToBilingual } from "@/services/Admin";
import { AdminLabel, controlClassName, Field, useAdminLocale } from "./AdminEditor";

/** Where the editors of a module's draft edits send their requests. */
export const EditsPrefix = (chapterID: string) => `module-edits/${chapterID}/`;

const ShowError = (element: HTMLElement | null) => element?.scrollIntoView({ block: "nearest" });

export const Refusal: FC<{ text?: string }> = ({ text }) =>
    text ? (
        <p ref={ShowError} role="alert" className="text-vibrant-red-normal w-full whitespace-pre-line break-words font-bold">
            {text}
        </p>
    ) : null;

export function useAction() {
    const T = useAdminLocale();
    const { Alert } = useToast();
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string>();
    async function Run(work: () => Promise<unknown>, done: AdminLabel, after?: () => void) {
        setBusy(true);
        setError(undefined);
        try {
            await work();
            await queryClient.invalidateQueries();
            Alert(T(done), { type: "success" });
            after?.();
        } catch (e) {
            setError(ErrorMessage(e));
        } finally {
            setBusy(false);
        }
    }
    return { busy, error, setError, Run };
}

export const EditsBadge: FC = () => {
    const T = useAdminLocale();
    return (
        <span data-draft-edits className="bg-tertiary-normal text-tertiary-light mx-2 inline-block rounded-full px-3 text-sm font-bold">
            {T("edits-open")}
        </span>
    );
};

export const EditsNotice: FC = () => {
    const T = useAdminLocale();
    return (
        <p data-edits-notice className="border-tertiary-light-active w-full rounded-xl border-2 border-dashed p-3 font-bold">
            {T("edits-notice")}
        </p>
    );
};

/** Starts, applies and discards the private working copy of a live module. */
export const DraftEdits: FC<{ chapterID: string; open: boolean; applyNow?: AdminLabel; onChange: () => void }> = ({ chapterID, open, applyNow = "edits-apply", onChange }) => {
    const T = useAdminLocale();
    const { busy, error, Run } = useAction();
    const [discarding, setDiscarding] = useState(false);
    const path = `/module-edits/${chapterID}`;

    return (
        <div data-edits-controls className={`flex ${open || error ? "w-full" : ""} flex-col items-start gap-2`}>
            {!open ? (
                <Button type="button" thickness="thin" variant="secondary" disabled={busy} onClick={() => Run(() => HTTPManager.post(path), "edits-started", onChange)}>
                    {T("edits-start")}
                </Button>
            ) : (
                <>
                    <p className="text-sm">{T("edits-notice")}</p>
                    {discarding ? (
                        <>
                            <p className="font-bold">{T("edits-discard-confirm")}</p>
                            <div className="flex flex-wrap gap-2">
                                <Button type="button" thickness="thin" variant="error" disabled={busy} onClick={() => Run(() => HTTPManager.delete(path), "edits-discarded", onChange)}>
                                    {T("edits-discard")}
                                </Button>
                                <Button type="button" thickness="thin" onClick={() => setDiscarding(false)}>{T("cancel")}</Button>
                            </div>
                        </>
                    ) : (
                        <div className="flex flex-wrap gap-2">
                            <Button type="button" thickness="thin" variant="success" disabled={busy} onClick={() => Run(() => HTTPManager.post(applyNow == "schedule-now" ? `/releases/${chapterID}/now` : `${path}/apply`), "edits-applied", onChange)}>
                                {T(applyNow)}
                            </Button>
                            <Button type="button" thickness="thin" variant="error" disabled={busy} onClick={() => setDiscarding(true)}>
                                {T("edits-discard")}
                            </Button>
                        </div>
                    )}
                </>
            )}
            <Refusal text={error} />
        </div>
    );
};

export type Schedule = {
    chapterId: string;
    at: string;
    state: "pending" | "failed";
    reasons: Array<string>;
};

const Zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

/** A moment in the admin's own time, with the zone it is given in. */
function InLocalTime(value: string, language: string) {
    const date = new Date(value);
    const text = new Intl.DateTimeFormat(language == "ar" ? "ar" : "en-GB", { dateStyle: "medium", timeStyle: "short" }).format(date);
    return { text, zone: ZoneOf(date) };
}

function ZoneOf(date: Date) {
    const minutes = -date.getTimezoneOffset();
    const two = (n: number) => String(n).padStart(2, "0");
    const offset = `UTC${minutes < 0 ? "-" : "+"}${two(Math.floor(Math.abs(minutes) / 60))}:${two(Math.abs(minutes) % 60)}`;
    return Zone() === "UTC" ? offset : `${Zone()} (${offset})`;
}

function ToInput(value: string) {
    const date = new Date(value);
    const two = (n: number) => String(n).padStart(2, "0");
    return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}T${two(date.getHours())}:${two(date.getMinutes())}`;
}

/** Refreshes while a release is due, so that its outcome shows by itself. */
export function useWatchSchedules(schedules: Array<Schedule>, refresh: () => void) {
    const pending = schedules.filter((s) => s.state == "pending").map((s) => new Date(s.at).getTime());
    const next = pending.length ? Math.min(...pending) : undefined;
    useEffect(() => {
        if (next == null) return;
        const timer = setInterval(() => Date.now() >= next && refresh(), 4000);
        return () => clearInterval(timer);
    }, [next]);
}

export const ScheduleRelease: FC<{ chapterID: string; schedule?: Schedule; onChange: () => void }> = ({ chapterID, schedule, onChange }) => {
    const T = useAdminLocale();
    const { language } = useLocalization();
    const { busy, error, setError, Run } = useAction();
    const [value, setValue] = useState<string>();
    const path = `/releases/${chapterID}`;
    const pending = schedule?.state == "pending";
    const shown = schedule && InLocalTime(schedule.at, language);
    const when = shown && (
        <>
            {shown.text} <bdi dir="ltr" className="inline-block">{shown.zone}</bdi>
        </>
    );
    const chosen = value && !isNaN(new Date(value).getTime()) ? new Date(value) : new Date();
    const id = `schedule-${chapterID}`;

    return (
        <div data-schedule={schedule?.state ?? "none"} className="flex w-full min-w-0 flex-col items-start gap-2">
            {pending && <p data-schedule-at className="break-words font-bold">{T("schedule-at")} {when}</p>}
            {schedule?.state == "failed" && (
                <div role="alert" className="text-vibrant-red-normal w-full break-words">
                    <p className="font-bold">{T("schedule-failed")} {when}</p>
                    <p data-schedule-reasons className="whitespace-pre-line">{schedule.reasons.join("\n")}</p>
                </div>
            )}
            {value == null ? (
                <div className="flex flex-wrap gap-2">
                    <Button type="button" thickness="thin" variant="secondary" disabled={busy} onClick={() => { setError(undefined); setValue(pending ? ToInput(schedule.at) : ""); }}>
                        {T(pending ? "schedule-change" : "schedule")}
                    </Button>
                    {schedule && (
                        <Button type="button" thickness="thin" disabled={busy} onClick={() => Run(() => HTTPManager.delete(path), "schedule-cancelled", onChange)}>
                            {T(pending ? "schedule-cancel" : "schedule-dismiss")}
                        </Button>
                    )}
                </div>
            ) : (
                <form
                    className="flex w-full flex-col gap-2"
                    onSubmit={(e) => {
                        e.preventDefault();
                        const at = value && !isNaN(new Date(value).getTime()) ? new Date(value).toISOString() : "";
                        Run(() => HTTPManager.post(path, { at }), "schedule-saved", () => { setValue(undefined); onChange(); });
                    }}
                >
                    <Field label={T("schedule-time")} htmlFor={id}>
                        <input id={id} type="datetime-local" className={`${controlClassName} min-w-0`} aria-describedby={`${id}-zone`} value={value} onChange={(e) => setValue(e.target.value)} />
                    </Field>
                    <p id={`${id}-zone`} className="text-sm break-words">{T("schedule-zone")}: <bdi dir="ltr" className="inline-block">{ZoneOf(chosen)}</bdi></p>
                    <div className="flex flex-wrap gap-2">
                        <Button type="submit" thickness="thin" variant="primary" disabled={busy}>{T("schedule-save")}</Button>
                        <Button type="button" thickness="thin" onClick={() => { setValue(undefined); setError(undefined); }}>{T("cancel")}</Button>
                    </div>
                </form>
            )}
            <Refusal text={error} />
        </div>
    );
};

export const CopyModule: FC<{ chapterID: string; courseID: string; hasEdits?: boolean; onCopied: () => void }> = ({ chapterID, courseID, hasEdits, onCopied }) => {
    const T = useAdminLocale();
    const { language } = useLocalization();
    const { busy, error, setError, Run } = useAction();
    const [courses, setCourses] = useState<Array<AdminRecord>>();
    const [target, setTarget] = useState(courseID);
    const id = `copy-${chapterID}`;
    const chosen = courses?.find((c) => c.id == target);
    const Name = (course: AdminRecord) => {
        const title = ToBilingual(course.title);
        return (title[language == "ar" ? "ar" : "en"] || title.en || title.ar) + (course.id == courseID ? ` (${T("copy-here")})` : "");
    };

    return (
        <div data-copy className={`flex ${courses || error ? "w-full" : ""} min-w-0 flex-col items-start gap-2`}>
            {courses == null ? (
                <Button type="button" thickness="thin" variant="secondary" disabled={busy} onClick={async () => {
                    setError(undefined);
                    setTarget(courseID);
                    try {
                        const all = await AdminList("courses");
                        setCourses([...all.filter((c) => c.id == courseID), ...all.filter((c) => c.id != courseID)]);
                    } catch (e) {
                        setError(ErrorMessage(e));
                    }
                }}>
                    {T("copy-module")}
                </Button>
            ) : (
                <form className="flex w-full flex-col gap-2" onSubmit={(e) => {
                    e.preventDefault();
                    if (!busy) Run(() => HTTPManager.post(`/chapters/${chapterID}/copy`, { courseId: target }), "copy-done", () => { setCourses(undefined); onCopied(); });
                }}>
                    <Field label={T("copy-to")} htmlFor={id}>
                        <select id={id} className={`${controlClassName} bg-background-light min-w-0`} value={target} onChange={(e) => setTarget(e.target.value)}>
                            {courses.map((c) => <option key={c.id} value={c.id}>{Name(c)}</option>)}
                        </select>
                    </Field>
                    {chosen && <p className="text-sm">{T(chosen.published ? "copy-as-draft" : "copy-as-module")} {hasEdits && T("copy-live")}</p>}
                    <div className="flex flex-wrap gap-2">
                        <Button type="submit" thickness="thin" variant="primary" disabled={busy}>{T("copy-confirm")}</Button>
                        <Button type="button" thickness="thin" onClick={() => { setCourses(undefined); setError(undefined); }}>{T("cancel")}</Button>
                    </div>
                </form>
            )}
            <Refusal text={error} />
        </div>
    );
};
