import { FetchEnrollment } from "@/services/Backend";
import { QueryClient } from "@tanstack/react-query";
import { EnrollmentDTO, EnrollmentSchema } from "@/schemas/EnrollmentSchema";
import {
    useSchematicQuery,
    InheritableQueryOptions,
} from "@/hooks/useSchematicQuery";

export const GET_ENROLLMENT_BY_ID_KEY = "get-enrollment-by-id";

export const useGetEnrollmentByID = <
    TUsesSuspense extends boolean = false,
    TTransformFnData = EnrollmentDTO | undefined,
>(
    courseID: string | undefined,
    username: string | undefined,
    options?: InheritableQueryOptions<
        TUsesSuspense,
        EnrollmentDTO,
        EnrollmentDTO | undefined,
        TTransformFnData
    >,
    queryClient?: QueryClient
) =>
    useSchematicQuery<
        TUsesSuspense,
        EnrollmentDTO,
        EnrollmentDTO | undefined,
        TTransformFnData
    >(
        {
            schema: EnrollmentSchema,
            queryFn: () => FetchEnrollment(courseID, username),
            ...options,
            queryKey: [
                GET_ENROLLMENT_BY_ID_KEY,
                courseID,
                username,
                ...(options?.queryKey ?? []),
            ],
        },
        queryClient
    );
