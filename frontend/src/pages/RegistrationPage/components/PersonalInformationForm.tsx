import { z } from "zod";
import { Link } from "react-router-dom";
import { Form } from "@/components/Form/Form";
import { FC, ReactNode, useEffect, useState } from "react";
import { Input } from "@/components/Input/Input";
import { Locale } from "@/components/Locale/Locale";
import { Button } from "@/components/Button/Button";
import { Select } from "@/components/Select/Select";
import { RichText } from "@/components/RichText/RichText";
import { useSchematicForm } from "@/hooks/useSchematicForm";
import { StateButton } from "@/components/StateButton/StateButton";
import { REGISTRATION_ROUTES } from "@/routes/registration.routes";
import { CountrySelect } from "@/components/CountrySelect/CountrySelect";
import { useLocalization } from "@/components/LocalizationProvider/LocalizationProvider";
import {
    GenderEnum,
    SignupStepsDTO,
    SignupStepSchemas,
} from "@/schemas/SignupSchema";

import locales from "@localization/signup_page.json";
import profile_locales from "@localization/profile_page.json";

const EditProfileSchema = SignupStepSchemas["personal-information"].extend({
    // Seeded accounts can have no country, so editing a profile keeps it.
    country: z.string().optional().or(z.literal("")),
    gender: z.nativeEnum(GenderEnum).optional().or(z.literal("")),
    city: z.string().max(100).optional(),
    biography: z.string().max(500).optional(),
});

export type PersonalInformationDTO = SignupStepsDTO["personal-information"] & {
    city?: string;
    biography?: string;
};

export type PersonalInformationFormProps = {
    mutationProps: MutationProps;
    profile?: PersonalInformationDTO;
    SubmitData: (data: PersonalInformationDTO) => void;
    extraFields?: ReactNode;
};

export const PersonalInformationForm: FC<PersonalInformationFormProps> = ({
    profile,
    SubmitData,
    mutationProps,
    extraFields,
}) => {
    const { GetLocale, GetErrorLocale, language } = useLocalization();
    const [country, setCountry] = useState<Country>();

    const {
        reset,
        register,
        setValue,
        handleSubmit,
        formState: { errors },
    } = useSchematicForm<PersonalInformationDTO>(
        profile == null
            ? SignupStepSchemas["personal-information"]
            : (EditProfileSchema as unknown as z.ZodSchema<PersonalInformationDTO>),
        { defaultValues: profile }
    );

    useEffect(() => {
        if (
            profile == null ||
            country == null ||
            country.name == profile.country
        ) {
            return;
        }

        setValue("phone-number", country["dialling-code"]);
    }, [country]);

    return (
        <Form
            className="[&>main]:grid-cols-[repeat(auto-fill,minmax(12rem,1fr))] [&>main]:gap-x-4"
            onSubmit={handleSubmit(SubmitData)}
            title={
                <Locale variant="h1" className="text-xl font-bold">
                    {profile == null
                        ? locales.title["personal-information"]
                        : profile_locales.buttons["edit-profile"]}
                </Locale>
            }
            buttons={
                <>
                    {profile == null && (
                        <Button type="reset" onClick={(_e) => reset()}>
                            <Locale>{locales.buttons.clear}</Locale>
                        </Button>
                    )}
                    <StateButton
                        type="submit"
                        variant="primary"
                        {...mutationProps}
                    >
                        <Locale>
                            {profile == null
                                ? locales.buttons.finish
                                : profile_locales.buttons.save}
                        </Locale>
                    </StateButton>
                </>
            }
            lastOptions={
                profile != null ? undefined : (
                    <RichText
                        variant="p"
                        ExtractedTextRenders={(text) => (
                            <Link
                                className="text-primary-normal underline"
                                to={`${REGISTRATION_ROUTES.base.routes.signup.absolute}?step=credentials`}
                            >
                                {text}
                            </Link>
                        )}
                    >
                        {GetLocale(
                            locales["last-option"]["personal-information"],
                            language
                        )}
                    </RichText>
                )
            }
        >
            <Input
                required
                autoFocus
                autoComplete="off"
                {...register("username")}
                label={<Locale>{locales.inputs.username.label}</Locale>}
                errorMessage={GetErrorLocale(
                    errors.username?.message,
                    locales.inputs.username.errors,
                    language
                )}
                placeholder={GetLocale(
                    locales.inputs.username.placeholder,
                    language
                )}
            />
            <Input
                required
                autoComplete="off"
                {...register("name")}
                label={<Locale>{locales.inputs.name.label}</Locale>}
                errorMessage={GetErrorLocale(
                    errors.name?.message,
                    locales.inputs.name.errors,
                    language
                )}
                placeholder={GetLocale(
                    locales.inputs.name.placeholder,
                    language
                )}
            />
            <Input
                autoComplete="off"
                {...register("surname")}
                label={<Locale>{locales.inputs.surname.label}</Locale>}
                errorMessage={GetErrorLocale(
                    errors.surname?.message,
                    locales.inputs.surname.errors,
                    language
                )}
                placeholder={GetLocale(
                    locales.inputs.surname.placeholder,
                    language
                )}
            />
            <Input
                className="[&>input]:[direction:ltr]"
                autoComplete="off"
                {...register("phone-number")}
                label={<Locale>{locales.inputs["phone-number"].label}</Locale>}
                errorMessage={GetErrorLocale(
                    errors["phone-number"]?.message,
                    locales.inputs["phone-number"].errors,
                    language
                )}
                placeholder={GetLocale(
                    locales.inputs["phone-number"].placeholder,
                    language
                )}
            />
            <Select
                placeholderOfNone={language == "ar" ? "بدون تحديد" : "Not set"}
                {...register("gender")}
                value={profile?.gender}
                options={Object.getEnumValues(GenderEnum)}
                label={<Locale>{locales.inputs.gender.label}</Locale>}
                RendersOptions={(option) =>
                    GetLocale(locales.inputs.gender.values[option], language)
                }
                errorMessage={GetErrorLocale(
                    errors.gender?.message,
                    locales.inputs.gender.errors,
                    language
                )}
            />
            <CountrySelect
                autoComplete="off"
                {...register("country")}
                initialCountry={profile?.country}
                onCountryChange={setCountry}
                label={<Locale>{locales.inputs.country.label}</Locale>}
                errorMessage={GetErrorLocale(
                    errors.country?.message,
                    locales.inputs.country.errors,
                    language
                )}
            />
            {profile != null && (
                <Input
                    autoComplete="off"
                    maxLength={100}
                    {...register("city")}
                    label={<Locale>{profile_locales.information.city}</Locale>}
                />
            )}
            {profile != null && (
                <Input
                    className="col-span-full"
                    autoComplete="off"
                    maxLength={500}
                    {...register("biography")}
                    label={
                        <Locale gender={profile.gender}>
                            {profile_locales.information.biography}
                        </Locale>
                    }
                />
            )}
            {extraFields}
        </Form>
    );
};
