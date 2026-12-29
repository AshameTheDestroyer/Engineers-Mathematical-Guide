import { FC, useState } from "react";
import { useToast } from "@/components/ToastProvider/ToastProvider";
import { Button } from "@/components/Button/Button";
import { queryClient } from "@/contexts";
import { HTTPManager } from "@/managers/HTTPManager";
import { ErrorMessage } from "@/services/Admin";
import { AdminLabel, useAdminLocale } from "./AdminEditor";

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
export const DraftEdits: FC<{ chapterID: string; open: boolean; onChange: () => void }> = ({ chapterID, open, onChange }) => {
    const T = useAdminLocale();
    const { busy, error, Run } = useAction();
    const [discarding, setDiscarding] = useState(false);
    const path = `/module-edits/${chapterID}`;

    return (
        <div data-edits-controls className="flex w-full flex-col items-start gap-2">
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
                            <Button type="button" thickness="thin" variant="success" disabled={busy} onClick={() => Run(() => HTTPManager.post(`${path}/apply`), "edits-applied", onChange)}>
                                {T("edits-apply")}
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
