import { FC } from "react";
import { CodeRequestForm } from "../components/CodeRequestForm";
import { useToast } from "@/components/ToastProvider/ToastProvider";
import { ForgotPasswordStepsDTO } from "@/schemas/ForgotPasswordSchema";
import { useLocalization } from "@/components/LocalizationProvider/LocalizationProvider";
import { useForgotPasswordMutation } from "@/services/Registration/useForgotPasswordMutation";

import locales from "@localization/forgot_password_page.json";

export const ForgotPasswordPage: FC = () => {
    const { Alert } = useToast();
    const { GetLocale, language } = useLocalization();
    const forgotPasswordMutation = useForgotPasswordMutation();

    function SubmitCodeRequest(
        codeRequest: ForgotPasswordStepsDTO["code-request"]
    ) {
        forgotPasswordMutation
            .mutateAsync(codeRequest)
            .then(() =>
                Alert(GetLocale(locales.toasts["link-sent"], language), {
                    type: "success",
                })
            )
            .catch(console.error);
    }

    return (
        <CodeRequestForm
            SubmitData={SubmitCodeRequest}
            mutationProps={Object.pick(
                forgotPasswordMutation,
                "reset",
                "isError",
                "isPending",
                "isSuccess"
            )}
        />
    );
};
