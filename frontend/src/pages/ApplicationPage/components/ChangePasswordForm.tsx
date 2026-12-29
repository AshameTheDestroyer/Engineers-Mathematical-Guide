import axios from "axios";
import { FC, useState } from "react";
import { ErrorMessage } from "@/services/Admin";
import { ChangePassword } from "@/services/Backend";
import { IsValidPassword } from "@/schemas/PasswordSchema";
import { Button } from "@/components/Button/Button";
import { Locale } from "@/components/Locale/Locale";
import { PasswordInput } from "@/components/PasswordInput/PasswordInput";
import { useLocalization } from "@/components/LocalizationProvider/LocalizationProvider";

import locales from "@localization/change_password.json";

export const ChangePasswordForm: FC<{ onBack: () => void }> = ({ onBack }) => {
    const { language, GetLocale } = useLocalization();
    const T = (key: keyof typeof locales) => GetLocale(locales[key], language);
    const empty = { current: "", next: "", confirm: "" };
    const [values, setValues] = useState(empty);
    const [status, setStatus] = useState<{ error?: boolean; text: string }>();
    const [busy, setBusy] = useState(false);

    const Field = (
        key: keyof typeof empty,
        name: string,
        label: string,
        autoComplete: string
    ) => (
        <PasswordInput
            name={name}
            label={label}
            required
            functionallyRequired
            autoComplete={autoComplete}
            value={values[key]}
            onChange={(e) => {
                setValues({ ...values, [key]: e.target.value });
                setStatus(undefined);
            }}
        />
    );

    return (
        <form
            className="flex flex-col gap-5"
            onSubmit={async (e) => {
                e.preventDefault();
                if (!IsValidPassword(values.next)) {
                    setStatus({ error: true, text: T("length") });
                    return;
                }
                if (values.next != values.confirm) {
                    setStatus({ error: true, text: T("match") });
                    return;
                }
                setBusy(true);
                try {
                    await ChangePassword(values.current, values.next);
                    setValues(empty);
                    setStatus({ text: T("done") });
                } catch (error) {
                    const isWrong =
                        axios.isAxiosError(error) &&
                        error.response?.data?.message ==
                            "Current password is incorrect";
                    setStatus({
                        error: true,
                        text: isWrong ? T("wrong") : ErrorMessage(error),
                    });
                } finally {
                    setBusy(false);
                }
            }}
        >
            <Locale variant="h2" className="pe-12 text-2xl font-bold">
                {locales.title}
            </Locale>
            {Field(
                "current",
                "current-password",
                T("current"),
                "current-password"
            )}
            {Field("next", "new-password", T("new"), "new-password")}
            {Field(
                "confirm",
                "confirm-new-password",
                T("confirm"),
                "new-password"
            )}
            {status && (
                <p
                    role={status.error ? "alert" : "status"}
                    className={
                        status.error
                            ? "text-vibrant-red-normal"
                            : "text-vibrant-green-normal"
                    }
                >
                    {status.text}
                </p>
            )}
            <div className="flex flex-wrap justify-between gap-3">
                <Button onClick={onBack}>{T("back")}</Button>
                <Button type="submit" variant="primary" disabled={busy}>
                    {T("title")}
                </Button>
            </div>
        </form>
    );
};
