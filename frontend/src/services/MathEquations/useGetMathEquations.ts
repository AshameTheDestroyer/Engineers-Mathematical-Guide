import { FetchCourses, FetchMathEquations } from "@/services/Backend";
import { QueryClient } from "@tanstack/react-query";
import { CreateFilterFunction } from "@/functions/CreateFilterFunction";
import {
    useSchematicQuery,
    InheritableQueryOptions,
} from "@/hooks/useSchematicQuery";
import {
    MathEquationDTO,
    MathEquationSchema,
    DetailedMathEquationDTO,
} from "@/schemas/MathEquationSchema";

export const GET_MATH_EQUATIONS_KEY = "get-math-equations";

export const useGetMathEquations = <
    TUsesSuspense extends boolean = false,
    TTransformFnData = Array<MathEquationDTO>,
>(
    searchQuery: string | undefined,
    options?: InheritableQueryOptions<
        TUsesSuspense,
        MathEquationDTO,
        Array<MathEquationDTO>,
        TTransformFnData
    >,
    queryClient?: QueryClient
) =>
    useSchematicQuery<
        TUsesSuspense,
        MathEquationDTO,
        Array<MathEquationDTO>,
        TTransformFnData
    >(
        {
            schema: MathEquationSchema,
            queryFn: async () => {
                const [mathEquations, courses] = await Promise.all([
                    FetchMathEquations(),
                    searchQuery ? FetchCourses() : Promise.resolve([]),
                ]);
                const courseTitles = new Map(
                    courses.map((course) => [
                        course.id,
                        course.title.toLowerCase(),
                    ])
                );
                return mathEquations.filter(
                    CreateFilterFunction<DetailedMathEquationDTO>(searchQuery, {
                        title: (mathEquation, term) =>
                            mathEquation.title.toLowerCase().includes(term),
                        "related-courses": (mathEquation, term) =>
                            mathEquation["related-courses"].some(
                                (relatedCourse) =>
                                    courseTitles
                                        .get(relatedCourse)
                                        ?.includes(term) ?? false
                            ),
                        discoverer: (mathEquation, term) =>
                            mathEquation.discoverer
                                .toLowerCase()
                                .includes(term),
                        equation: (mathEquation, term) =>
                            mathEquation.equation.toLowerCase().includes(term),
                        level: (mathEquation, term) =>
                            mathEquation.level.toLowerCase().includes(term),
                    })
                );
            },
            parseFn: (data, schema) =>
                data?.map((datum) => schema.parse(datum)) ?? [],
            ...options,
            queryKey: [
                GET_MATH_EQUATIONS_KEY,
                searchQuery,
                ...(options?.queryKey ?? []),
            ],
        },
        queryClient
    );
