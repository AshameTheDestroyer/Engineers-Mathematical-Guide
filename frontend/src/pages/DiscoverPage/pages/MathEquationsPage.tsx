import { FC } from "react";
import { Button } from "@/components/Button/Button";
import { Locale } from "@/components/Locale/Locale";
import { Flexbox } from "@/components/Flexbox/Flexbox";
import { SearchHeader } from "@/components/SearchHeader";
import { useSchematicSearch } from "@/hooks/useSchematicSearch";
import { MathEquationsDisplay } from "../components/MathEquationsDisplay";
import { useGetMathEquations } from "@/services/MathEquations/useGetMathEquations";
import { useLocalization } from "@/components/LocalizationProvider/LocalizationProvider";
import { SearchResultDisplay } from "@/components/SearchResultDisplay/SearchResultDisplay";

import locales from "@localization/math_equations_page.json";

export const MathEquationsPage: FC = () => {
    const { language, GetLocale } = useLocalization();
    const { searchQuery, setSearchQuery, debouncedSearchQuery } = useSchematicSearch();
    const { refetch, isError, isLoading, data: mathEquations } = useGetMathEquations(debouncedSearchQuery);
    const skeletonArray = new Array(10).fill(null);

    return (
        <Flexbox gap="8" variant="main" direction="column" className="flex-grow">
            <SearchHeader
                searchQuery={searchQuery}
                setSearchQuery={setSearchQuery}
                title={language == "ar" ? "الصيغ" : "Formulas"}
                inputLabel={GetLocale(locales.inputs.search.label, language)}
            />
            {language == "ar" && (
                <p className="font-bold">{GetLocale({ en: "Available in English only", ar: "متاح بالإنجليزية فقط" }, language)}</p>
            )}
            <div dir={language == "ar" ? "ltr" : undefined} className="contents">
                <Flexbox className="grow" variant="main">
                    {isLoading || mathEquations == null ? (
                        <MathEquationsDisplay isSkeleton mathEquations={skeletonArray} />
                    ) : isError ? (
                        <SearchResultDisplay
                            className="grow"
                            iconType="error"
                            title={GetLocale(locales.display.error.title, language)}
                            paragraph={GetLocale(locales.display.error.paragraph, language)}
                            buttons={<Button onClick={() => refetch()}><Locale>{locales.display.error.button}</Locale></Button>}
                        />
                    ) : mathEquations.length == 0 ? (
                        <SearchResultDisplay
                            className="grow"
                            iconType="empty"
                            title={GetLocale(locales.display.empty.title, language)}
                            paragraph={GetLocale(locales.display.empty.paragraph, language).replace(/\*\*([^\*]+)\*\*/, `**"${debouncedSearchQuery}"**`)}
                            buttons={<Button onClick={() => setSearchQuery("")}><Locale>{locales.display.empty.button}</Locale></Button>}
                        />
                    ) : (
                        <MathEquationsDisplay mathEquations={mathEquations} />
                    )}
                </Flexbox>
            </div>
        </Flexbox>
    );
};
