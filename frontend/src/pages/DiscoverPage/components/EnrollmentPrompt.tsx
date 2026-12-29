import { FC, useState } from "react";
import { twMerge } from "tailwind-merge";
import { RefreshUserData, useMain } from "@/contexts";
import { Button } from "@/components/Button/Button";
import { EnrollInCourse } from "@/services/Backend";
import { useStudyText } from "@/hooks/useStudyText";
import { useLocation } from "react-router-dom";
import { REGISTRATION_ROUTES } from "@/routes/registration.routes";
import { WithReturn } from "@/functions/ReturnPath";

/** Offers the step a reader still needs before studying: an account or an enrollment. */
export const EnrollmentPrompt: FC<{
    courseID: string;
    message: "join-course" | "join-module" | "join-lesson";
    className?: string;
}> = ({ courseID, message, className }) => {
    const { myUser } = useMain();
    const location = useLocation();
    const T = useStudyText();
    const [isEnrolling, setIsEnrolling] = useState(false);
    const [failed, setFailed] = useState(false);

    return (
        <section
            id="enrollment-prompt"
            className={twMerge(
                "border-primary-normal bg-background-light flex flex-col gap-3 rounded-2xl border-2 p-4",
                className
            )}
        >
            <p className="font-bold">{T(message)}</p>
            <div className="flex flex-wrap gap-3">
                {myUser == null ? (
                    <>
                        <Button
                            variant="primary"
                            thickness="thick"
                            link={WithReturn(REGISTRATION_ROUTES.base.routes.signup.absolute, location.pathname)}
                        >
                            {T("signup")}
                        </Button>
                        <Button
                            thickness="thick"
                            link={WithReturn(REGISTRATION_ROUTES.base.routes.login.absolute, location.pathname)}
                        >
                            {T("login")}
                        </Button>
                    </>
                ) : (
                    <Button
                        variant="primary"
                        thickness="thick"
                        disabled={isEnrolling}
                        onClick={async () => {
                            setIsEnrolling(true);
                            setFailed(false);
                            try {
                                await EnrollInCourse(courseID);
                                await RefreshUserData();
                            } catch (error) {
                                console.error(error);
                                setFailed(true);
                            } finally {
                                setIsEnrolling(false);
                            }
                        }}
                    >
                        {T("enroll")}
                    </Button>
                )}
            </div>
            {failed && (
                <p role="alert" className="text-vibrant-red-normal">
                    {T("enroll-failed")}
                </p>
            )}
        </section>
    );
};
