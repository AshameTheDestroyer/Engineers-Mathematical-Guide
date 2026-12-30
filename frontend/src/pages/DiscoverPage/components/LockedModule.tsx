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

/**
 * The module whose exam unlocks the given one, or undefined when it is open.
 * Mirrors the backend rule: visitors and unenrolled students reach only the first module.
 */
export function UnlockedBy(
    modules: Array<string>,
    module: string | undefined,
    enrollment: EnrollmentDTO | null | undefined
): string | undefined {
    if (module == null || !modules.includes(module)) {
        return undefined;
    }
    if (enrollment == null) {
        return module == modules[0] ? undefined : modules[0];
    }
    return enrollment.progress.some((progress) => progress.module == module)
        ? undefined
        : (enrollment.current ?? modules[0]);
}

/** Returns the title of the module whose exam unlocks this one, or undefined when it is open. */
export function useModuleLock(
    courseID: string | undefined,
    moduleID: string | undefined
) {
    const { myUser } = useMain();
    const { data: course } = useGetCourseByID(courseID, { usesSuspense: true });
    const { data: enrollment } = useGetEnrollmentByID(
        courseID,
        myUser?.username,
        { usesSuspense: true, enabled: courseID != null && myUser != null }
    );
    const unlockedBy = UnlockedBy(course?.modules ?? [], moduleID, enrollment);
    const { data: modules } = useGetModulesByIDs(
        unlockedBy != null ? [unlockedBy] : [],
        { usesSuspense: true }
    );
    return unlockedBy != null ? (modules[0]?.title ?? "") : undefined;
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
