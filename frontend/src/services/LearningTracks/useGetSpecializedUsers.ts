import { FetchSpecializedUsers } from "@/services/Backend";
import { QueryClient } from "@tanstack/react-query";
import { LearningTrackDTO } from "@/schemas/LearningTrackSchema";
import { DetailedUserDTO, DetailedUserSchema } from "@/schemas/UserSchema";
import {
    useSchematicQuery,
    InheritableQueryOptions,
} from "@/hooks/useSchematicQuery";

export const GET_SPECIALIZED_USERS_KEY = "get-specialized-users";

export const useGetSpecializedUsers = <
    TUsesSuspense extends boolean = false,
    TTransformFnData = Array<DetailedUserDTO>,
>(
    learningTrack: LearningTrackDTO | undefined,
    options?: InheritableQueryOptions<
        TUsesSuspense,
        DetailedUserDTO,
        Array<DetailedUserDTO>,
        TTransformFnData
    >,
    queryClient?: QueryClient
) =>
    useSchematicQuery<
        TUsesSuspense,
        DetailedUserDTO,
        Array<DetailedUserDTO>,
        TTransformFnData
    >(
        {
            schema: DetailedUserSchema,
            queryFn: () => FetchSpecializedUsers(learningTrack?.id),
            parseFn: (data, schema) =>
                data?.map((datum) => schema.parse(datum)) ?? [],
            ...options,
            queryKey: [
                GET_SPECIALIZED_USERS_KEY,
                learningTrack?.id,
                ...(options?.queryKey ?? []),
            ],
        },
        queryClient
    );
