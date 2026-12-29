import { FC } from "react";
import { useMain } from "@/contexts";
import { Button } from "@/components/Button/Button";
import { useStudyText } from "@/hooks/useStudyText";
import { DISCOVER_ROUTES } from "@/routes/discover.routes";
import { EnrollmentDTO } from "@/schemas/EnrollmentSchema";
import { useGetCourseByID } from "@/services/Courses/useGetCourseByID";
import { useGetModulesByIDs } from "@/services/Modules/useGetModulesByIDs";
import { useGetEnrollmentByID } from "@/services/Enrollments/useGetEnrollmentByID";
import { SearchResultDisplay } from "@/components/SearchResultDisplay/SearchResultDisplay";

import locked_icon from "@icons/locked.svg";

/** Mirrors the backend rule: visitors and unenrolled students reach only the first module. */
export const IsModuleLocked = (
    index: number,
    enrollment: EnrollmentDTO | null | undefined
) => index >= Math.max(1, enrollment?.progress.length ?? 0);

/** Returns the module whose exam unlocks this one, or undefined when it is open. */
export function useModuleLock(
    courseID: string | undefined,
    moduleID: string | undefined
) {
    const { myUser } = useMain();
    const { data: course } = useGetCourseByID(courseID, { usesSuspense: true });
    const index = course?.modules.indexOf(moduleID ?? "") ?? -1;
    const { data: enrollment } = useGetEnrollmentByID(
        courseID,
        myUser?.username,
        { usesSuspense: true, enabled: courseID != null && myUser != null }
    );
    const locked = IsModuleLocked(index, enrollment);
    const { data: modules } = useGetModulesByIDs(
        locked ? [course!.modules[index - 1]] : [],
        { usesSuspense: true }
    );
    return locked ? (modules[0]?.title ?? "") : undefined;
}

export const LockedModule: FC<{ courseID: string; unlockedBy: string }> = ({
    courseID,
    unlockedBy,
}) => {
    const T = useStudyText();
    return (
        <SearchResultDisplay
            className="grow"
            iconType="custom"
            iconProps={{ source: locked_icon }}
            title={T("locked-title")}
            paragraph={T("locked-by", unlockedBy)}
            buttons={
                <Button
                    variant="primary"
                    link={DISCOVER_ROUTES.base.routes.modules.MapVariables({
                        courseID,
                    })}
                >
                    {T("back-to-modules")}
                </Button>
            }
        />
    );
};
