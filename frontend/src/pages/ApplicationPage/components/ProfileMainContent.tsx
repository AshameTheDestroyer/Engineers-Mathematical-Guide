import { FC, useState } from "react";
import { ProfileHeader } from "./ProfileHeader";
import { Gender } from "@/schemas/SignupSchema";
import { Title } from "@/components/Title/Title";
import { Locale } from "@/components/Locale/Locale";
import { Flexbox } from "@/components/Flexbox/Flexbox";
import { Button } from "@/components/Button/Button";
import { DetailedUserDTO } from "@/schemas/UserSchema";
import { ProfileAvatar } from "./ProfileAvatar";
import { ProfileInformation } from "./ProfileInformation";
import { RelatedUsersDisplay } from "./RelatedUsersDisplay";
import { EditProfileModal } from "./EditProfileModal";
import { useMain } from "@/contexts";
import { useUserAction } from "@/hooks/useUserAction";
import { ToggleFollow } from "@/services/Backend";
import { useGetFollowers } from "@/services/Users/useGetFollowers";
import { useGetFollowees } from "@/services/Users/useGetFollowees";
import { useGetCoursesByIDs } from "@/services/Courses/useGetCoursesByIDs";
import { useLocalization } from "@/components/LocalizationProvider/LocalizationProvider";
import { RelatedCoursesDisplay } from "@/pages/DiscoverPage/components/RelatedCoursesDisplay";

import follow_icon from "@icons/user_plus.svg";
import unfollow_icon from "@icons/user_minus.svg";

import locales from "@localization/profile_page.json";

export type ProfileMainContentProps = {
    user: DetailedUserDTO;
};

export const ProfileMainContent: FC<ProfileMainContentProps> = ({ user }) => {
    const { language, GetLocale, GetGenderedLocale } = useLocalization();
    const { myUser } = useMain();
    const { isPending, Run } = useUserAction();
    const [isEditing, setIsEditing] = useState(false);
    const isOwner = myUser?.username == user.username;
    const doIFollow = myUser?.followees.includes(user.username);

    const followersQuery = useGetFollowers(user);
    const followeesQuery = useGetFollowees(user);

    const finishedCoursesQuery = useGetCoursesByIDs(user["finished-courses"], {
        queryKey: ["get-finished-courses"],
    });

    const enrolledCoursesQuery = useGetCoursesByIDs(user["enrolled-courses"], {
        queryKey: ["get-enrolled-courses"],
    });

    const bookmarkedCoursesQuery = useGetCoursesByIDs(
        user["bookmarked-courses"],
        { queryKey: ["get-bookmarked-courses"] }
    );

    const skeletonArray = new Array(5).fill(null);

    const relatedUsers = [
        {
            query: followersQuery,
            locales: locales["related-users"].followers,
        },
        {
            query: followeesQuery,
            locales: locales["related-users"].followees,
        },
    ];

    const RenderedRelatedUsers = (usersData: (typeof relatedUsers)[number]) => {
        const errorLocales = locales["related-users-error"];
        return (
            <Flexbox className="lg:col-span-2" gap="4" direction="column">
                <Locale
                    className="text-lg font-bold"
                    variant="h2"
                    gender={user.gender as Gender}
                >
                    {usersData.locales.title}
                </Locale>
                <RelatedUsersDisplay
                    {...usersData.query}
                    skeletonArray={skeletonArray}
                    errorDisplay={{
                        title: GetLocale(errorLocales.title, language),
                        button: GetLocale(errorLocales.button, language),
                        paragraph: GetLocale(errorLocales.paragraph, language),
                    }}
                    emptyDisplay={{
                        title: GetLocale(
                            usersData.locales.empty.title,
                            language
                        ),
                        paragraph: GetGenderedLocale(
                            usersData.locales.empty.paragraph,
                            language,
                            user.gender
                        ).replace(/\*\*([^\*]+)\*\*/, `**"${user.name}"**`),
                    }}
                />
            </Flexbox>
        );
    };

    const courseGroups = [
        { query: enrolledCoursesQuery, title: language == "ar" ? "مقررات قيد الدراسة" : "Courses in progress", empty: user["enrolled-courses"].length == 0 },
        { query: finishedCoursesQuery, title: language == "ar" ? "مقررات مكتملة" : "Finished courses", empty: user["finished-courses"].length == 0 },
        { query: bookmarkedCoursesQuery, title: language == "ar" ? "المحفوظات" : "Bookmarks", empty: user["bookmarked-courses"].length == 0 },
    ];

    return (
        <Flexbox className="mx-auto w-full max-w-4xl" variant="main" direction="column" gap="5">
            <Title>{`${user.name} ${user.surname ?? ""}`}</Title>
            <Flexbox className="flex-wrap" gap="4" alignItems="center">
                <div className="h-16 w-16 shrink-0">
                    <ProfileAvatar
                        className="h-full w-full [&>div]:h-full [&>div]:w-full"
                        user={user}
                    />
                </div>
                <ProfileHeader user={user} />
                <Flexbox className="ms-auto" gap="3">
                    {isOwner ? (
                        <Button
                            variant="primary"
                            onClick={() => setIsEditing(true)}
                        >
                            <Locale>{locales.buttons["edit-profile"]}</Locale>
                        </Button>
                    ) : (
                        myUser != null && (
                            <Button
                                disabled={isPending}
                                variant={doIFollow ? "error" : "primary"}
                                icon={{
                                    placement: "left",
                                    source: doIFollow
                                        ? unfollow_icon
                                        : follow_icon,
                                }}
                                onClick={() =>
                                    Run(() => ToggleFollow(user.username))
                                }
                            >
                                <Locale>
                                    {doIFollow
                                        ? locales.buttons.unfollow
                                        : locales.buttons.follow}
                                </Locale>
                            </Button>
                        )
                    )}
                </Flexbox>
            </Flexbox>
            <p className="font-bold">
                {user.xp} XP · {user["day-streak"]}{" "}
                {language == "ar"
                    ? "يوم"
                    : user["day-streak"] == 1
                      ? "day"
                      : "days"}
            </p>
            <ProfileInformation user={user} />
            {courseGroups
                .filter((group) => !group.empty)
                .map((group) => (
                    <section key={group.title} className="flex flex-col gap-3">
                        <h2 className="text-lg font-bold">{group.title}</h2>
                        <RelatedCoursesDisplay
                            {...group.query}
                            skeletonArray={skeletonArray}
                            errorDisplay={{
                                title: GetLocale(
                                    locales["related-courses-error"].title,
                                    language
                                ),
                                button: GetLocale(
                                    locales["related-courses-error"].button,
                                    language
                                ),
                                paragraph: GetLocale(
                                    locales["related-courses-error"].paragraph,
                                    language
                                ),
                            }}
                            emptyDisplay={{ title: group.title, paragraph: "" }}
                        />
                    </section>
                ))}
            {(followersQuery.data?.length ?? 0) > 0 && (
                <RenderedRelatedUsers {...relatedUsers[0]} />
            )}
            {(followeesQuery.data?.length ?? 0) > 0 && (
                <RenderedRelatedUsers {...relatedUsers[1]} />
            )}
            {isOwner && myUser != null && (
                <EditProfileModal
                    user={myUser}
                    isOpen={isEditing}
                    setIsOpen={setIsEditing}
                />
            )}
        </Flexbox>
    );
};
