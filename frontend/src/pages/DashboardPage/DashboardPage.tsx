import { FC } from "react";
import { useMain } from "@/contexts";
import { Page } from "@/components/Page/Page";
import { Navigate, Outlet } from "react-router-dom";
import { AppShell } from "@/components/AppShell/AppShell";
import { useDefaultRoute } from "@/hooks/useDefaultRoute";
import { DASHBOARD_ROUTES } from "@/routes/dashboard.routes";
import { APPLICATION_ROUTES } from "@/routes/application.routes";
import { useScrollRestoration } from "@/hooks/useScrollRestoration";
import { OfflineModal } from "@/components/OfflineModal/OfflineModal";
import { EnvironmentVariables } from "@/managers/EnvironmentVariables";

export const DashboardPage: FC = () => {
    const { myUser } = useMain();

    useScrollRestoration();
    useDefaultRoute(
        DASHBOARD_ROUTES.base.href,
        DASHBOARD_ROUTES.base.routes["course-dashboard"].href
    );

    if (!DASHBOARD_ROUTES.base.renderingPredicate(myUser)) {
        return <Navigate to={APPLICATION_ROUTES.base.absolute} />;
    }

    return (
        <AppShell>
            <Page className="p-0">
                <Outlet />
                {EnvironmentVariables.ENVIRONMENT == "production" && (
                    <OfflineModal />
                )}
            </Page>
        </AppShell>
    );
};
