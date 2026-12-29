import { FC } from "react";
import { Outlet } from "react-router-dom";
import { Page } from "@/components/Page/Page";
import { AppShell } from "@/components/AppShell/AppShell";
import { useDefaultRoute } from "@/hooks/useDefaultRoute";
import { DISCOVER_ROUTES } from "@/routes/discover.routes";
import { useScrollRestoration } from "@/hooks/useScrollRestoration";
import { OfflineModal } from "@/components/OfflineModal/OfflineModal";
import { EnvironmentVariables } from "@/managers/EnvironmentVariables";
import { ExaminationDisclaimerModal } from "./components/ExaminationDisclaimerModal";

export const DiscoverPage: FC = () => {
    useScrollRestoration();
    useDefaultRoute(
        DISCOVER_ROUTES.base.href,
        DISCOVER_ROUTES.base.routes.courses.href
    );

    return (
        <AppShell>
            <Page className="p-0">
                <Outlet />
                {EnvironmentVariables.ENVIRONMENT == "production" && (
                    <>
                        <OfflineModal />
                        <ExaminationDisclaimerModal />
                    </>
                )}
            </Page>
        </AppShell>
    );
};
