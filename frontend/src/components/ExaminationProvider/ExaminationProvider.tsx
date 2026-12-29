import { useLocation } from "react-router-dom";
import {
    BeginExamination,
    EndExamination,
    FetchExamReview,
    Examination,
    FetchExamination,
    GetSessionUserID,
    GradeExamination,
    SaveExamination,
} from "@/services/Backend";
import {
    FC,
    useRef,
    useMemo,
    useState,
    Dispatch,
    useEffect,
    useContext,
    createContext,
    SetStateAction,
    PropsWithChildren,
} from "react";

type ChosenAnswers = Examination["chosen-answers"];

export type ExaminationStateProps = {
    examinationInformation?: Examination;
    CheckMyAnswers: () => void;
    ReviewExamination: (review: Examination) => void;
    LeaveReview: () => void;
    StoreTab: (tab: number) => void;
    FinalizeExamination: () => void;
    TerminateExamination: () => void;
    StartExamination: (courseID: string, moduleID: string) => Promise<void>;
    SubmitExamination: () => Promise<Examination>;
    SetExaminationChosenAnswers: Dispatch<SetStateAction<ChosenAnswers>>;
};

export const ExaminationContext = createContext<ExaminationStateProps>(null!);

export const useExamination = () => useContext(ExaminationContext);

export type ExaminationProviderProps = PropsWithChildren<{
    userID?: string;
}>;

export const ExaminationProvider: FC<ExaminationProviderProps> = ({
    userID,
    children,
}) => {
    const [examination, setExamination] = useState<Examination>();
    const current = useRef<Examination>(undefined);
    const session = useRef(userID);
    const queue = useRef<Promise<unknown>>(Promise.resolve());

    const actions = useMemo(() => {
        function Set(next: Examination | undefined) {
            current.current = next;
            setExamination(next);
        }

        function Enqueue<T>(action: () => Promise<T>): Promise<T> {
            const owner = session.current;
            const run = queue.current.then(() => {
                if (owner == null || owner != GetSessionUserID()) {
                    throw new Error("The session has ended.");
                }
                return action();
            });
            queue.current = run.catch(() => undefined);
            return run;
        }

        function Persist(changes: Parameters<typeof SaveExamination>[0]) {
            Enqueue(() => SaveExamination(changes)).catch(console.error);
        }

        return {
            Set,
            ReviewExamination: (review: Examination) => {
                if (current.current != null && current.current.result == null) {
                    return;
                }
                Set({ ...review, "last-tab": 0, "check-my-answers": true });
            },
            LeaveReview: () => {
                if (current.current?.result == null) {
                    return;
                }
                Enqueue(EndExamination).catch(console.error);
                Set(undefined);
            },
            CheckMyAnswers: () => {
                if (current.current != null) {
                    Set({
                        ...current.current,
                        "last-tab": 0,
                        "check-my-answers": true,
                    });
                }
            },
            StoreTab: (tab: number) => {
                const exam = current.current;
                if (exam == null || exam["last-tab"] == tab) {
                    return;
                }
                Set({ ...exam, "last-tab": tab });
                if (exam.result == null) {
                    Persist({ tab });
                }
            },
            FinalizeExamination: () => {
                const exam = current.current;
                if (exam == null || exam.finalized) {
                    return;
                }
                Set({
                    ...exam,
                    finalized: true,
                    "finished-at": new Date().toISOString(),
                });
                Persist({ answers: exam["chosen-answers"], finalized: true });
            },
            TerminateExamination: () => {
                if (current.current != null && GetSessionUserID() != null) {
                    Enqueue(EndExamination).catch(console.error);
                }
                Set(undefined);
            },
            StartExamination: async (courseID: string, moduleID: string) => {
                if (current.current?.result != null) {
                    await Enqueue(EndExamination);
                }
                Set(await Enqueue(() => BeginExamination(courseID, moduleID)));
            },
            SubmitExamination: async () => {
                const exam = current.current;
                if (exam?.result != null) {
                    return exam;
                }
                if (exam != null) {
                    // Retry a finalize request that may have failed.
                    await Enqueue(() =>
                        SaveExamination({
                            answers: exam["chosen-answers"],
                            finalized: true,
                        })
                    );
                }
                let graded: Examination;
                try {
                    graded = await Enqueue(GradeExamination);
                } catch (error) {
                    // The server may have graded it even though the reply was lost.
                    const saved =
                        exam != null
                            ? await FetchExamReview(exam.moduleID).catch(
                                  () => undefined
                              )
                            : undefined;
                    if (
                        saved == null ||
                        saved["finishes-at"] != exam!["finishes-at"]
                    ) {
                        throw error;
                    }
                    graded = saved;
                }
                Set(graded);
                return graded;
            },
            SetExaminationChosenAnswers: (
                allChosenAnswers: SetStateAction<ChosenAnswers>
            ) => {
                const exam = current.current;
                if (exam == null || exam.finalized) {
                    return;
                }
                const answers = Array.isArray(allChosenAnswers)
                    ? allChosenAnswers
                    : allChosenAnswers(exam["chosen-answers"]);
                Set({ ...exam, "chosen-answers": answers });
                Persist({ answers });
            },
        };
    }, []);

    const { pathname } = useLocation();
    useEffect(() => {
        const exam = current.current;
        if (exam?.result == null) {
            return;
        }
        const path = `/courses/${exam.courseID}/modules/${exam.moduleID}/${exam.lessonID}`;
        if (!pathname.replace(/\/$/, "").endsWith(path)) {
            actions.LeaveReview();
        }
    }, [pathname, actions]);

    useEffect(() => {
        session.current = userID;
        actions.Set(undefined);
        if (userID == null) {
            return;
        }
        let active = true;
        FetchExamination()
            .then((exam) => {
                if (active && current.current == null) {
                    actions.Set(exam);
                }
            })
            .catch(console.error);
        return () => {
            active = false;
        };
    }, [userID, actions]);

    const { Set: _, ...handlers } = actions;

    return (
        <ExaminationContext.Provider
            value={{ ...handlers, examinationInformation: examination }}
        >
            {children}
        </ExaminationContext.Provider>
    );
};
