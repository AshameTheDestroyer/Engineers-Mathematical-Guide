import { FC } from "react";
import { Flexbox } from "@/components/Flexbox/Flexbox";
import { DetailedUserDTO } from "@/schemas/UserSchema";
import { Typography } from "@/components/Typography/Typography";
import { useLocalization } from "@/components/LocalizationProvider/LocalizationProvider";
import { useGetLearningTrackByID } from "@/services/LearningTracks/useGetLearningTrackByID";
import { DISCOVER_ROUTES } from "@/routes/discover.routes";
import { useNavigate } from "react-router-dom";

import countries from "@json/countries.json";
import countries_locales from "@localization/countries.json";

export type ProfileInformationProps = {
    user: DetailedUserDTO;
};

function CountryName(user: DetailedUserDTO, language: string) {
    const match = countries.find(
        (item) =>
            item.name == user.country ||
            item.code.toLowerCase() == user.country.toLowerCase() ||
            item.code.toLowerCase() == user.flag
    );
    if (match == null) {
        return user.country;
    }
    if (language != "ar") {
        return match.name;
    }
    const key = match.name.toLowerCase().replaceAll(" ", "-") as keyof typeof countries_locales;
    return countries_locales[key]?.ar ?? match.name;
}

export const ProfileInformation: FC<ProfileInformationProps> = ({ user }) => {
    const Navigate = useNavigate();
    const { language, GetGenderedLocale } = useLocalization();

    const { data: specialization } = useGetLearningTrackByID(
        user.specialization,
        { enabled: user.specialization != null }
    );

    const country = CountryName(user, language);
    const location = [user.city, country].filter(Boolean).join(" - ");
    const details = [user.email, location, user["phone-number"]].filter(
        (text) => text != null && text != ""
    );

    const social = [
        user.followers.length > 0
            ? `${user.followers.length} ${GetGenderedLocale(
                  { en: "Followers", ar: "متابعون" },
                  language,
                  user.gender
              )}`
            : "",
        user.followees.length > 0
            ? `${user.followees.length} ${
                  language == "ar" ? "يتابعهم" : "Following"
              }`
            : "",
    ].filter(Boolean);

    return (
        <Flexbox gap="3" direction="column">
            {social.length > 0 && (
                <Typography variant="p">{social.join(" · ")}</Typography>
            )}
            {specialization != null && (
                <Typography
                    className="text-primary-normal w-fit cursor-pointer font-bold"
                    variant="p"
                    onClick={() =>
                        Navigate(
                            DISCOVER_ROUTES.base.routes.learningTrackID.MapVariable(
                                specialization.id
                            )
                        )
                    }
                >
                    {specialization.title}
                </Typography>
            )}
            {details.length > 0 && (
                <Flexbox gap="1" direction="column">
                    {details.map((text) => (
                        <Typography key={text} variant="p" dir="auto">
                            {text}
                        </Typography>
                    ))}
                </Flexbox>
            )}
            {user.biography != null && user.biography != "" && (
                <Typography className="text-justify" variant="p" dir="auto">
                    {user.biography}
                </Typography>
            )}
        </Flexbox>
    );
};
