import {
    BeginExamination,
    EndExamination,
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
            CheckMyAnswers: () => {
                if (current.current != null) {
                    Set({ ...current.current, "check-my-answers": true });
                }
            },
            StoreTab: (tab: number) => {
                const exam = current.current;
                if (exam == null || exam["last-tab"] == tab) {
                    return;
                }
                Set({ ...exam, "last-tab": tab });
                Persist({ tab });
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
                Set(await Enqueue(() => BeginExamination(courseID, moduleID)));
            },
            SubmitExamination: async () => {
                const exam = current.current;
                if (exam != null && exam.result == null) {
                    // Retry a finalize request that may have failed.
                    await Enqueue(() =>
                        SaveExamination({
                            answers: exam["chosen-answers"],
                            finalized: true,
                        })
                    );
                }
                const graded = await Enqueue(GradeExamination);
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
