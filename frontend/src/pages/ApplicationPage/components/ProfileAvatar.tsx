import { useStudyText } from "@/hooks/useStudyText";
import { AppImage } from "@/services/AppImage";
import { FC, useMemo } from "react";
import { UserDTO } from "@/schemas/UserSchema";
import { Image } from "@/components/Image/Image";
import { useOutlines } from "@/hooks/useOutlines";
import { ComponentProps } from "@/types/ComponentProps";
import { useThemeMode } from "@/components/ThemeModeProvider/ThemeModeProvider";
import {
    FlippableContainer,
    FlippableContainerProps,
} from "@/components/FlippableContainer/FlippableContainer";

const default_avatar = AppImage("default_avatar.png");
const default_personal_image = AppImage("default_personal_image.png");

export type ProfileAvatarProps = {
    user?: UserDTO;
} & ComponentProps<HTMLDivElement> &
    Omit<FlippableContainerProps, "frontChild" | "backChild">;

export const ProfileAvatar: FC<ProfileAvatarProps> = ({
    id,
    ref,
    user,
    children,
    className,
    ...props
}) => {
    const StudyText = useStudyText();
    const { isDarkThemed } = useThemeMode();

    const primaryOutlines = useOutlines([
        "3px var(--color-primary-dark)",
        "6px var(--color-primary-normal)",
        "3px var(--color-primary-dark)",
    ]);

    const tertiaryOutlines = useOutlines([
        `3px var(--color-tertiary-${isDarkThemed ? "normal" : "dark"})`,
        `6px var(--color-tertiary-${isDarkThemed ? "light" : "normal"})`,
        `3px var(--color-tertiary-${isDarkThemed ? "normal" : "dark"})`,
    ]);

    const [avatarHue, personalImageHue] = useMemo(() => {
        const hash = user?.username.hash() ?? 0;
        return [hash % 360, (hash * 2) % 360];
    }, [user?.username]);

    return (
        <FlippableContainer
            id={id}
            ref={ref}
            className={className}
            flipType="click"
            frontChild={
                <Image
                    className="overflow-visible! [&>img]:bg-background-normal [&>img]:rounded-full"
                    source={user?.avatar ?? default_avatar}
                    alternative={StudyText("image-profile", user?.name)}
                    style={{
                        boxShadow: primaryOutlines,
                        filter:
                            user?.avatar == null
                                ? `hue-rotate(${avatarHue}deg)`
                                : "",
                    }}
                />
            }
            backChild={
                <Image
                    className="overflow-visible! [&>img]:bg-background-normal [&>img]:rounded-full"
                    source={user?.["personal-image"] ?? default_personal_image}
                    alternative={StudyText("image-profile", user?.name)}
                    style={{
                        boxShadow: tertiaryOutlines,
                        filter:
                            user?.["personal-image"] == null
                                ? `hue-rotate(${personalImageHue}deg)`
                                : "",
                    }}
                />
            }
            {...props}
        >
            {children}
        </FlippableContainer>
    );
};
