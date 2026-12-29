import { useToast } from "@/components/ToastProvider/ToastProvider";
import { queryClient } from "@/contexts";
import { AppImage } from "@/services/AppImage";
import { IsValidPassword } from "@/schemas/PasswordSchema";
import { Modal } from "@/components/Modal/Modal";
import { Input } from "@/components/Input/Input";
import { Button } from "@/components/Button/Button";
import { Typography } from "@/components/Typography/Typography";
import { useLocalization } from "@/components/LocalizationProvider/LocalizationProvider";
import {
    FC,
    Fragment,
    ReactNode,
    useEffect,
    useState,
    FormEvent,
    Dispatch,
    SetStateAction,
} from "react";
import {
    AdminListByIDs,
    AdminDelete,
    AdminGet,
    AdminList,
    AdminRecord,
    AdminSave,
    Bilingual,
    ErrorMessage,
    ToBilingual,
    UploadImage,
} from "@/services/Admin";

import locales from "@localization/admin.json";
import { Markdown } from "@/components/Markdown/Markdown";
import { ParseLessonMarkdown } from "@/functions/ParseLessonMarkdown";
import { QuestionPreview } from "./QuestionPreview";
import { KeyEditor } from "./KeyEditor";
import { ChoicesEditor, PracticeEditor } from "./PracticeEditor";
import { FromPracticeDrafts, ToPracticeDrafts } from "./PracticeDrafts";

export type AdminLabel = keyof typeof locales;
type Values = Record<string, any>;

type FieldBase = {
    name: string;
    label: AdminLabel;
    required?: boolean;
    only?: "create" | "edit";
    /** Name of a flag the loaded record must have for this field to appear. */
    shownBy?: string;
};

export type AdminField = FieldBase &
    (
        | { kind: "localized"; multiline?: boolean }
        | {
              kind: "text";
              type?: "text" | "email" | "password";
              multiline?: boolean;
          }
        | { kind: "number"; min?: number; max?: number }
        | { kind: "optional-number"; hint: AdminLabel }
        | { kind: "select"; options: Array<string> }
        | { kind: "toggle"; hint?: AdminLabel; shownWhen?: (values: Values) => boolean }
        | { kind: "image" }
        | { kind: "tags" }
        | { kind: "courses" }
        | { kind: "module-lesson"; moduleID: string; prefix?: string }
        | { kind: "choices" }
        | { kind: "practice" }
    );

export type AdminResource = {
    resource: string;
    /** Path in front of the resource, for edits kept apart from the live content. */
    prefix?: string;
    /** Adjusts the resource for one record being edited. */
    forID?: (id: string) => AdminResource;
    fields: Array<AdminField>;
    defaults?: Values;
    load?: (id: string) => Promise<AdminRecord>;
    save?: (id: string | undefined, data: Values) => Promise<unknown>;
    fixed?: Values;
};

export let editorDirty = false;

export function ConfirmLeave(message: string) {
    if (!editorDirty) return true;
    if (!window.confirm(message)) return false;
    editorDirty = false;
    return true;
}

export function useAdminLocale() {
    const { language, GetLocale } = useLocalization();
    return (key: AdminLabel) => GetLocale(locales[key], language);
}

export const controlClassName =
    "border-tertiary-light-active focus:border-tertiary-normal-active w-full rounded-xl border-2 bg-transparent px-4 py-2 outline-none";

export const Field: FC<{
    label: string;
    htmlFor?: string;
    children: ReactNode;
}> = ({ label, htmlFor, children }) => (
    <div className="flex flex-col gap-1">
        <label className="font-bold" htmlFor={htmlFor}>
            {label}
        </label>
        {children}
    </div>
);

