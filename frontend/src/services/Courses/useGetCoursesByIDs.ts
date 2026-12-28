import { FetchCoursesByIDs } from "@/services/Backend";
import { QueryClient } from "@tanstack/react-query";
import { CourseDTO, CourseSchema } from "@/schemas/CourseSchema";
import {
    useSchematicQuery,
    InheritableQueryOptions,
} from "@/hooks/useSchematicQuery";

export const GET_COURSES_BY_IDS_KEY = "get-courses-by-ids";

export const useGetCoursesByIDs = <
    TUsesSuspense extends boolean = false,
    TTransformFnData = Array<CourseDTO>,
>(
    ids: Array<string>,
    options?: InheritableQueryOptions<
        TUsesSuspense,
        CourseDTO,
        Array<CourseDTO>,
        TTransformFnData
    >,
    queryClient?: QueryClient
) =>
    useSchematicQuery<
        TUsesSuspense,
        CourseDTO,
        Array<CourseDTO>,
        TTransformFnData
    >(
        {
            schema: CourseSchema,
            queryFn: () => FetchCoursesByIDs(ids),
            parseFn: (data, schema) =>
                data?.map((datum) => schema.parse(datum)) ?? [],
            ...options,
            queryKey: [
                GET_COURSES_BY_IDS_KEY,
                ...ids,
                ...(options?.queryKey ?? []),
            ],
        },
        queryClient
    );
