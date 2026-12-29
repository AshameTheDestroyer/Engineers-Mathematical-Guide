import axios from "axios";
import { FC, useState } from "react";
import { StartSession } from "@/contexts";
import { useNavigate } from "react-router-dom";
import { LoginForm } from "../components/LoginForm";
import { WEBSITE_ROUTES } from "@/routes/website.routes";
import { LoginDTO, LoginSchema } from "@/schemas/LoginSchema";
import { useLoginMutation } from "@/services/Registration/useLoginMutation";

export const LoginPage: FC = () => {
    const Navigate = useNavigate();
    const [error, setError] = useState<"invalid-credentials" | "failed">();

    const { reset, isPending, isError, isSuccess, mutateAsync } =
        useLoginMutation();

    function SubmitData(data: LoginDTO) {
        const { data: validatedData, success } = LoginSchema.safeParse(data);

        if (!success) {
            return;
        }

        setError(undefined);
        mutateAsync(validatedData)
            .then((response) => response.data.accessToken)
            .then(StartSession)
            .then(() => Navigate(WEBSITE_ROUTES.base.routes.home.absolute))
            .catch((failure) => {
                console.error(failure);
                const status = axios.isAxiosError(failure)
                    ? failure.response?.status
                    : undefined;
                setError(
                    status == 401 || status == 404
                        ? "invalid-credentials"
                        : "failed"
                );
            });
    }

    return (
        <LoginForm
            SubmitData={SubmitData}
            error={error}
            ClearError={() => setError(undefined)}
            mutationProps={{ reset, isPending, isError, isSuccess }}
        />
    );
};