export const AdminModal: FC<{
    title: string;
    isOpen: boolean;
    setIsOpen: Dispatch<SetStateAction<boolean>>;
    children: ReactNode;
}> = ({ title, isOpen, setIsOpen, children }) => {
    useEffect(() => {
        if (!isOpen) {
            return;
        }
        const OnKeyDown = (e: KeyboardEvent) => {
            if (e.key == "Escape") {
                setIsOpen(false);
            }
        };
        document.addEventListener("keydown", OnKeyDown);
        return () => document.removeEventListener("keydown", OnKeyDown);
    }, [isOpen]);

    return (
        <Modal
            className="bg-background-light max-h-[90dvh] w-[min(48rem,94vw)] gap-4 max-sm:p-4"
            hasCloseButton
            isOpen={isOpen}
            setIsOpen={setIsOpen}
            closeButtonProps={{ isSquare: true }}
        >
            <Typography variant="h2" className="pe-12 text-2xl font-bold">
                {title}
            </Typography>
            <div className="overflow-y-auto px-1 pb-1 pt-3">{children}</div>
        </Modal>
    );
};

export const BilingualField: FC<{
    name: string;
    label: string;
    value: Bilingual;
    required?: boolean;
    multiline?: boolean;
    rows?: number;
    onChange: (value: Bilingual) => void;
}> = ({ name, label, value, required, multiline, rows = 3, onChange }) => {
    const T = useAdminLocale();
    return (
        <div className="grid gap-3 md:grid-cols-2">
            {(["en", "ar"] as const).map((language) => {
                const id = `${name}-${language}`;
                const fieldLabel = `${label} (${T(language == "en" ? "english" : "arabic")})`;
                const isRequired = required && language == "en";
                const dir = language == "ar" ? "rtl" : "ltr";
                const Change = (text: string) =>
                    onChange({ ...value, [language]: text });
                return multiline ? (
                    <Field
                        key={language}
                        label={fieldLabel + (isRequired ? " *" : "")}
                        htmlFor={`input-${id}`}
                    >
                        <textarea
                            id={`input-${id}`}
                            className={controlClassName}
                            dir={dir}
                            rows={multiline ? Math.max(rows, 10) : rows}
                            required={isRequired}
                            value={value[language]}
                            onChange={(e) => Change(e.target.value)}
                        />
                    </Field>
                ) : (
                    <Input
                        key={language}
                        name={id}
                        label={fieldLabel}
                        dir={dir}
                        required={isRequired}
                        functionallyRequired={isRequired}
                        value={value[language]}
                        onChange={(e) => Change(e.target.value)}
                    />
                );
            })}
        </div>
    );
};

const ShowError = (element: HTMLElement | null) =>
    element?.scrollIntoView({ block: "nearest" });

const SplitTags = (text: string) => text.split(/[,،]/).map((tag) => tag.trim());

function InitialValue(field: AdminField, value: any) {
    switch (field.kind) {
        case "localized":
            return ToBilingual(value);
        case "tags": {
            const tags: Array<Bilingual> = (value ?? []).map(ToBilingual);
            return {
                en: tags.map((tag) => tag.en).join(", "),
                ar: tags.some((tag) => tag.ar)
                    ? tags.map((tag) => tag.ar).join(", ")
                    : "",
            };
        }
        case "choices":
            return value;
        case "toggle":
            return value === true;
        case "courses":
            return value ?? [];
        case "practice":
            return ToPracticeDrafts(value);
        case "optional-number":
            return value ?? "";
        case "number":
            return value ?? field.min ?? 0;
        case "select":
            return value ?? field.options[0];
        default:
            return value ?? "";
    }
}

function FinalValue(field: AdminField, value: any) {
    switch (field.kind) {
        case "tags": {
            const en = SplitTags(value.en);
            const ar = SplitTags(value.ar);
            return en
                .map((tag, i) => ({ en: tag, ar: ar[i] ?? "" }))
                .filter((tag) => tag.en);
        }
        case "optional-number":
            return value === "" || value == null ? null : Number(value);
        case "number":
            return Number(value);
        case "practice":
            return FromPracticeDrafts(value);
        default:
            return value;
    }
}

