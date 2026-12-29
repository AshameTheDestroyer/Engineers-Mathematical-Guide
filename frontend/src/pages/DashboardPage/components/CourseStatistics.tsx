import { FC, ReactNode, useEffect, useState } from "react";
import { Button } from "@/components/Button/Button";
import { FormulaText } from "@/components/MathExpression/FormulaText";
import { useToast } from "@/components/ToastProvider/ToastProvider";
import { useLocalization } from "@/components/LocalizationProvider/LocalizationProvider";
import { HTTPManager } from "@/managers/HTTPManager";
import { AdminGet, Bilingual, ErrorMessage, ToBilingual } from "@/services/Admin";
import { Field, controlClassName, useAdminLocale } from "./AdminEditor";
import "./course_statistics.css";

type Blocked = { userId: string; name: Bilingual | null; surname: Bilingual | null; username: string; used: number };
type Statistics = {
    days: number;
    mostMissed: Array<{ id: string; module: Bilingual; lesson: Bilingual | null; question: Bilingual; attempts: number; misses: number; rate: number }>;
    finished: number;
    enrolled: number;
    modules: Array<{
        id: string;
        title: Bilingual;
        attemptLimit: number | null;
        steps: Array<{ lessonNum: number; lesson: Bilingual | null; total: number; idle: number }>;
        blocked: Array<Blocked>;
    }>;
};

/** A plain table whose rows stack on narrow screens. */
const Plain: FC<{ id: string; head: Array<string>; rows: Array<{ key: string; cells: Array<ReactNode> }> }> = ({ id, head, rows }) => (
    <div className="statistics-scroll">
        <table id={id} className="statistics-table">
            <thead>
                <tr>{head.map((label) => <th key={label} scope="col">{label}</th>)}</tr>
            </thead>
            <tbody>
                {rows.map(({ key, cells }) => (
                    <tr key={key}>
                        {cells.map((cell, i) => <td key={i} data-label={head[i]}><div>{cell}</div></td>)}
                    </tr>
                ))}
            </tbody>
        </table>
    </div>
);

const Valid = (value: string) => /^\d+$/.test(value) && Number(value) >= 1;

