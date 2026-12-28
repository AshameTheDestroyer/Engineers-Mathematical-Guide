import { QueryClient } from "@tanstack/react-query";
import { FetchMyUser } from "@/services/Backend";
import { DetailedUserDTO, DetailedUserSchema } from "@/schemas/UserSchema";
import {
    useSchematicQuery,
    InheritableQueryOptions,
} from "@/hooks/useSchematicQuery";

export const GET_MY_USER_KEY = "get-my-user";

export const useGetMyUser = <
    TUsesSuspense extends boolean = false,
    TTransformFnData = DetailedUserDTO | undefined,
>(
    options?: InheritableQueryOptions<
        TUsesSuspense,
        DetailedUserDTO,
        DetailedUserDTO | undefined,
        TTransformFnData
    >,
    queryClient?: QueryClient
) =>
    useSchematicQuery<
        TUsesSuspense,
        DetailedUserDTO,
        DetailedUserDTO | undefined,
        TTransformFnData
    >(
        {
            schema: DetailedUserSchema,
            queryFn: FetchMyUser,
            ...options,
            queryKey: [GET_MY_USER_KEY, ...(options?.queryKey ?? [])],
        },
        queryClient
    );
