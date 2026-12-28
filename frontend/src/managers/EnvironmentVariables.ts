import { z } from "zod";

export const EnvironmentVariablesSchema = z.object({
    BACKEND_API_URL: z.string().url(),
    ENVIRONMENT: z.enum(["development", "production"]),
});

export type EnvironmentVariablesDTO = z.infer<
    typeof EnvironmentVariablesSchema
>;

// Read each key by name: reading the whole import.meta.env object would copy
// every VITE_ variable into the browser bundle.
export const EnvironmentVariables = EnvironmentVariablesSchema.parse({
    BACKEND_API_URL:
        import.meta.env.VITE_BACKEND_API_URL || `${window.location.origin}/api`,
    ENVIRONMENT:
        import.meta.env.VITE_ENVIRONMENT ||
        (import.meta.env.PROD ? "production" : "development"),
});
