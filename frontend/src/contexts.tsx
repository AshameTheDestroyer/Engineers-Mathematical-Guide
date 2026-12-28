import { HashRouter } from "react-router-dom";
import { DetailedUserDTO } from "./schemas/UserSchema";
import { FetchMyUser } from "./services/Backend";
import { LocalStorageManager } from "./managers/LocalStorageManager";
import { GET_MY_USER_KEY, useGetMyUser } from "./services/Users/useGetMyUser";
import { GET_USER_BY_ID_KEY } from "./services/Users/useGetUserByID";
import { GET_USERS_BY_IDS_KEY } from "./services/Users/useGetUsersByIDs";
import { GET_COURSE_BY_ID_KEY } from "./services/Courses/useGetCourseByID";
import { GET_ENROLLMENT_BY_ID_KEY } from "./services/Enrollments/useGetEnrollmentByID";
import { GET_LEARNING_TRACK_BY_ID_KEY } from "./services/LearningTracks/useGetLearningTrackByID";
import { GET_LEARNING_TRACKS_KEY } from "./services/LearningTracks/useGetLearningTracks";
import { GET_SPECIALIZED_USERS_KEY } from "./services/LearningTracks/useGetSpecializedUsers";
import { ComposeProviders } from "./functions/ComposeProviders";
import { MathJaxContext as MathJaxProvider } from "better-react-mathjax";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ToastProvider } from "./components/ToastProvider/ToastProvider";
import { ThemeModeProvider } from "./components/ThemeModeProvider/ThemeModeProvider";
import { ScreenSizeProvider } from "./components/ScreenSizeProvider/ScreenSizeProvider";
import { ExaminationProvider } from "./components/ExaminationProvider/ExaminationProvider";
import { LocalizationProvider } from "./components/LocalizationProvider/LocalizationProvider";
import { ThemePaletteProvider } from "./components/ThemePaletteProvider/ThemePaletteProvider";
import {
    useState,
    useMemo,
    useContext,
    createContext,
    PropsWithChildren,
} from "react";

export const queryClient = new QueryClient({
    defaultOptions: { queries: { staleTime: 3000 * 60 * 10 } },
});

export async function StartSession(token: string) {
    LocalStorageManager.Instance.SetItem("token", token);
    queryClient.removeQueries({ queryKey: [GET_ENROLLMENT_BY_ID_KEY] });
    queryClient.removeQueries({ queryKey: [GET_USER_BY_ID_KEY] });
    queryClient.setQueryData([GET_MY_USER_KEY], (await FetchMyUser()) ?? null);
}

export function EndSession() {
    LocalStorageManager.Instance.SetItem("token", undefined);
    queryClient.setQueryData([GET_MY_USER_KEY], null);
    queryClient.removeQueries({ queryKey: [GET_ENROLLMENT_BY_ID_KEY] });
    queryClient.removeQueries({ queryKey: [GET_USER_BY_ID_KEY] });
    queryClient.removeQueries({ queryKey: [GET_USERS_BY_IDS_KEY] });
}

export async function RefreshUserData() {
    await Promise.all(
        [
            GET_MY_USER_KEY,
            GET_USER_BY_ID_KEY,
            GET_USERS_BY_IDS_KEY,
            GET_ENROLLMENT_BY_ID_KEY,
            GET_COURSE_BY_ID_KEY,
            GET_LEARNING_TRACK_BY_ID_KEY,
            GET_LEARNING_TRACKS_KEY,
            GET_SPECIALIZED_USERS_KEY,
        ].map((key) => queryClient.invalidateQueries({ queryKey: [key] }))
    );
}

export type MainStateProps = {
    rootTitle: string;
    myUser?: DetailedUserDTO;
    setMyUser: (user: DetailedUserDTO | undefined) => void;
};

export const MainContext = createContext<MainStateProps>(null!);

export const useMain = () => useContext(MainContext);

export const ContextProviders = [
    ({ children }: PropsWithChildren) => {
        const [rootTitle] = useState(document.title);

        const { data: myUser, isPending } = useGetMyUser(
            { retry: 1 },
            queryClient
        );

        const state = useMemo<MainStateProps>(
            () => ({
                rootTitle,
                myUser: myUser ?? undefined,
                setMyUser: (user) =>
                    queryClient.setQueryData<DetailedUserDTO | null>(
                        [GET_MY_USER_KEY],
                        user ?? null
                    ),
            }),
            [rootTitle, myUser]
        );

        if (isPending) {
            return null;
        }

        return (
            <MainContext.Provider value={state}>
                {children}
            </MainContext.Provider>
        );
    },
    ({ children }: PropsWithChildren) => (
        <QueryClientProvider client={queryClient}>
            {children}
        </QueryClientProvider>
    ),
    ({ children }: PropsWithChildren) => <HashRouter>{children}</HashRouter>,
    ({ children }: PropsWithChildren) => (
        <LocalizationProvider>{children}</LocalizationProvider>
    ),
    ({ children }: PropsWithChildren) => (
        <ThemeModeProvider>{children}</ThemeModeProvider>
    ),
    ({ children }: PropsWithChildren) => (
        <ThemePaletteProvider>{children}</ThemePaletteProvider>
    ),
    ({ children }: PropsWithChildren) => (
        <ScreenSizeProvider>{children}</ScreenSizeProvider>
    ),
    ({ children }: PropsWithChildren) => (
        <ExaminationProvider>{children}</ExaminationProvider>
    ),
    ({ children }: PropsWithChildren) => (
        <MathJaxProvider>{children}</MathJaxProvider>
    ),
    ({ children }: PropsWithChildren) => (
        <ToastProvider>{children}</ToastProvider>
    ),
];

export const RootProvider = ComposeProviders(...ContextProviders);
