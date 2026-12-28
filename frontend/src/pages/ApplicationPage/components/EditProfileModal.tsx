import { Dispatch, FC, SetStateAction, useEffect } from "react";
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

import countries from "@json/countries.json";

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

    useEffect(() => {
        if (!isOpen) {
            return;
        }
        mutation.reset();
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
        countries.find((item) => item.code.toLowerCase() == user.flag)?.name ??
        user.country;

    async function SubmitData(data: PersonalInformationDTO) {
        try {
            await mutation.mutateAsync({
                ...data,
                country: data.country == country ? user.country : data.country,
            });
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
            className="bg-background-light w-[min(40rem,92vw)] max-sm:p-4"
            hasCloseButton
            isOpen={isOpen}
            setIsOpen={setIsOpen}
            closeButtonProps={{ isSquare: true }}
        >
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
                mutationProps={Object.pick(
                    mutation,
                    "reset",
                    "isError",
                    "isPending",
                    "isSuccess"
                )}
            />
        </Modal>
    );
};
