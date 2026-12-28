import { FC } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ResetPasswordForm } from "../components/ResetPasswordForm";
import { useToast } from "@/components/ToastProvider/ToastProvider";
import { REGISTRATION_ROUTES } from "@/routes/registration.routes";
import { ForgotPasswordStepsDTO } from "@/schemas/ForgotPasswordSchema";
import { useLocalization } from "@/components/LocalizationProvider/LocalizationProvider";
import { useResetPasswordMutation } from "@/services/Registration/useResetPasswordMutation";

import locales from "@localization/forgot_password_page.json";

export const ResetPasswordPage: FC = () => {
    const Navigate = useNavigate();
    const { Alert } = useToast();
    const { GetLocale, language } = useLocalization();
    const { token = "" } = useParams<"token">();
    const resetPasswordMutation = useResetPasswordMutation(token);

    function SubmitResetPassword(
        resetPassword: ForgotPasswordStepsDTO["reset-password"]
    ) {
        resetPasswordMutation
            .mutateAsync(resetPassword)
            .then(() => {
                Alert(GetLocale(locales.toasts["password-reset"], language), {
                    type: "success",
                });
                Navigate(REGISTRATION_ROUTES.base.routes.login.absolute);
            })
            .catch(console.error);
    }

    return (
        <ResetPasswordForm
            SubmitData={SubmitResetPassword}
            mutationProps={Object.pick(
                resetPasswordMutation,
                "reset",
                "isError",
                "isPending",
                "isSuccess"
            )}
        />
    );
};
