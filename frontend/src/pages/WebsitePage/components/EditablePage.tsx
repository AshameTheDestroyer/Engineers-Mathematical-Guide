import { FC } from "react";
import { useQuery } from "@tanstack/react-query";
import { Flexbox } from "@/components/Flexbox/Flexbox";
import { FetchWebsitePage, WebsitePageSlug } from "@/services/Backend";
import { PageIsEmpty } from "@/components/AppShell/AppShell";
import { Button } from "@/components/Button/Button";
import { useLocalization } from "@/components/LocalizationProvider/LocalizationProvider";


export const EditablePage: FC<{ slug: WebsitePageSlug }> = ({ slug }) => {
    const { language } = useLocalization();
    const { data } = useQuery({
        queryKey: ["get-website-page", slug],
        queryFn: () => FetchWebsitePage(slug),
    });

    return (
        <Flexbox className="grow" variant="main" direction="column" gap="8">
            {PageIsEmpty(data, slug) ? (
                <div className="flex flex-col gap-3">
                    <p>{language == "ar" ? "هذه الصفحة غير متاحة بعد." : "This page is not available yet."}</p>
                    <Button link="/website">{language == "ar" ? "الذهاب إلى الرئيسية" : "Go to Home"}</Button>
                </div>
            ) : (
                <div className="whitespace-pre-line" dir="auto">{data}</div>
            )}
        </Flexbox>
    );
};
