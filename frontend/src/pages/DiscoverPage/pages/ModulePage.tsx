import { FC } from "react";
import { Navigate, useParams } from "react-router-dom";
import { DISCOVER_ROUTES } from "@/routes/discover.routes";

export const ModulePage: FC = () => {
    const { courseID, moduleID } = useParams();
    const course = DISCOVER_ROUTES.base.routes.courseID.MapVariable(courseID ?? "");
    return <Navigate replace to={`${course}?module=${encodeURIComponent(moduleID ?? "")}`} />;
};
