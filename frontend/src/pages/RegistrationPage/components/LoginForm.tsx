import { FC } from "react";
import { Link } from "react-router-dom";
import { Form } from "@/components/Form/Form";
import { Locale } from "@/components/Locale/Locale";
import { Button } from "@/components/Button/Button";
import { Input } from "../../../components/Input/Input";
import { RichText } from "@/components/RichText/RichText";
import { useSchematicForm } from "@/hooks/useSchematicForm";
import { LoginDTO, LoginSchema } from "@/schemas/LoginSchema";
import { REGISTRATION_ROUTES } from "@/routes/registration.routes";
import { StateButton } from "@/components/StateButton/StateButton";
import { PasswordInput } from "@/components/PasswordInput/PasswordInput";
import { useLocalization } from "@/components/LocalizationProvider/LocalizationProvider";

import locales from "@localization/login_page.json";

export type LoginFormProps = {
    mutationProps: MutationProps;
    SubmitData: (data: LoginDTO) => void;
    error?: "invalid-credentials" | "failed";
    ClearError?: () => void;
};

export const LoginForm: FC<LoginFormProps> = ({
    SubmitData,
    mutationProps,
    error,
    ClearError,
}) => {
    const { GetLocale, GetErrorLocale, language } = useLocalization();

    const {
        reset,
        register,
        handleSubmit,
        formState: { errors },
    } = useSchematicForm(LoginSchema);

    return (
        <Form
            onSubmit={handleSubmit(SubmitData)}
            title={
                <Locale variant="h1" className="text-xl font-bold">
                    {locales.title}
                </Locale>
            }
            options={
                <RichText
                    variant="p"
                    ExtractedTextRenders={(text) => (
                        <Link
                            className="text-secondary-normal underline"
                            to={
                                REGISTRATION_ROUTES.base.routes[
                                    "forgot-password"
                                ].absolute
                            }
                        >
                            {text}
                        </Link>
                    )}
                >
                    {GetLocale(locales["forgot-password"], language)}
                </RichText>
            }
            buttons={
                <>
                    <Button type="reset" onClick={(_e) => (reset(), ClearError?.())}>
                        <Locale>{locales.buttons.clear}</Locale>
                    </Button>
                    <StateButton
                        type="submit"
                        variant="primary"
                        {...mutationProps}
                    >
                        <Locale>{locales.buttons.login}</Locale>
                    </StateButton>
                </>
            }
            lastOptions={
                <RichText
                    variant="p"
                    ExtractedTextRenders={(text) => (
                        <Link
                            className="text-primary-normal underline"
                            to={REGISTRATION_ROUTES.base.routes.signup.absolute}
                        >
                            {text}
                        </Link>
                    )}
                >
                    {GetLocale(locales["last-option"], language)}
                </RichText>
            }
        >
            <Input
                required
                autoFocus
                type="email"
                {...register("email")}
                label={<Locale>{locales.inputs.email.label}</Locale>}
                errorMessage={GetErrorLocale(
                    errors.email?.message,
                    locales.inputs.email.errors,
                    language
                )}
                placeholder={GetLocale(
                    locales.inputs.email.placeholder,
                    language
                )}
            />
            <PasswordInput
                required
                {...register("password")}
                label={<Locale>{locales.inputs.password.label}</Locale>}
                errorMessage={GetErrorLocale(
                    errors.password?.message,
                    locales.inputs.password.errors,
                    language
                )}
                placeholder={GetLocale(
                    locales.inputs.password.placeholder,
                    language
                )}
            />
            {error != null && (
                <p
                    role="alert"
                    className="text-vibrant-red-normal border-vibrant-red-normal col-span-full rounded-xl border-2 px-4 py-2 font-bold"
                >
                    {GetLocale(locales[error], language)}
                </p>
            )}
        </Form>
    );
};
