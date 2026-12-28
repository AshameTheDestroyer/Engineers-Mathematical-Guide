import { FC } from "react";
import { StartSession } from "@/contexts";
import { useNavigate } from "react-router-dom";
import { LoginForm } from "../components/LoginForm";
import { WEBSITE_ROUTES } from "@/routes/website.routes";
import { LoginDTO, LoginSchema } from "@/schemas/LoginSchema";
import { useLoginMutation } from "@/services/Registration/useLoginMutation";

export const LoginPage: FC = () => {
    const Navigate = useNavigate();

    const { reset, isPending, isError, isSuccess, mutateAsync } =
        useLoginMutation();

    function SubmitData(data: LoginDTO) {
        const { data: validatedData, success } = LoginSchema.safeParse(data);

        if (!success) {
            return;
        }

        mutateAsync(validatedData)
            .then((response) => response.data.accessToken)
            .then(StartSession)
            .then(() => Navigate(WEBSITE_ROUTES.base.routes.home.absolute))
            .catch(console.error);
    }

    return (
        <LoginForm
            SubmitData={SubmitData}
            mutationProps={{ reset, isPending, isError, isSuccess }}
        />
    );
};
