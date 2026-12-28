import { EnvironmentVariables } from "@/managers/EnvironmentVariables";

export function AppImage(filename: string) {
    return `${EnvironmentVariables.BACKEND_API_URL}/images/${encodeURIComponent(filename)}`;
}
