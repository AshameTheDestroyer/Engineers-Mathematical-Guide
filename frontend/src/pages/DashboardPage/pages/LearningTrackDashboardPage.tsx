import { FC } from "react";
import { Flexbox } from "@/components/Flexbox/Flexbox";
import { SearchHeader } from "@/components/SearchHeader";
import { useSchematicSearch } from "@/hooks/useSchematicSearch";
import { useGetLearningTracks } from "@/services/LearningTracks/useGetLearningTracks";
import { useLocalization } from "@/components/LocalizationProvider/LocalizationProvider";
import { useAdminControls } from "../components/AdminEditor";
import { LearningTrackResource } from "../components/AdminResources";
import { AdminRecordList } from "../components/AdminRecordList";

import locales from "@localization/learning_track_dashboard_page.json";

export const LearningTrackDashboardPage: FC = () => {
    const { language, GetLocale } = useLocalization();
    const { searchQuery, setSearchQuery, debouncedSearchQuery } = useSchematicSearch();
    const learningTracksQuery = useGetLearningTracks(debouncedSearchQuery);
    const admin = useAdminControls(LearningTrackResource);

    return (
        <Flexbox className="grow" variant="main" direction="column" gap="6">
            <SearchHeader
                buttons={admin.createButton}
                searchQuery={searchQuery}
                setSearchQuery={setSearchQuery}
                title={GetLocale(locales.title, language)}
                inputLabel={GetLocale(locales.inputs.search.label, language)}
            />
            <AdminRecordList
                items={learningTracksQuery.data ?? []}
                name={(track) => track.title}
                detail={(track) => language == "ar" ? `المقررات: ${track["courses-count"]}` : `Courses: ${track["courses-count"]}`}
                actions={admin.actions}
                moreLabel={language == "ar" ? "المزيد" : "More"}
                empty={language == "ar" ? "لا توجد مسارات." : "No tracks."}
            />
            {admin.modal}
        </Flexbox>
    );
};