const CoursesField: FC<{
    label: string;
    value: Array<string>;
    exclude?: string;
    onChange: (value: Array<string>) => void;
}> = ({ label, value, exclude, onChange }) => {
    const { language } = useLocalization();
    const [courses, setCourses] = useState<Array<AdminRecord>>([]);
    useEffect(() => {
        AdminList("courses").then(setCourses).catch(console.error);
    }, []);
    return (
        <Field label={label}>
            <div
                className={`${controlClassName} grid max-h-40 gap-1 overflow-y-auto sm:grid-cols-2`}
            >
                {courses
                    .filter((course) => course.id != exclude)
                    .map((course) => {
                        const title = ToBilingual(course.title);
                        return (
                            <label key={course.id} className="flex gap-2">
                                <input
                                    type="checkbox"
                                    checked={value.includes(course.id)}
                                    onChange={(e) =>
                                        onChange(
                                            e.target.checked
                                                ? [...value, course.id]
                                                : value.filter(
                                                      (id) => id != course.id
                                                  )
                                        )
                                    }
                                />
                                {title[language as "en" | "ar"] || title.en}
                            </label>
                        );
                    })}
            </div>
        </Field>
    );
};

const ImageField: FC<{
    name: string;
    label: string;
    value: string;
    onChange: (value: string) => void;
    onError: (message: string) => void;
    setBusy: (busy: boolean) => void;
}> = ({ name, label, value, onChange, onError, setBusy }) => {
    const T = useAdminLocale();
    return (
        <Field label={label} htmlFor={`input-${name}`}>
            <div className="flex flex-wrap items-center gap-3">
                {value && (
                    <img
                        className="h-16 w-24 rounded-lg object-cover"
                        src={AppImage(value)}
                        alt={label}
                    />
                )}
                <input
                    id={`input-${name}`}
                    type="file"
                    accept="image/png,image/jpeg"
                    onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (file == null) {
                            return;
                        }
                        setBusy(true);
                        try {
                            onChange(await UploadImage(file));
                        } catch (error) {
                            onError(ErrorMessage(error));
                        } finally {
                            setBusy(false);
                        }
                    }}
                />
                {value && (
                    <Button
                        type="button"
                        thickness="thin"
                        onClick={() => onChange("")}
                    >
                        {T("remove-image")}
                    </Button>
                )}
            </div>
        </Field>
    );
};

/** One lesson of a module, or none. */
const ModuleLessonField: FC<{
    name: string;
    label: string;
    moduleID: string;
    prefix?: string;
    value: string;
    onChange: (value: string) => void;
}> = ({ name, label, moduleID, prefix = "", value, onChange }) => {
    const T = useAdminLocale();
    const { language } = useLocalization();
    const [lessons, setLessons] = useState<Array<AdminRecord>>();
    useEffect(() => {
        AdminGet(`/${prefix}chapters/${moduleID}`)
            .then((chapter) => AdminListByIDs(`${prefix}lessons`, chapter.lessons ?? []))
            .then(setLessons)
            .catch(console.error);
    }, [moduleID, prefix]);
    const known = lessons?.some((lesson) => lesson.id == value);
    return (
        <Field label={label} htmlFor={`input-${name}`}>
            <select
                id={`input-${name}`}
                className={`${controlClassName} bg-background-light`}
                disabled={lessons == null}
                value={known ? value : ""}
                onChange={(e) => onChange(e.target.value)}
            >
                <option value="">{T("no-lesson")}</option>
                {lessons?.map((lesson, i) => {
                    const title = ToBilingual(lesson.title);
                    return (
                        <option key={lesson.id} value={lesson.id}>
                            {i + 1}.{" "}
                            {title[language as "en" | "ar"] || title.en || title.ar}
                        </option>
                    );
                })}
            </select>
        </Field>
    );
};

