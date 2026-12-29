import { FC } from "react";
import { Flexbox } from "@/components/Flexbox/Flexbox";
import { SearchHeader } from "@/components/SearchHeader";
import { useGetUsers } from "@/services/Users/useGetUsers";
import { useSchematicSearch } from "@/hooks/useSchematicSearch";
import { useLocalization } from "@/components/LocalizationProvider/LocalizationProvider";
import { useAdminControls } from "../components/AdminEditor";
import { UserResource } from "../components/AdminResources";
import { useMain } from "@/contexts";
import { FindUserID } from "@/services/Admin";
import { AdminRecordList } from "../components/AdminRecordList";
import { UserDTO } from "@/schemas/UserSchema";

import locales from "@localization/user_dashboard_page.json";

export const UserDashboardPage: FC = () => {
    const { language, GetLocale } = useLocalization();
    const { searchQuery, setSearchQuery, debouncedSearchQuery } = useSchematicSearch();
    const usersQuery = useGetUsers(debouncedSearchQuery);
    const { myUser } = useMain();
    const admin = useAdminControls<UserDTO>(UserResource, {
        GetID: (user) => FindUserID(user.username),
        canDelete: (user) => user.username != myUser?.username,
    });

    return (
        <Flexbox className="grow" variant="main" direction="column" gap="6">
            <SearchHeader
                buttons={admin.createButton}
                searchQuery={searchQuery}
                setSearchQuery={setSearchQuery}
                title={GetLocale(locales.title, language)}
                inputLabel={GetLocale(locales.inputs.search.label, language)}
            />
            {usersQuery.isError && <p role="alert">{language == "ar" ? "تعذّر تحميل المستخدمين." : "Users could not be loaded."}</p>}
            <AdminRecordList
                items={usersQuery.data ?? []}
                name={(user) => `${user.name}${user.surname ? ` ${user.surname}` : ""}`}
                detail={(user) => `@${user.username} · ${user.email}`}
                actions={admin.actions}
                moreLabel={language == "ar" ? "المزيد" : "More"}
                empty={language == "ar" ? "لا يوجد مستخدمون." : "No users."}
            />
            {admin.modal}
        </Flexbox>
    );
};
