import * as assistant from "../api/assistant.js";
import * as forgotPassword from "../api/auth/forgot-password.js";
import * as login from "../api/auth/login.js";
import * as resetPassword from "../api/auth/reset-password.js";
import * as signup from "../api/auth/signup.js";
import * as profile from "../api/user/profile.js";

const routes = {
    "/api/assistant": assistant,
    "/api/auth/forgot-password": forgotPassword,
    "/api/auth/login": login,
    "/api/auth/reset-password": resetPassword,
    "/api/auth/signup": signup,
    "/api/user/profile": profile,
};

export async function handleApi(req, res) {
    const url = new URL(req.url, "http://localhost");
    const handler = routes[url.pathname]?.[req.method];
    if (typeof handler !== "function") {
        res.statusCode = 404;
        res.setHeader("content-type", "application/json");
        res.end(JSON.stringify({ message: "Not found." }));
        return;
    }
    const headers = new Headers();
    for (const [name, value] of Object.entries(req.headers)) {
        if (typeof value === "string") headers.set(name, value);
    }
    headers.set("x-real-ip", req.socket.remoteAddress ?? "local");
    const hasBody = req.method !== "GET" && req.method !== "HEAD";
    const response = await handler(
        new Request(url, {
            method: req.method,
            headers,
            ...(hasBody ? { body: req, duplex: "half" } : {}),
        })
    );
    res.statusCode = response.status;
    response.headers.forEach((value, name) => res.setHeader(name, value));
    res.end(Buffer.from(await response.arrayBuffer()));
}
