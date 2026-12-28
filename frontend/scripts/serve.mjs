import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join, normalize, resolve, sep } from "node:path";
import { handleApi } from "../server/local.js";

const root = resolve("dist");
const port = Number(process.env.PORT ?? 4173);
const types = {
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript",
    ".css": "text/css",
    ".json": "application/json",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".gif": "image/gif",
    ".ttf": "font/ttf",
    ".woff2": "font/woff2",
    ".mp3": "audio/mpeg",
    ".mp4": "video/mp4",
};

createServer(async (req, res) => {
    try {
        if (req.url.startsWith("/api/")) return await handleApi(req, res);
        const pathname = decodeURIComponent(
            new URL(req.url, "http://localhost").pathname
        );
        const file = join(
            root,
            normalize(
                pathname.endsWith("/") ? `${pathname}index.html` : pathname
            )
        );
        const info = file.startsWith(root + sep)
            ? await stat(file).catch(() => null)
            : null;
        if (!info?.isFile()) {
            res.statusCode = 404;
            return res.end("Not found");
        }
        res.setHeader(
            "content-type",
            types[extname(file).toLowerCase()] ?? "application/octet-stream"
        );
        createReadStream(file).pipe(res);
    } catch {
        res.statusCode = 500;
        res.end();
    }
}).listen(port, "127.0.0.1", () => {
    console.log(`Mathware running at http://127.0.0.1:${port}`);
});
