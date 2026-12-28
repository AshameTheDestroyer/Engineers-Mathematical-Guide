import { FetchModule } from "@/services/Backend";
import { QueryClient } from "@tanstack/react-query";
import { ModuleDTO, ModuleSchema } from "@/schemas/ModuleSchema";
import {
    useSchematicQuery,
    InheritableQueryOptions,
} from "@/hooks/useSchematicQuery";

export const GET_MODULE_BY_ID_KEY = "get-module-by-id";

export const useGetModuleByID = <
    TUsesSuspense extends boolean = false,
    TTransformFnData = ModuleDTO | undefined,
>(
    courseID: string | undefined,
    moduleID: string | undefined,
    options?: InheritableQueryOptions<
        TUsesSuspense,
        ModuleDTO,
        ModuleDTO | undefined,
        TTransformFnData
    >,
    queryClient?: QueryClient
) =>
    useSchematicQuery<
        TUsesSuspense,
        ModuleDTO,
        ModuleDTO | undefined,
        TTransformFnData
    >(
        {
            schema: ModuleSchema,
            queryFn: () => FetchModule(courseID, moduleID),
            ...options,
            queryKey: [
                GET_MODULE_BY_ID_KEY,
                courseID,
                moduleID,
                ...(options?.queryKey ?? []),
            ],
        },
        queryClient
    );
