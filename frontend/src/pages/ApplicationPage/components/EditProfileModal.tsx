import { Dispatch, FC, SetStateAction, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { RefreshUserData } from "@/contexts";
import { Modal } from "@/components/Modal/Modal";
import { DetailedUserDTO } from "@/schemas/UserSchema";
import { APPLICATION_ROUTES } from "@/routes/application.routes";
import { useUpdateProfileMutation } from "@/services/Users/useUpdateProfileMutation";
import {
    PersonalInformationDTO,
    PersonalInformationForm,
} from "@/pages/RegistrationPage/components/PersonalInformationForm";

import { ChangePasswordForm } from "./ChangePasswordForm";
import { ProfileImageField } from "./ProfileImageField";
import { ErrorMessage } from "@/services/Admin";
import { ProfileImageKind, SetProfileImage } from "@/services/Backend";
import { Button } from "@/components/Button/Button";
import { Locale } from "@/components/Locale/Locale";

import countries from "@json/countries.json";
import passwordLocales from "@localization/change_password.json";

export type EditProfileModalProps = {
    user: DetailedUserDTO;
    isOpen: boolean;
    setIsOpen: Dispatch<SetStateAction<boolean>>;
};

export const EditProfileModal: FC<EditProfileModalProps> = ({
    user,
    isOpen,
    setIsOpen,
}) => {
    const Navigate = useNavigate();
    const { profileID } =
        useParams<keyof typeof APPLICATION_ROUTES.base.routes>();
    const mutation = useUpdateProfileMutation();
    const [isChangingPassword, setIsChangingPassword] = useState(false);
    const [images, setImages] = useState<
        Partial<Record<ProfileImageKind, File | null>>
    >({});
    const [imageError, setImageError] = useState<string>();

    useEffect(() => {
        if (!isOpen) {
            return;
        }
        mutation.reset();
        setIsChangingPassword(false);
        setImages({});
        setImageError(undefined);
        const OnKeyDown = (e: KeyboardEvent) => {
            if (e.key == "Escape") {
                setIsOpen(false);
            }
        };
        document.addEventListener("keydown", OnKeyDown);
        return () => document.removeEventListener("keydown", OnKeyDown);
    }, [isOpen]);

    const country =
        countries.find((item) => item.name == user.country)?.name ??
        countries.find(
            (item) => item.code.toLowerCase() == user.country.toLowerCase()
        )?.name ??
        countries.find((item) => item.code.toLowerCase() == user.flag)?.name ??
        user.country;

    async function SubmitData(data: PersonalInformationDTO) {
        try {
            await mutation.mutateAsync({
                ...data,
                country:
                    data.country == country ? user.country : data.country,
                gender: data.gender || undefined,
            });
            setImageError(undefined);
            try {
                for (const kind of ["avatar", "banner"] as const) {
                    const change = images[kind];
                    if (change !== undefined) {
                        await SetProfileImage(kind, change);
                    }
                }
            } catch (error) {
                setImageError(ErrorMessage(error));
                mutation.reset();
                await RefreshUserData();
                return;
            }
            setIsOpen(false);
            if (profileID != null && data.username != profileID) {
                Navigate(APPLICATION_ROUTES.base.absolute);
            }
            await RefreshUserData();
        } catch (error) {
            console.error(error);
        }
    }

    return (
        <Modal
            className="bg-background-light max-h-[94dvh] w-[min(40rem,92vw)] overflow-y-auto max-sm:p-4"
            hasCloseButton
            isOpen={isOpen}
            setIsOpen={setIsOpen}
            closeButtonProps={{ isSquare: true }}
        >
            {isChangingPassword ? (
                <ChangePasswordForm
                    onBack={() => setIsChangingPassword(false)}
                />
            ) : (
                <>
                    <PersonalInformationForm
                        profile={{
                            username: user.username,
                            name: user.name,
                            surname: user.surname ?? "",
                            gender: user.gender,
                            country,
                            "phone-number": user["phone-number"],
                            city: user.city,
                            biography: user.biography,
                        }}
                        SubmitData={SubmitData}
                        extraFields={
                            <>
                                {(["avatar", "banner"] as const).map((kind) => (
                                    <ProfileImageField
                                        key={kind}
                                        kind={kind}
                                        current={user[kind]}
                                        change={images[kind]}
                                        onChange={(change) =>
                                            setImages((current) => ({
                                                ...current,
                                                [kind]: change,
                                            }))
                                        }
                                    />
                                ))}
                                {imageError && (
                                    <p
                                        role="alert"
                                        className="text-vibrant-red-normal col-span-full"
                                    >
                                        {imageError}
                                    </p>
                                )}
                            </>
                        }
                        mutationProps={Object.pick(
                            mutation,
                            "reset",
                            "isError",
                            "isPending",
                            "isSuccess"
                        )}
                    />
                    <Button
                        className="mt-4 self-start"
                        onClick={() => setIsChangingPassword(true)}
                    >
                        <Locale>{passwordLocales.title}</Locale>
                    </Button>
                </>
            )}
        </Modal>
    );
};