/** A whole number that may be left empty. The server checks its range. */
export const OptionalNumber: FC<{
    name: string;
    label: string;
    hint: string;
    value: string | number;
    onChange: (value: string) => void;
}> = ({ name, label, hint, value, onChange }) => (
    <Field label={label} htmlFor={`input-${name}`}>
        <input
            id={`input-${name}`}
            className={`${controlClassName} max-w-40`}
            type="number"
            step="any"
            aria-describedby={`hint-${name}`}
            value={value}
            onChange={(e) => onChange(e.target.value)}
        />
        <p id={`hint-${name}`} className="text-sm">
            {hint}
        </p>
    </Field>
);

export const Toggle: FC<{
    name: string;
    label: string;
    hint?: string;
    value: boolean;
    disabled?: boolean;
    onChange: (value: boolean) => void;
}> = ({ name, label, hint, value, disabled, onChange }) => (
    <div className="flex flex-col gap-1">
        <label className="flex cursor-pointer items-center gap-2 font-bold">
            <input
                id={`input-${name}`}
                type="checkbox"
                className="size-4 shrink-0"
                checked={value}
                disabled={disabled}
                aria-describedby={hint ? `hint-${name}` : undefined}
                onChange={(e) => onChange(e.target.checked)}
            />
            {label}
        </label>
        {hint && <p id={`hint-${name}`} className="text-sm">{hint}</p>}
    </div>
);

