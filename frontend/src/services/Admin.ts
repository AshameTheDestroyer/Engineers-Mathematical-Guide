import axios from "axios";
import { ArabicDashboard, HTTPManager } from "@/managers/HTTPManager";
import locales from "@localization/admin.json";

export type Bilingual = { en: string; ar: string };
export type AdminRecord = { id: string; [key: string]: any };

export function ToBilingual(value: unknown): Bilingual {
    if (typeof value == "string") {
        return { en: value, ar: "" };
    }
    const text = (value ?? {}) as Partial<Bilingual>;
    return { en: text.en ?? "", ar: text.ar ?? "" };
}

export function ErrorMessage(error: unknown): string {
    if (ArabicDashboard()) {
        const isArabic = (text: unknown) => typeof text == "string" && /[\u0600-\u06ff]/.test(text);
        if (axios.isAxiosError(error)) {
            if (!error.response) return locales["error-network"].ar;
            const given = [error.response.data?.message].flat();
            return given.every(isArabic) ? given.join("\n") : locales["error-request"].ar;
        }
        return error instanceof Error && isArabic(error.message) ? error.message : locales["error-request"].ar;
    }
    if (axios.isAxiosError(error)) {
        const message = error.response?.data?.message;
        if (Array.isArray(message)) {
            return message.join("\n");
        }
        if (typeof message == "string") {
            return message;
        }
        return error.message;
    }
    return error instanceof Error ? error.message : String(error);
}

export async function AdminGet<T = AdminRecord>(path: string): Promise<T> {
    return (await HTTPManager.get<T>(path)).data;
}

export async function AdminList(resource: string): Promise<Array<AdminRecord>> {
    const page = await AdminGet<{ data: Array<AdminRecord> }>(
        `/${resource}?page=1&limit=500`
    );
    return page.data;
}

export async function AdminListByIDs(
    resource: string,
    ids: Array<string>
): Promise<Array<AdminRecord>> {
    if (ids.length == 0) {
        return [];
    }
    const page = await AdminGet<{ data: Array<AdminRecord> }>(
        `/${resource}?ids=${ids.join(",")}&page=1&limit=${ids.length}`
    );
    const byID = new Map(page.data.map((item) => [item.id, item]));
    return ids.flatMap((id) => byID.get(id) ?? []);
}

export async function AdminSave(
    resource: string,
    id: string | undefined,
    data: Record<string, unknown>
): Promise<AdminRecord> {
    const response =
        id == null
            ? await HTTPManager.post<AdminRecord>(`/${resource}`, data)
            : await HTTPManager.patch<AdminRecord>(`/${resource}/${id}`, data);
    return response.data;
}

export async function AdminDelete(resource: string, id: string) {
    await HTTPManager.delete(`/${resource}/${id}`);
}

export async function UploadImage(file: File): Promise<string> {
    const body = new FormData();
    body.append("image", file);
    const { data } = await HTTPManager.post<{ filename: string }>(
        "/images",
        body,
        { headers: { "Content-Type": "multipart/form-data" }, timeout: 120000 }
    );
    return data.filename;
}

export async function FindUserID(username: string): Promise<string> {
    return (await AdminGet(`/user/${encodeURIComponent(username)}`)).id;
}
