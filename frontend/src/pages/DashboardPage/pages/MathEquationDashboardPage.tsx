import { FC } from "react";
import { Flexbox } from "@/components/Flexbox/Flexbox";
import { SearchHeader } from "@/components/SearchHeader";
import { useSchematicSearch } from "@/hooks/useSchematicSearch";
import { useGetMathEquations } from "@/services/MathEquations/useGetMathEquations";
import { useLocalization } from "@/components/LocalizationProvider/LocalizationProvider";
import { MathExpression } from "@/components/MathExpression/MathExpression";
import { useAdminControls } from "../components/AdminEditor";
import { MathEquationResource } from "../components/AdminResources";
import { AdminRecordList } from "../components/AdminRecordList";

import locales from "@localization/math_equation_dashboard_page.json";

export const MathEquationDashboardPage: FC = () => {
    const { language, GetLocale } = useLocalization();
    const { searchQuery, setSearchQuery, debouncedSearchQuery } = useSchematicSearch();
    const mathEquationsQuery = useGetMathEquations(debouncedSearchQuery);
    const admin = useAdminControls(MathEquationResource);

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
                items={mathEquationsQuery.data ?? []}
                name={(equation) => equation.title}
                detail={(equation) => <MathExpression>{equation.equation}</MathExpression>}
                actions={admin.actions}
                moreLabel={language == "ar" ? "المزيد" : "More"}
                empty={language == "ar" ? "لا توجد صيغ." : "No formulas."}
            />
            {admin.modal}
        </Flexbox>
    );
};
