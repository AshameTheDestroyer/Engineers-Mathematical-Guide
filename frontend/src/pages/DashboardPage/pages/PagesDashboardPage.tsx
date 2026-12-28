import { queryClient } from "@/contexts";
import { FC, useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/Button/Button";
import { Flexbox } from "@/components/Flexbox/Flexbox";
import { WebsitePageSlug } from "@/services/Backend";
import { Typography } from "@/components/Typography/Typography";
import { useLocalization } from "@/components/LocalizationProvider/LocalizationProvider";
import {
    AdminGet,
    AdminSave,
    Bilingual,
    ErrorMessage,
    ToBilingual,
} from "@/services/Admin";
import { BilingualField, useAdminLocale } from "../components/AdminEditor";

import locales from "@localization/routes.json";

const PageEditor: FC<{ slug: WebsitePageSlug; content: Bilingual }> = ({
    slug,
    content,
}) => {
    const T = useAdminLocale();
    const { language, GetLocale } = useLocalization();
    const [value, setValue] = useState(content);
    const [status, setStatus] = useState<{ error?: boolean; text: string }>();
    const [busy, setBusy] = useState(false);

    useEffect(() => setValue(content), [content.en, content.ar]);

    return (
        <form
            className="border-background-darker flex flex-col gap-3 rounded-2xl border-2 p-4"
            onSubmit={async (e) => {
                e.preventDefault();
                setBusy(true);
                setStatus(undefined);
                try {
                    await AdminSave("pages", slug, { content: value });
                    await queryClient.invalidateQueries({
                        queryKey: ["get-website-page", slug],
                    });
                    await queryClient.invalidateQueries({
                        queryKey: ["admin-pages"],
                    });
                    setStatus({ text: T("saved") });
                } catch (error) {
                    setStatus({ error: true, text: ErrorMessage(error) });
                } finally {
                    setBusy(false);
                }
            }}
        >
            <Typography variant="h2" className="text-xl font-bold">
                {GetLocale(locales[slug], language)}
            </Typography>
            <BilingualField
                name={`page-${slug}`}
                label={T("content")}
                value={value}
                required
                multiline
                rows={6}
                onChange={(next) => {
                    setValue(next);
                    setStatus(undefined);
                }}
            />
            <div className="flex items-center justify-end gap-3">
                {status && (
                    <span
                        role={status.error ? "alert" : "status"}
                        className={
                            status.error ? "text-vibrant-red-normal" : ""
                        }
                    >
                        {status.text}
                    </span>
                )}
                <Button type="submit" variant="primary" disabled={busy}>
                    {T("save")}
                </Button>
            </div>
        </form>
    );
};

export const PagesDashboardPage: FC = () => {
    const T = useAdminLocale();
    const { language, GetLocale } = useLocalization();
    const { data, error } = useQuery({
        queryKey: ["admin-pages"],
        queryFn: () =>
            AdminGet<Array<{ slug: WebsitePageSlug; content: Bilingual }>>(
                "/pages"
            ),
    });

    return (
        <Flexbox className="grow" variant="main" direction="column" gap="8">
            <Typography variant="h1" className="text-2xl font-bold">
                {GetLocale(locales["pages-dashboard"], language)}
            </Typography>
            {error && <p role="alert">{ErrorMessage(error)}</p>}
            {data == null && !error && <p>{T("loading")}</p>}
            {data?.map((page) => (
                <PageEditor
                    key={page.slug}
                    slug={page.slug}
                    content={ToBilingual(page.content)}
                />
            ))}
        </Flexbox>
    );
};
