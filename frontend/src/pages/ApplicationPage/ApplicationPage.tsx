import { FC } from "react";
import { Outlet } from "react-router-dom";
import { Page } from "@/components/Page/Page";
import { AppShell } from "@/components/AppShell/AppShell";
import { useDefaultRoute } from "@/hooks/useDefaultRoute";
import { APPLICATION_ROUTES } from "@/routes/application.routes";
import { useScrollRestoration } from "@/hooks/useScrollRestoration";
import { OfflineModal } from "@/components/OfflineModal/OfflineModal";
import { EnvironmentVariables } from "@/managers/EnvironmentVariables";
import { ExaminationDisclaimerModal } from "../DiscoverPage/components/ExaminationDisclaimerModal";

export const ApplicationPage: FC = () => {
    useScrollRestoration();
    useDefaultRoute(
        APPLICATION_ROUTES.base.href,
        APPLICATION_ROUTES.base.routes.home.href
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