export const AdminForm: FC<{
    config: AdminResource;
    id?: string;
    onDone: (saved?: AdminRecord) => void;
}> = ({ config, id, onDone }) => {
    const T = useAdminLocale();
    const { Alert } = useToast();
    const mode = id == null ? "create" : "edit";
    const candidates = config.fields.filter(
        (field) => field.only == null || field.only == mode
    );
    const [flags, setFlags] = useState<Values>({});
    const fields = candidates.filter(
        (field) => field.shownBy == null || flags[field.shownBy] === true
    );
    const [values, setValues] = useState<Values>();
    const [error, setError] = useState<string>();
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        let active = true;
        const Fill = (record: Values) => {
            if (active) setFlags(record);
            return active &&
            setValues(
                Object.fromEntries(
                    candidates.map((field) => [
                        field.name,
                        InitialValue(field, record[field.name]),
                    ])
                )
            );
        };
        if (id == null) {
            Fill(config.defaults ?? {});
        } else {
            (config.load?.(id) ?? AdminGet(`/${config.prefix ?? ""}${config.resource}/${id}`))
                .then(Fill)
                .catch((e) => active && setError(ErrorMessage(e)));
        }
        return () => {
            active = false;
        };
    }, [id]);

    const Set = (name: string, value: unknown) => {
        editorDirty = true;
        setValues((current) => ({ ...current, [name]: value }));
    };
    useEffect(() => {
        const Warn = (event: BeforeUnloadEvent) => {
            if (!editorDirty) return;
            event.preventDefault();
            event.returnValue = "";
        };
        const Click = (event: MouseEvent) => {
            if (!editorDirty) return;
            const link = (event.target as HTMLElement | null)?.closest("a");
            if (link == null) return;
            if (!window.confirm(T("unsaved"))) {
                event.preventDefault();
                event.stopPropagation();
            } else editorDirty = false;
        };
        window.addEventListener("beforeunload", Warn);
        document.addEventListener("click", Click, true);
        return () => {
            window.removeEventListener("beforeunload", Warn);
            document.removeEventListener("click", Click, true);
            editorDirty = false;
        };
    }, []);
    const Leave = () => {
        if (!ConfirmLeave(T("unsaved"))) return;
        onDone();
    };

    async function Submit(e: FormEvent) {
        e.preventDefault();
        if (values == null || busy) {
            return;
        }
        setBusy(true);
        setError(undefined);
        try {
            const data: Values = {
                ...(id == null ? config.fixed : {}),
                ...Object.fromEntries(
                    fields.map((field) => [
                        field.name,
                        FinalValue(field, values[field.name]),
                    ])
                ),
            };
            if (
                fields.some(
                    (field) =>
                        field.kind == "text" &&
                        field.type == "password" &&
                        (field.required || data[field.name] != "") &&
                        !IsValidPassword(data[field.name])
                )
            ) {
                throw new Error(T("password-length"));
            }
            const saved = await (config.save?.(id, data) ??
                AdminSave(`${config.prefix ?? ""}${config.resource}`, id, data));
            await queryClient.invalidateQueries();
            Alert(T("saved"), { type: "success" });
            editorDirty = false;
            onDone(saved && typeof saved == "object" && "id" in saved ? saved as AdminRecord : undefined);
        } catch (e) {
            setError(ErrorMessage(e));
        } finally {
            setBusy(false);
        }
    }

    const errorText = error && (
        <p
            ref={ShowError}
            role="alert"
            className="text-vibrant-red-normal border-vibrant-red-normal whitespace-pre-line rounded-xl border-2 p-3 font-bold"
        >
            {error}
        </p>
    );

    if (values == null) {
        return errorText || <p>{T("loading")}</p>;
    }

    return (
        <form className="flex flex-col gap-4" onSubmit={Submit}>
            {fields.map((field) => {
                const content = () => {
                    const value = values[field.name];
                    const label = T(field.label);
                    const Change = (next: unknown) => Set(field.name, next);
                    switch (field.kind) {
                        case "toggle":
                            return field.shownWhen && !field.shownWhen(values) ? null : (
                                <Toggle
                                    key={field.name}
                                    {...{ name: field.name, label, value }}
                                    hint={field.hint && T(field.hint)}
                                    onChange={Change}
                                />
                            );
                        case "practice":
                            return (
                                <PracticeEditor
                                    key={field.name}
                                    label={label}
                                    value={value}
                                    onChange={Change}
                                />
                            );
                        case "localized":
                            return (
                                <BilingualField
                                    key={field.name}
                                    name={field.name}
                                    label={label}
                                    value={value}
                                    required={field.required}
                                    multiline={field.multiline}
                                    onChange={Change}
                                />
                            );
                        case "tags":
                            return (
                                <BilingualField
                                    key={field.name}
                                    name={field.name}
                                    label={label}
                                    value={value}
                                    onChange={Change}
                                />
                            );
                        case "select":
                            return (
                                <Field
                                    key={field.name}
                                    label={label}
                                    htmlFor={`input-${field.name}`}
                                >
                                    <select
                                        id={`input-${field.name}`}
                                        className={`${controlClassName} bg-background-light`}
                                        value={value}
                                        onChange={(e) => Change(e.target.value)}
                                    >
                                        {field.options.map((option) => (
                                            <option key={option} value={option}>
                                                {`option-${option}` in locales
                                                    ? T(`option-${option}` as AdminLabel)
                                                    : option.toTitleCase()}
                                            </option>
                                        ))}
                                    </select>
                                </Field>
                            );
                        case "image":
                            return (
                                <ImageField
                                    key={field.name}
                                    name={field.name}
                                    label={label}
                                    value={value}
                                    onChange={Change}
                                    onError={setError}
                                    setBusy={setBusy}
                                />
                            );
                        case "module-lesson":
                            return (
                                <ModuleLessonField
                                    key={field.name}
                                    name={field.name}
                                    label={label}
                                    moduleID={field.moduleID}
                                    prefix={field.prefix}
                                    value={value}
                                    onChange={Change}
                                />
                            );
                        case "courses":
                            return (
                                <CoursesField
                                    key={field.name}
                                    label={label}
                                    value={value}
                                    exclude={
                                        config.resource == "courses"
                                            ? id
                                            : undefined
                                    }
                                    onChange={Change}
                                />
                            );
                        case "optional-number":
                            return (
                                <OptionalNumber
                                    key={field.name}
                                    {...{ name: field.name, label, value, hint: T(field.hint) }}
                                    onChange={Change}
                                />
                            );
                        case "number":
                            return (
                                <Input
                                    key={field.name}
                                    name={field.name}
                                    className="max-w-40"
                                    type="number"
                                    label={label}
                                    min={field.min}
                                    max={field.max}
                                    step={1}
                                    required
                                    functionallyRequired
                                    value={value}
                                    onChange={(e) => Change(e.target.value)}
                                />
                            );
                        case "choices":
                            return (
                                <KeyEditor key={field.name} name={config.resource.split("/").pop()!} draft={value} forExam onChange={Change} choices={
                                <ChoicesEditor
                                    name={config.resource.split("/").pop()!}
                                    label={label}
                                    range="exam-choice-range"
                                    draft={value}
                                    onChange={(changes) =>
                                        Change({ ...value, ...changes })
                                    }
                                />
                                } />
                            );
                        default:
                            return field.multiline ? (
                                <Field
                                    key={field.name}
                                    label={label}
                                    htmlFor={`input-${field.name}`}
                                >
                                    <textarea
                                        id={`input-${field.name}`}
                                        className={controlClassName}
                                        rows={3}
                                        required={field.required}
                                        value={value}
                                        onChange={(e) => Change(e.target.value)}
                                    />
                                </Field>
                            ) : (
                                <Input
                                    key={field.name}
                                    name={field.name}
                                    type={field.type ?? "text"}
                                    label={label}
                                    required={field.required}
                                    functionallyRequired={field.required}
                                    autoComplete={
                                        field.type == "password"
                                            ? "new-password"
                                            : "off"
                                    }
                                    value={value}
                                    onChange={(e) => Change(e.target.value)}
                                />
                            );
                    }
                };
                return config.resource == "lessons" && field.name == "content" ? (
                    <Fragment key={field.name}>
                        {content()}
                        <div className="grid gap-3 md:grid-cols-2">
                            {(["en", "ar"] as const).map((language) => (
                                <div
                                    key={language}
                                    className="border-tertiary-light-active flex flex-col gap-3 rounded-xl border-2 p-3"
                                >
                                    <p className="font-bold">
                                        {T("preview")} ({T(language == "en" ? "english" : "arabic")})
                                    </p>
                                    {ParseLessonMarkdown(
                                        values.content[language] ?? ""
                                    ).map((block, i) => (
                                        <Markdown
                                            key={i}
                                            {...block}
                                            direction={language == "ar" ? "rtl" : "ltr"}
                                        />
                                    ))}
                                </div>
                            ))}
                        </div>
                                    </Fragment>
                ) : (
                    content()
                );
            })}
            {config.resource == "questions" && values.question != null && (
                <QuestionPreview
                    value={{
                        question: values.question,
                        explanation: values.explanation,
                        ...values.key,
                    }}
                />
            )}
            {errorText}
            <div className="bg-background sticky bottom-0 flex justify-end gap-3 py-2">
                <Button type="button" onClick={Leave}>
                    {T("cancel")}
                </Button>
                <Button type="submit" variant="primary" disabled={busy}>
                    {T("save")}
                </Button>
            </div>
        </form>
    );
};

