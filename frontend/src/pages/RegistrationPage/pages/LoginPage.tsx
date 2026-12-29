import axios from "axios";
import { FC, useState } from "react";
import { StartSession } from "@/contexts";
import { useLocation, useNavigate } from "react-router-dom";
import { AfterSignIn } from "@/functions/ReturnPath";
import { FetchMyUser } from "@/services/Backend";
import { LoginForm } from "../components/LoginForm";
import { LoginDTO, LoginSchema } from "@/schemas/LoginSchema";
import { useLoginMutation } from "@/services/Registration/useLoginMutation";

export const LoginPage: FC = () => {
    const Navigate = useNavigate();
    const location = useLocation();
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
            .then(() => FetchMyUser())
            .then((user) => Navigate(AfterSignIn(user?.role, location.search)))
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
            mutationProps={{ reset, isPending, isError, isSuccess }}
        />
    );
};