export const CourseStatistics: FC<{ courseID: string }> = ({ courseID }) => {
    const T = useAdminLocale();
    const { Alert } = useToast();
    const { language } = useLocalization();
    const [days, setDays] = useState("7");
    const [least, setLeast] = useState("5");
    const [rows, setRows] = useState("10");
    const [round, setRound] = useState(0);
    const [busy, setBusy] = useState(false);
    const [data, setData] = useState<Statistics>();
    const [error, setError] = useState<string>();
    const Show = (value: unknown) => {
        const text = ToBilingual(value);
        return text[language == "ar" ? "ar" : "en"] || text.en || text.ar;
    };

    useEffect(() => {
        if (!Valid(days) || !Valid(least)) return;
        let active = true;
        const timer = setTimeout(() => {
            AdminGet<Statistics>(`/statistics/${courseID}?days=${Number(days)}&minAttempts=${Number(least)}&rows=${rows}`)
                .then((next) => {
                    if (!active) return;
                    setData(next);
                    setError(undefined);
                })
                .catch((e) => active && setError(ErrorMessage(e)));
        }, data ? 250 : 0);
        return () => {
            active = false;
            clearTimeout(timer);
        };
    }, [courseID, days, least, rows, round]);

    async function Reset(moduleID: string, userID: string) {
        setBusy(true);
        try {
            await HTTPManager.delete(`/statistics/${courseID}/modules/${moduleID}/students/${userID}/attempts`);
            Alert(T("reset-done"), { type: "success" });
        } catch (e) {
            Alert(ErrorMessage(e), { type: "error" });
        } finally {
            setBusy(false);
            setRound((n) => n + 1);
        }
    }

    const Count = (id: string, label: string, value: string, set: (value: string) => void) => (
        <Field label={label} htmlFor={id}>
            <input id={id} type="number" min={1} step={1} className={controlClassName} value={value} onChange={(e) => set(e.target.value)} />
        </Field>
    );
    const dir = language == "ar" ? "rtl" : "ltr";

    return (
        <div id="course-statistics" className="flex min-w-0 flex-col gap-5">
            <div className="grid gap-3 sm:grid-cols-3">
                {Count("stats-days", T("stats-days"), days, setDays)}
                {Count("stats-min", T("stats-min"), least, setLeast)}
                <Field label={T("stats-rows")} htmlFor="stats-rows">
                    <select id="stats-rows" className={`${controlClassName} bg-background-light`} value={rows} onChange={(e) => setRows(e.target.value)}>
                        <option value="10">10</option>
                        <option value="25">25</option>
                    </select>
                </Field>
            </div>
            {(!Valid(days) || !Valid(least)) && <p role="alert" className="text-vibrant-red-normal">{T("stats-invalid")}</p>}
            {error && <p role="alert" className="text-vibrant-red-normal">{error}</p>}
            {data == null && !error && <p>{T("loading")}</p>}
            {data && (
                <>
                    <p id="stats-totals" className="flex flex-wrap gap-x-6 gap-y-1 font-bold">
                        <span>{T("stats-enrolled")}: {data.enrolled}</span>
                        <span>{T("stats-finished")}: {data.finished}</span>
                    </p>
                    <section className="flex flex-col gap-2">
                        <h3 className="text-xl font-bold">{T("stats-missed")}</h3>
                        <p className="text-sm">{T("stats-since")}</p>
                        {data.mostMissed.length == 0 ? <p>{T("stats-none")}</p> : (
                            <Plain
                                id="stats-missed"
                                head={[T("question"), T("stats-module"), T("stats-place"), T("stats-attempts"), T("stats-misses"), T("stats-rate")]}
                                rows={data.mostMissed.map((item) => ({
                                    key: item.id,
                                    cells: [
                                        <FormulaText variant="span" dir={dir}>{Show(item.question)}</FormulaText>,
                                        Show(item.module),
                                        item.lesson ? Show(item.lesson) : T("stats-exam"),
                                        item.attempts,
                                        item.misses,
                                        <bdi dir="ltr">{`${Math.round(item.rate * 1000) / 10}%`}</bdi>,
                                    ],
                                }))}
                            />
                        )}
                    </section>
                    <section className="flex flex-col gap-3">
                        <h3 className="text-xl font-bold">{T("stats-stops")}</h3>
                        {data.modules.length == 0 && <p>{T("empty")}</p>}
                        {data.modules.map((module) => (
                            <div key={module.id} data-module={module.id} className="flex flex-col gap-2">
                                <h4 className="text-lg font-bold">{Show(module.title)}</h4>
                                <Plain
                                    id={`stats-steps-${module.id}`}
                                    head={[T("stats-step"), T("stats-idle").replace("{days}", String(data.days)), T("stats-on-step")]}
                                    rows={module.steps.map((step) => ({
                                        key: String(step.lessonNum),
                                        cells: [step.lesson ? `${step.lessonNum}. ${Show(step.lesson)}` : T("stats-exam"), step.idle, step.total],
                                    }))}
                                />
                                <div data-blocked className="border-tertiary-light-active flex flex-col gap-2 rounded-xl border-2 p-3">
                                    <p className="font-bold">{T("stats-blocked")}</p>
                                    {module.blocked.length == 0 ? <p className="text-sm">{T("stats-nobody")}</p> : (
                                        <>
                                            <p className="text-sm">{T("reset-hint")}</p>
                                            <ul className="flex flex-col gap-2">
                                                {module.blocked.map((student) => (
                                                    <li key={student.userId} className="flex flex-wrap items-center gap-2">
                                                        <span className="grow break-words">
                                                            {`${Show(student.name)} ${Show(student.surname)}`.trim()} (<bdi>{student.username}</bdi>)
                                                            {" · "}{T("stats-attempts")}: {student.used}
                                                        </span>
                                                        <Button thickness="thin" variant="secondary" disabled={busy} onClick={() => { if (window.confirm(T("reset-confirm"))) Reset(module.id, student.userId); }}>
                                                            {T("reset-attempts")}
                                                        </Button>
                                                    </li>
                                                ))}
                                            </ul>
                                        </>
                                    )}
                                </div>
                            </div>
                        ))}
                    </section>
                </>
            )}
        </div>
    );
};
