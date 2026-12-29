import { FC, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { StartSession } from "@/contexts";
import { Form } from "@/components/Form/Form";
import { Input } from "@/components/Input/Input";
import { Locale } from "@/components/Locale/Locale";
import { Button } from "@/components/Button/Button";
import { Checkbox } from "@/components/Checkbox/Checkbox";
import { RichText } from "@/components/RichText/RichText";
import { useSchematicForm } from "@/hooks/useSchematicForm";
import { PasswordInput } from "@/components/PasswordInput/PasswordInput";
import { REGISTRATION_ROUTES } from "@/routes/registration.routes";
import { useSignupMutation } from "@/services/Registration/useSignupMutation";
import { AfterSignIn } from "@/functions/ReturnPath";
import { FetchMyUser } from "@/services/Backend";
import { z } from "zod";
import { PasswordSchema } from "@/schemas/PasswordSchema";
import { useLocalization } from "@/components/LocalizationProvider/LocalizationProvider";

import locales from "@localization/signup_page.json";
import shell from "@localization/shell.json";

const SignupFormSchema = z
    .object({
        name: z.string({ required_error: "required" }).min(2, "minimum").max(40, "maximum"),
        username: z
            .string({ required_error: "required" })
            .regex(/^[a-zA-Z0-9\_]+$/, "pattern")
            .min(2, "minimum")
            .max(20, "maximum"),
        email: z.string({ required_error: "required" }).email("pattern"),
        password: PasswordSchema,
        "confirm-password": z.string({ required_error: "required" }),
        "terms-and-conditions": z.boolean({ required_error: "required" }),
    })
    .refine((data) => data.password == data["confirm-password"], {
        message: "match",
        path: ["confirm-password"],
    })
    .refine((data) => data["terms-and-conditions"], {
        message: "agreement",
        path: ["terms-and-conditions"],
    });

type SignupForm = z.infer<typeof SignupFormSchema>;

const SHORT = {
    required: { en: "This field is required.", ar: "هذا الحقل مطلوب." },
    pattern: { en: "Check this value.", ar: "راجع هذه القيمة." },
    minimum: { en: "This value is too short.", ar: "هذه القيمة قصيرة جدًا." },
    maximum: { en: "This value is too long.", ar: "هذه القيمة طويلة جدًا." },
    match: { en: "The passwords do not match.", ar: "كلمتا المرور غير متطابقتين." },
    agreement: { en: "Accept the terms to continue.", ar: "وافق على الشروط للمتابعة." },
    failed: { en: "Could not create the account. Check the details and try again.", ar: "تعذّر إنشاء الحساب. راجع البيانات وحاول مجددًا." },
};

export const SignupPage: FC = () => {
    const Navigate = useNavigate();
    const location = useLocation();
    const { language, GetLocale } = useLocalization();
    const [failed, setFailed] = useState(false);
    const { mutateAsync, isPending } = useSignupMutation();
    const {
        register,
        handleSubmit,
        formState: { errors },
    } = useSchematicForm(SignupFormSchema);

    const message = (key?: string) =>
        key == null ? undefined : GetLocale(SHORT[key as keyof typeof SHORT] ?? SHORT.pattern, language);

    async function Submit(data: SignupForm) {
        setFailed(false);
        try {
            const response = await mutateAsync(data as never);
            await StartSession(response.data.accessToken);
            const user = await FetchMyUser();
            Navigate(AfterSignIn(user?.role, location.search));
        } catch (error) {
            console.error(error);
            setFailed(true);
        }
    }

    return (
        <Form
            onSubmit={handleSubmit(Submit)}
            title={
                <Locale variant="h1" className="text-xl font-bold">
                    {locales.title.credentials}
                </Locale>
            }
            buttons={
                <Button variant="primary" type="submit" disabled={isPending}>
                    <Locale>{locales.buttons.signup}</Locale>
                </Button>
            }
            lastOptions={
                <RichText
                    variant="p"
                    ExtractedTextRenders={(text) => (
                        <Link
                            className="text-primary-dark underline"
                            to={REGISTRATION_ROUTES.base.routes.login.absolute + location.search}
                        >
                            {text}
                        </Link>
                    )}
                >
                    {GetLocale(locales["last-option"].credentials, language)}
                </RichText>
            }
        >
            <Input required autoFocus {...register("name")} label={<Locale>{locales.inputs.name.label}</Locale>} errorMessage={message(errors.name?.message)} />
            <Input required {...register("username")} label={<Locale>{locales.inputs.username.label}</Locale>} errorMessage={message(errors.username?.message)} />
            <Input required type="email" {...register("email")} label={<Locale>{locales.inputs.email.label}</Locale>} errorMessage={message(errors.email?.message)} />
            <PasswordInput required {...register("password")} label={<Locale>{locales.inputs.password.label}</Locale>} errorMessage={message(errors.password?.message)} />
            <PasswordInput required {...register("confirm-password")} label={<Locale>{locales.inputs["confirm-password"].label}</Locale>} errorMessage={message(errors["confirm-password"]?.message)} />
            <Checkbox
                required
                {...register("terms-and-conditions")}
                errorMessage={message(errors["terms-and-conditions"]?.message)}
                label={
                    <RichText
                        ExtractedTextRenders={(text) => (
                            <Link className="underline" to={REGISTRATION_ROUTES.base.routes["terms-and-conditions"].absolute}>
                                {text}
                            </Link>
                        )}
                    >
                        {GetLocale(locales.inputs["terms-and-conditions"].label, language)}
                    </RichText>
                }
            />
            {failed && (
                <p role="alert" className="font-bold">
                    {GetLocale(SHORT.failed, language)}
                </p>
            )}
            <span className="sr-only">{GetLocale(shell.signup, language)}</span>
        </Form>
    );
};
