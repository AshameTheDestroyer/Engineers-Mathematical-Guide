import { FC } from "react";
import { twJoin } from "tailwind-merge";
import { useClipboard } from "@/hooks/useClipboard";
import { Flexbox } from "@/components/Flexbox/Flexbox";
import { DetailedUserDTO } from "@/schemas/UserSchema";
import { Typography } from "@/components/Typography/Typography";
import { useLocalization } from "@/components/LocalizationProvider/LocalizationProvider";

export type ProfileHeaderProps = {
    user: DetailedUserDTO;
};

export const ProfileHeader: FC<ProfileHeaderProps> = ({ user }) => {
    const { direction } = useLocalization();
    const { CopyToClipboard } = useClipboard();

    return (
        <Flexbox className="min-w-0" gap="2" direction="column">
            <Typography
                className={twJoin(
                    direction == "rtl" ? "text-end" : "",
                    "overflow-hidden overflow-ellipsis whitespace-nowrap text-nowrap text-2xl font-bold max-md:text-xl"
                )}
                dir="auto"
                variant="h1"
            >
                {user.name} {user.surname}
            </Typography>
            <Typography
                className={twJoin(
                    direction == "rtl" ? "text-end" : "",
                    "text-primary-normal w-fit cursor-pointer overflow-hidden overflow-ellipsis whitespace-nowrap text-nowrap text-xl font-bold max-md:text-lg"
                )}
                dir="ltr"
                variant="h2"
                onClick={(_e) => CopyToClipboard(`@${user.username}`)}
            >
                @{user.username}
            </Typography>
        </Flexbox>
    );
};
