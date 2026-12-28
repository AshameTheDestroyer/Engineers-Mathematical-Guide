import { createHash } from "node:crypto";
import { sql } from "./db.js";

const MAX_BODY_BYTES = 16 * 1024;

export class HttpError extends Error {
    constructor(status, message) {
        super(message);
        this.status = status;
    }
}

export function json(body, status = 200) {
    return Response.json(body, {
        status,
        headers: { "cache-control": "private, no-store" },
    });
}

export function route(handler) {
    return async (request) => {
        try {
            return await handler(request);
        } catch (error) {
            if (error instanceof HttpError) {
                return json({ message: error.message }, error.status);
            }
            console.error(
                "API error:",
                error?.code ?? error?.name ?? "unknown"
            );
            return json({ message: "Something went wrong." }, 500);
        }
    };
}

export async function readBody(request, schema) {
    const declared = Number(request.headers.get("content-length") ?? 0);
    if (declared > MAX_BODY_BYTES) {
        throw new HttpError(413, "Request is too large.");
    }
    const reader = request.body?.getReader();
    const chunks = [];
    let size = 0;
    while (reader) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > MAX_BODY_BYTES) {
            await reader.cancel();
            throw new HttpError(413, "Request is too large.");
        }
        chunks.push(value);
    }
    let data;
    try {
        data = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    } catch {
        throw new HttpError(400, "Invalid request.");
    }
    const parsed = schema.safeParse(data);
    if (!parsed.success) {
        throw new HttpError(400, "Invalid request.");
    }
    return parsed.data;
}

export function sha256(value) {
    return createHash("sha256").update(value).digest("hex");
}

export function clientAddress(request) {
    const forwarded =
        request.headers.get("x-real-ip") ??
        request.headers.get("x-forwarded-for")?.split(",")[0] ??
        "unknown";
    return forwarded.trim().slice(0, 64);
}

export async function limit(name, key, max, windowSeconds) {
    const bucket = `${name}:${sha256(String(key))}`;
    const [row] = await sql(
        `insert into rate_limits (bucket, hits, resets_at)
         values ($1, 1, now() + make_interval(secs => $2))
         on conflict (bucket) do update set
           hits = case when rate_limits.resets_at <= now() then 1 else rate_limits.hits + 1 end,
           resets_at = case when rate_limits.resets_at <= now() then excluded.resets_at else rate_limits.resets_at end
         returning hits`,
        [bucket, windowSeconds]
    );
    if (row.hits > max) {
        throw new HttpError(429, "Too many requests. Please try again later.");
    }
}

export async function pruneExpired() {
    await sql("delete from rate_limits where resets_at <= now()");
    await sql("delete from sessions where expires_at <= now()");
    await sql("delete from password_resets where expires_at <= now()");
}
