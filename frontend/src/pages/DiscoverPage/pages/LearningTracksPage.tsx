import { FC } from "react";
import { Button } from "@/components/Button/Button";
import { Locale } from "@/components/Locale/Locale";
import { Flexbox } from "@/components/Flexbox/Flexbox";
import { SearchHeader } from "@/components/SearchHeader";
import { useSchematicSearch } from "@/hooks/useSchematicSearch";
import { LearningTracksDisplay } from "../components/LearningTracksDisplay";
import { useGetLearningTracks } from "@/services/LearningTracks/useGetLearningTracks";
import { useLocalization } from "@/components/LocalizationProvider/LocalizationProvider";
import { SearchResultDisplay } from "@/components/SearchResultDisplay/SearchResultDisplay";
import { EnglishOnly } from "@/functions/EnglishOnly";

import locales from "@localization/learning_tracks_page.json";
import shell from "@localization/shell.json";

export const LearningTracksPage: FC = () => {
    const { language, GetLocale } = useLocalization();

    const { searchQuery, setSearchQuery, debouncedSearchQuery } =
        useSchematicSearch();

    const {
        refetch,
        isError,
        isLoading,
        data: learningTracks,
    } = useGetLearningTracks(debouncedSearchQuery);

    const skeletonArray = new Array(20).fill(null);
    const listed = learningTracks?.filter((track) => track["courses-count"] >= 2);
    const englishOnly = listed?.some(
        (track) =>
            EnglishOnly(language, track.title) ||
            EnglishOnly(language, track.description) ||
            EnglishOnly(language, track["detailed-description"])
    );

    return (
        <Flexbox className="grow" variant="main" direction="column" gap="8">
            <SearchHeader
                searchQuery={searchQuery}
                setSearchQuery={setSearchQuery}
                title={GetLocale(locales.title, language)}
                inputLabel={GetLocale(locales.inputs.search.label, language)}
            />
            {englishOnly && (
                <p className="font-bold">
                    {GetLocale(shell["english-only"], language)}
                </p>
            )}
            <Flexbox className="flex flex-col pt-10">
                {isLoading || learningTracks == null ? (
                    <LearningTracksDisplay
                        isSkeleton
                        learningTracks={skeletonArray}
                    />
                ) : isError ? (
                    <SearchResultDisplay
                        className="grow"
                        iconType="error"
                        title={GetLocale(locales.display.error.title, language)}
                        paragraph={GetLocale(
                            locales.display.error.paragraph,
                            language
                        )}
                        buttons={
                            <Button onClick={(_e) => refetch()}>
                                <Locale>{locales.display.error.button}</Locale>
                            </Button>
                        }
                    />
                ) : (listed?.length ?? 0) == 0 ? (
                    <SearchResultDisplay
                        className="grow"
                        iconType="empty"
                        title={language == "ar" ? "لا توجد مسارات بعد" : "No tracks to show"}
                        paragraph={language == "ar" ? "لا يوجد مسار فيه مقرران منشوران بعد." : "No track has two published courses yet."}
                        buttons={<Button link="/discover/courses">{language == "ar" ? "الذهاب إلى المقررات" : "Go to Courses"}</Button>}
                    />
                ) : learningTracks.length == 0 ? (
                    <SearchResultDisplay
                        className="grow"
                        iconType="empty"
                        title={GetLocale(locales.display.empty.title, language)}
                        paragraph={GetLocale(
                            locales.display.empty.paragraph,
                            language
                        ).replace(
                            /\*\*([^\*]+)\*\*/,
                            `**"${debouncedSearchQuery}"**`
                        )}
                        buttons={
                            <Button onClick={(_e) => setSearchQuery("")}>
                                <Locale>{locales.display.empty.button}</Locale>
                            </Button>
                        }
                    />
                ) : (
                    <LearningTracksDisplay learningTracks={listed!} />
                )}
            </Flexbox>
        </Flexbox>
    );
};
