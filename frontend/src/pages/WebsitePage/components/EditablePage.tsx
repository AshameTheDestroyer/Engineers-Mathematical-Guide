import { FC } from "react";
import { useQuery } from "@tanstack/react-query";
import { Flexbox } from "@/components/Flexbox/Flexbox";
import { FetchWebsitePage, WebsitePageSlug } from "@/services/Backend";
import { useLocalization } from "@/components/LocalizationProvider/LocalizationProvider";

import locales from "@localization/routes.json";

export const EditablePage: FC<{ slug: WebsitePageSlug }> = ({ slug }) => {
    const { language, GetLocale } = useLocalization();
    const { data } = useQuery({
        queryKey: ["get-website-page", slug],
        queryFn: () => FetchWebsitePage(slug),
    });

    return (
        <Flexbox className="grow" variant="main" direction="column" gap="8">
            <div className="whitespace-pre-line" dir="auto">
                {data ?? GetLocale(locales[slug], language)}
            </div>
        </Flexbox>
    );
};
