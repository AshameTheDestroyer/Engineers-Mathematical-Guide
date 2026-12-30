import { FC } from "react";
import { Table } from "@/components/Table/Table";
import { UserDTO, UserSchema } from "@/schemas/UserSchema";
import { ZodGetKeys } from "@/functions/Zod.GetKeys";
import { Flexbox } from "@/components/Flexbox/Flexbox";
import { SearchHeader } from "@/components/SearchHeader";
import { useGetUsers } from "@/services/Users/useGetUsers";
import { useSchematicSearch } from "@/hooks/useSchematicSearch";
import { GenderBadge } from "@/pages/ApplicationPage/components/GenderBadge";
import { ProfileAvatar } from "@/pages/ApplicationPage/components/ProfileAvatar";
import { DayStreakBadge } from "@/pages/ApplicationPage/components/DayStreakBadge";
import { useLocalization } from "@/components/LocalizationProvider/LocalizationProvider";

import { RecentActivity } from "../components/RecentActivity";
import { useAdminControls } from "../components/AdminEditor";
import { UserResource } from "../components/AdminResources";
import { useMain } from "@/contexts";
import { FindUserID } from "@/services/Admin";

import locales from "@localization/user_dashboard_page.json";

export const UserDashboardPage: FC = () => {
    const { language, GetLocale } = useLocalization();

    const { searchQuery, setSearchQuery, debouncedSearchQuery } =
        useSchematicSearch();

    const usersQuery = useGetUsers(debouncedSearchQuery);

    const { myUser } = useMain();
    const admin = useAdminControls<UserDTO>(UserResource, {
        GetID: (user) => FindUserID(user.username),
        canDelete: (user) => user.username != myUser?.username,
    });

    return (
        <Flexbox className="grow" variant="main" direction="column" gap="8">
            <SearchHeader
                buttons={admin.createButton}
                searchQuery={searchQuery}
                setSearchQuery={setSearchQuery}
                title={GetLocale(locales.title, language)}
                inputLabel={GetLocale(locales.inputs.search.label, language)}
            />

            <Table
                actions={admin.actions}
                className="max-h-[calc(100dvh-32rem)] min-h-64 grow [&_.cell[role=cell]]:place-content-center [&_.cell[role=cell]]:place-items-center"
                {...usersQuery}
                searchQuery={searchQuery}
                setSearchQuery={setSearchQuery}
                keys={ZodGetKeys(UserSchema).filter(
                    (key) => !["personal-image"].includes(key)
                )}
                prioritizedKeys={[
                    "avatar",
                    "name",
                    "surname",
                    "username",
                    "email",
                    "flag",
                    "country",
                    "day-streak",
                    "phone-number",
                    "gender",
                ]}
                keysClassNames={{
                    username: "[&[role=cell]]:[direction:ltr]",
                    "phone-number": "[&[role=cell]]:[direction:ltr]",
                    avatar: "[&[role=cell]]:place-content-center [&[role=cell]]:place-items-center",
                    flag: "[&[role=cell]]:place-content-center [&[role=cell]]:place-items-center grow min-w-max",
                }}
                loadingTypography={{
                    title: GetLocale(locales.table.loading.title, language),
                    paragraph: GetLocale(
                        locales.table.loading.paragraph,
                        language
                    ),
                }}
                errorTypography={{
                    title: GetLocale(locales.table.error.title, language),
                    button: GetLocale(locales.table.error.button, language),
                    paragraph: GetLocale(
                        locales.table.error.paragraph,
                        language
                    ),
                }}
                emptyTypography={{
                    title: GetLocale(locales.table.empty.title, language),
                    button: GetLocale(locales.table.empty.button, language),
                    paragraph: GetLocale(
                        locales.table.empty.paragraph,
                        language
                    ).replace(/\*\*([^\*]+)\*\*/, `**"${searchQuery}"**`),
                }}
                CellRenders={({ key, value }, datum) => {
                    switch (key) {
                        case "username":
                            return `@${value}`;
                        case "gender":
                            return <GenderBadge gender={value} />;
                        case "day-streak":
                            return <DayStreakBadge user={datum} />;
                        case "avatar":
                            return (
                                <ProfileAvatar
                                    className="scale-65 -m-3 aspect-square h-24"
                                    user={datum}
                                    flipType="hover"
                                />
                            );
                        case "flag":
                            return value ? (
                                <img
                                    className="w-[64px] drop-shadow-[3px_3px_1px_#0000004c]"
                                    src={`flags/${value}.svg`}
                                    width={64}
                                    height={64}
                                />
                            ) : null;
                    }
                }}
            />

            <RecentActivity />

            {admin.modal}
        </Flexbox>
    );
};
