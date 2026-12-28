import { FetchUser } from "@/services/Backend";
import { QueryClient } from "@tanstack/react-query";
import { DetailedUserDTO, DetailedUserSchema } from "@/schemas/UserSchema";
import {
    useSchematicQuery,
    InheritableQueryOptions,
} from "@/hooks/useSchematicQuery";

export const GET_USER_BY_ID_KEY = "get-user-by-id";

export const useGetUserByID = <
    TUsesSuspense extends boolean = false,
    TTransformFnData = DetailedUserDTO | undefined,
>(
    id: string | undefined,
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
            queryFn: () => FetchUser(id),
            ...options,
            queryKey: [GET_USER_BY_ID_KEY, id, ...(options?.queryKey ?? [])],
        },
        queryClient
    );
