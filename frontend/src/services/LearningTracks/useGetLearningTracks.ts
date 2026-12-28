import { FetchLearningTracks } from "@/services/Backend";
import { QueryClient } from "@tanstack/react-query";
import { CreateFilterFunction } from "@/functions/CreateFilterFunction";
import {
    LearningTrackDTO,
    LearningTrackSchema,
} from "@/schemas/LearningTrackSchema";
import {
    useSchematicQuery,
    InheritableQueryOptions,
} from "@/hooks/useSchematicQuery";

export const GET_LEARNING_TRACKS_KEY = "get-learning-tracks";

export const useGetLearningTracks = <
    TUsesSuspense extends boolean = false,
    TTransformFnData = Array<LearningTrackDTO>,
>(
    searchQuery: string | undefined,
    options?: InheritableQueryOptions<
        TUsesSuspense,
        LearningTrackDTO,
        Array<LearningTrackDTO>,
        TTransformFnData
    >,
    queryClient?: QueryClient
) =>
    useSchematicQuery<
        TUsesSuspense,
        LearningTrackDTO,
        Array<LearningTrackDTO>,
        TTransformFnData
    >(
        {
            schema: LearningTrackSchema,
            queryFn: async () =>
                (await FetchLearningTracks()).filter(
                    CreateFilterFunction<LearningTrackDTO>(searchQuery, {
                        title: (learningTrack, term) =>
                            learningTrack.title.toLowerCase().includes(term),
                        tags: (learningTrack, term) =>
                            learningTrack.tags.some((tag) =>
                                tag.includes(term)
                            ),
                    })
                ),
            parseFn: (data, schema) =>
                data?.map((datum) => schema.parse(datum)) ?? [],
            ...options,
            queryKey: [
                GET_LEARNING_TRACKS_KEY,
                searchQuery,
                ...(options?.queryKey ?? []),
            ],
        },
        queryClient
    );