export const DeleteConfirmation: FC<{
    resource: string;
    id: string;
    name?: string;
    note?: string;
    onDone: () => void;
}> = ({ resource, id, name, note, onDone }) => {
    const T = useAdminLocale();
    const [error, setError] = useState<string>();
    const [busy, setBusy] = useState(false);
    return (
        <div className="flex flex-col gap-4">
            {name && <p className="font-bold">{name}</p>}
            <p>
                {name
                    ? `${T(note ? "confirm-delete-draft" : "confirm-delete")} ${name}`
                    : T(note ? "confirm-delete-draft" : "confirm-delete")}
            </p>
            {note && <p>{note}</p>}
            {error && (
                <p
                    ref={ShowError}
                    role="alert"
                    className="text-vibrant-red-normal border-vibrant-red-normal whitespace-pre-line rounded-xl border-2 p-3 font-bold"
                >
                    {error}
                </p>
            )}
            <div className="flex justify-end gap-3">
                <Button type="button" onClick={onDone}>
                    {T("cancel")}
                </Button>
                <Button
                    type="button"
                    variant="error"
                    disabled={busy}
                    onClick={async () => {
                        setBusy(true);
                        try {
                            await AdminDelete(resource, id);
                            await queryClient.invalidateQueries();
                            onDone();
                        } catch (e) {
                            setError(ErrorMessage(e));
                        } finally {
                            setBusy(false);
                        }
                    }}
                >
                    {T("delete")}
                </Button>
            </div>
        </div>
    );
};

