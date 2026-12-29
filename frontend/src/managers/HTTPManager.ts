import axios from "axios";
import { LocalStorageManager } from "./LocalStorageManager";
import { EnvironmentVariables } from "./EnvironmentVariables";

/** The dashboard asks for refusals in Arabic while it is shown in Arabic. */
export const ArabicDashboard = () =>
    LocalStorageManager.Instance.items.language == "ar" &&
    /^#\/dashboard(\/|\?|$)/.test(window.location.hash);

export const HTTPManager = axios.create({
    timeout: 120000,
    baseURL: EnvironmentVariables.BACKEND_API_URL,
    headers: { "Content-Type": "application/json" },
});

HTTPManager.interceptors.request.use(
    (config) => {
        const token = LocalStorageManager.Instance.items.token;
        if (token != null) {
            config.headers.Authorization = `Bearer ${token}`;
        }
        if (ArabicDashboard()) {
            config.headers["x-refusal-language"] = "ar";
        }
        return config;
    },
    (error) => {
        return Promise.reject(error);
    }
);

HTTPManager.interceptors.response.use(
    (response) => {
        return response;
    },
    (error) => {
        if (error.response) {
            console.error(
                "Response Error:",
                error.response.status,
                error.response.data
            );
        } else if (error.request) {
            console.error("No Response Received:", error.request);
        } else {
            console.error("Request Setup Error:", error.message);
        }
        return Promise.reject(error);
    }
);
