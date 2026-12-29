import { FC, lazy } from "react";
import { Route } from "react-router-dom";
import { RoleEnum } from "@/schemas/UserSchema";
import { Title } from "@/components/Title/Title";
import { BuildRouter } from "@/functions/BuildRouter";
import { LazyPage } from "@/components/Lazy/components/LazyPage";
import { LazyComponent } from "@/components/Lazy/components/LazyComponent";
import { useLocalization } from "@/components/LocalizationProvider/LocalizationProvider";

import locales from "@localization/routes.json";

const DashboardPage = lazy(() =>
    import("../pages/DashboardPage/DashboardPage").then((module) => ({
        default: module.DashboardPage,
    }))
);
const UserDashboardPage = lazy(() =>
    import("../pages/DashboardPage/pages/UserDashboardPage").then((module) => ({
        default: module.UserDashboardPage,
    }))
);
const CourseDashboardPage = lazy(() =>
    import("../pages/DashboardPage/pages/CourseDashboardPage").then(
        (module) => ({ default: module.CourseDashboardPage })
    )
);
const CourseWorkspacePage = lazy(() =>
    import("../pages/DashboardPage/pages/CourseWorkspacePage").then(
        (module) => ({ default: module.CourseWorkspacePage })
    )
);
const LearningTrackDashboardPage = lazy(() =>
    import("../pages/DashboardPage/pages/LearningTrackDashboardPage").then(
        (module) => ({ default: module.LearningTrackDashboardPage })
    )
);
const MathEquationDashboardPage = lazy(() =>
    import("../pages/DashboardPage/pages/MathEquationDashboardPage").then(
        (module) => ({ default: module.MathEquationDashboardPage })
    )
);

const PagesDashboardPage = lazy(() =>
    import("../pages/DashboardPage/pages/PagesDashboardPage").then(
        (module) => ({ default: module.PagesDashboardPage })
    )
);

export const DASHBOARD_ROUTES = BuildRouter({
    base: {
        href: "/dashboard",
        renderingPredicate: (myUser) => myUser?.role == RoleEnum.admin,
        routes: {
            home: { href: "/website" },
            "user-dashboard": { href: "users" },
            "course-dashboard": { href: "courses" },
            courseWorkspace: {
                isVariable: true,
                href: "courses/:courseID",
                variables: ["courseID"] as const,
            },
            "learning-track-dashboard": { href: "learning-tracks" },
            "math-equation-dashboard": { href: "math-equations" },
            "pages-dashboard": { href: "pages" },
        },
    },
});

export const DashboardRoute: FC = () => {
    const { language, GetLocale } = useLocalization();

    return (
        <Route
            path={DASHBOARD_ROUTES.base.href}
            element={
                <LazyPage>
                    <DashboardPage />
                </LazyPage>
            }
        >
            <Route
                path={DASHBOARD_ROUTES.base.routes["user-dashboard"].href}
                element={
                    <LazyComponent>
                        <UserDashboardPage />
                        <Title>
                            {GetLocale(locales["user-dashboard"], language)}
                        </Title>
                    </LazyComponent>
                }
            />
            <Route
                path={DASHBOARD_ROUTES.base.routes["course-dashboard"].href}
                element={
                    <LazyComponent>
                        <CourseDashboardPage />
                        <Title>
                            {GetLocale(locales["course-dashboard"], language)}
                        </Title>
                    </LazyComponent>
                }
            />
            <Route
                path="courses/:courseID"
                element={
                    <LazyComponent>
                        <CourseWorkspacePage />
                    </LazyComponent>
                }
            />
            <Route
                path={
                    DASHBOARD_ROUTES.base.routes["learning-track-dashboard"]
                        .href
                }
                element={
                    <LazyComponent>
                        <LearningTrackDashboardPage />
                        <Title>
                            {GetLocale(
                                locales["learning-track-dashboard"],
                                language
                            )}
                        </Title>
                    </LazyComponent>
                }
            />
            <Route
                path={
                    DASHBOARD_ROUTES.base.routes["math-equation-dashboard"].href
                }
                element={
                    <LazyComponent>
                        <MathEquationDashboardPage />
                        <Title>
                            {GetLocale(
                                locales["math-equation-dashboard"],
                                language
                            )}
                        </Title>
                    </LazyComponent>
                }
            />
            <Route
                path={DASHBOARD_ROUTES.base.routes["pages-dashboard"].href}
                element={
                    <LazyComponent>
                        <PagesDashboardPage />
                        <Title>
                            {GetLocale(locales["pages-dashboard"], language)}
                        </Title>
                    </LazyComponent>
                }
            />
        </Route>
    );
};
