import axios from "axios";
import { FC, useEffect, useState } from "react";
import { useExamination } from "@/components/ExaminationProvider/ExaminationProvider";
import { useLocalization } from "@/components/LocalizationProvider/LocalizationProvider";
import { useStudyText } from "@/hooks/useStudyText";
import { ExamAccess } from "@/services/Backend";

/** How this student's retake rules stand, asked again whenever `moment` changes. */
export function useRetakeRules(moduleID: string | undefined, moment: string, enabled = true) {
    const { CheckExamAccess } = useExamination();
    const [access, setAccess] = useState<ExamAccess>();
    const [round, setRound] = useState(0);

    useEffect(() => {
        if (!enabled || moduleID == null) {
            setAccess(undefined);
            return;
        }
        let active = true;
        let timer: ReturnType<typeof setTimeout> | undefined;
        CheckExamAccess(moduleID)
            .then((next) => {
                if (!active) return;
                setAccess(next);
                if (next.retryAt != null) {
                    const left = Date.parse(next.retryAt) - Date.parse(next.now);
                    timer = setTimeout(() => setRound((n) => n + 1), Math.min(2 ** 31 - 1, Math.max(0, left) + 500));
                }
            })
            .catch(console.error);
        return () => {
            active = false;
            clearTimeout(timer);
        };
    }, [moduleID, moment, enabled, round]);

    return {
        access,
        blocked: access?.blocked != null,
        /** Takes the rules from a refused start. False for any other error. */
        Refused: (error: unknown) => {
            const refused = axios.isAxiosError(error) ? error.response?.data?.access : undefined;
            if (refused == null) return false;
            setAccess(refused);
            setRound((n) => n + 1);
            return true;
        },
    };
}

export const RetakeNotice: FC<{ access?: ExamAccess }> = ({ access }) => {
    const T = useStudyText();
    const { language } = useLocalization();
    if (access == null || (access.left == null && access.blocked == null)) return null;
    return (
        <div
            data-retake-rules={access.blocked ?? "open"}
            role="status"
            className="border-background-darker flex max-w-md flex-col gap-1 self-center rounded-xl border-2 px-4 py-2 text-center"
        >
            {access.left != null && (
                <p className="font-bold">
                    {T("attempts-left").replace("{left}", String(access.left)).replace("{limit}", String(access.limit))}
                </p>
            )}
            {access.blocked == "limit" && <p className="text-vibrant-red-normal">{T("attempts-used")}</p>}
            {access.blocked == "wait" && access.retryAt != null && (
                <p className="text-vibrant-red-normal">
                    {T("retake-wait").replace("{minutes}", String(access.waitMinutes))}{" "}
                    <time dateTime={access.retryAt} className="font-bold">
                        {new Date(access.retryAt).toLocaleString(language == "ar" ? "ar-u-nu-latn" : "en", {
                            dateStyle: "medium",
                            timeStyle: "medium",
                        })}
                    </time>
                </p>
            )}
        </div>
    );
};
