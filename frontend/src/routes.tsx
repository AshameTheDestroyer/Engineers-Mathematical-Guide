import { Route } from "react-router-dom";
import { TestRoute } from "./routes/test.routes";
import { WebsiteRoute } from "./routes/website.routes";
import { DiscoverRoute } from "./routes/discover.routes";
import { ComposeRoutes } from "./functions/ComposeRoutes";
import { DashboardRoute } from "./routes/dashboard.routes";
import { ApplicationRoute } from "./routes/application.routes";
import {
    RegistrationRoute,
    ResetPasswordRoute,
} from "./routes/registration.routes";
import { NotFoundPage } from "./pages/NotFoundPage/NotFoundPage";

export const Routes = [
    TestRoute,
    WebsiteRoute,
    DiscoverRoute,
    DashboardRoute,
    ApplicationRoute,
    RegistrationRoute,
    ResetPasswordRoute,
    () => <Route path="*" element={<NotFoundPage />} />,
];

export const RootRoutes = ComposeRoutes(...Routes);
