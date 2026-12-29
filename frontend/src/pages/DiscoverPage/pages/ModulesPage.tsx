import { FC } from "react";
import { Navigate, useParams } from "react-router-dom";
import { DISCOVER_ROUTES } from "@/routes/discover.routes";

export const ModulesPage: FC = () => {
    const { courseID } = useParams();
    return <Navigate replace to={DISCOVER_ROUTES.base.routes.courseID.MapVariable(courseID ?? "")} />;
};
