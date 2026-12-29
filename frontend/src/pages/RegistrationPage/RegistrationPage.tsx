import { FC } from "react";
import { Outlet } from "react-router-dom";
import { Page } from "@/components/Page/Page";
import { AppShell } from "@/components/AppShell/AppShell";
import { useDefaultRoute } from "@/hooks/useDefaultRoute";
import { REGISTRATION_ROUTES } from "@/routes/registration.routes";
import { useScrollRestoration } from "@/hooks/useScrollRestoration";

export const RegistrationPage: FC = () => {
    useScrollRestoration();
    useDefaultRoute(
        REGISTRATION_ROUTES.base.href,
        REGISTRATION_ROUTES.base.routes.signup.href
    );

    return (
        <AppShell registration>
            <Page className="mx-auto w-full max-w-lg p-0">
                <Outlet />
            </Page>
        </AppShell>
    );
};