type Action<T> =
    | { kind: "create" }
    | { kind: "edit"; id: string; datum: T }
    | { kind: "delete"; id: string; datum: T }
    | { kind: "extra" | "more"; id: string; datum: T };

export function useAdminControls<T>(
    config: AdminResource,
    options: {
        GetID?: (datum: T) => string | Promise<string>;
        extra?: {
            label: AdminLabel;
            Render: (id: string, datum: T) => ReactNode;
        };
    more?: {
        label: AdminLabel;
        Render: (id: string, datum: T) => ReactNode;
    };
        canDelete?: (datum: T) => boolean;
    } = {}
) {
    const T = useAdminLocale();
    const [action, setAction] = useState<Action<T>>();
    const Close = () => setAction(undefined);

    async function Open(kind: "edit" | "delete" | "extra" | "more", datum: T) {
        const id = await (options.GetID?.(datum) ?? (datum as any).id);
        setAction({ kind, id, datum });
    }

    const createButton = (
        <Button variant="primary" onClick={() => setAction({ kind: "create" })}>
            {T("create")}
        </Button>
    );

    const actions = {
        title: T("actions"),
        Render: (datum: T) => (
            <div className="flex gap-2">
                <Button
                    thickness="thin"
                    variant="information"
                    onClick={() => Open("edit", datum)}
                >
                    {T("edit")}
                </Button>
                {options.extra && (
                    <Button
                        thickness="thin"
                        variant="secondary"
                        onClick={() => Open("extra", datum)}
                    >
                        {T(options.extra.label)}
                    </Button>
                )}
                {options.more && (
                    <Button thickness="thin" variant="secondary" onClick={() => Open("more", datum)}>
                        {T(options.more.label)}
                    </Button>
                )}
                {(options.canDelete?.(datum) ?? true) && (
                    <Button
                        thickness="thin"
                        variant="error"
                        onClick={() => Open("delete", datum)}
                    >
                        {T("delete")}
                    </Button>
                )}
            </div>
        ),
    };

    const modal = (
        <AdminModal
            title={
                action == null
                    ? ""
                    : action.kind == "more"
                      ? T(options.more!.label)
                      : action.kind == "extra"
                      ? T(options.extra!.label)
                      : T(action.kind)
            }
            isOpen={action != null}
            setIsOpen={(open) => !open && Close()}
        >
            {action?.kind == "create" && (
                <AdminForm config={config} onDone={Close} />
            )}
            {action?.kind == "edit" && (
                <AdminForm
                    key={action.id}
                    config={config}
                    id={action.id}
                    onDone={Close}
                />
            )}
            {action?.kind == "delete" && (
                <DeleteConfirmation
                    resource={config.resource}
                    id={action.id}
                    name={
                        [
                            (action.datum as any).title ?? (action.datum as any).username,
                            (action.datum as any)["enrollment-count"] != null
                                ? `${(action.datum as any)["enrollment-count"]} enrolled`
                                : undefined,
                        ].filter(Boolean).join(", ")
                    }
                    onDone={Close}
                />
            )}
            {action?.kind == "more" && options.more?.Render(action.id, action.datum)}
            {action?.kind == "extra" &&
                options.extra?.Render(action.id, action.datum)}
        </AdminModal>
    );

    return { createButton, actions, modal };
}
