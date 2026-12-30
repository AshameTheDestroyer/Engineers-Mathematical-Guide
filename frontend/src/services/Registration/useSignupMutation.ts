import { SignupDTO } from "@/schemas/SignupSchema";
import { HTTPManager } from "@/managers/HTTPManager";
import {
    MutationOptions,
    QueryClient,
    useMutation,
} from "@tanstack/react-query";

export const SIGNUP_KEY = "signup";

export const useSignupMutation = (
    options?: Omit<MutationOptions<any, Error, SignupDTO>, "mutationFn">,
    queryClient?: QueryClient
) =>
    useMutation(
        {
            ...options,
            mutationKey: [SIGNUP_KEY, ...(options?.mutationKey ?? [])],
            mutationFn: (data) =>
                HTTPManager.post<{ accessToken: string }>("/auth/signup", {
                    username: data.username,
                    email: data.email,
                    password: data.password,
                    phoneNumber: data["phone-number"] || "",
                    name: { en: data.name },
                    surname: { en: data.surname || "" },
                    country: data.country,
                    bio: { en: "" },
                    type: data.gender,
                }),
        },
        queryClient
    );
