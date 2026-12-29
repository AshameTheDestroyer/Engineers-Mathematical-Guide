import { FC } from "react";
import { Outlet } from "react-router-dom";
import { Page } from "@components/Page/Page";
import { AppShell } from "@/components/AppShell/AppShell";
import { useScrollRestoration } from "@/hooks/useScrollRestoration";

export const WebsitePage: FC = () => {
    useScrollRestoration();
    return (
        <AppShell>
            <Page className="overflow-x-clip p-0">
                <Outlet />
            </Page>
        </AppShell>
    );
};
