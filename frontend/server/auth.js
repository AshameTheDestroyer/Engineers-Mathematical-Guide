import {
    randomBytes,
    randomInt,
    scrypt as scryptCallback,
    timingSafeEqual,
} from "node:crypto";
import { promisify } from "node:util";
import nodemailer from "nodemailer";
import { z } from "zod";
import { sql } from "./db.js";
import {
    HttpError,
    clientAddress,
    json,
    limit,
    pruneExpired,
    readBody,
    sha256,
} from "./http.js";

const scrypt = promisify(scryptCallback);
const HOUR = 3600;
const DAY = 24 * HOUR;
const MAX_USERS = 10000;

const email = z.string().trim().toLowerCase().email().max(254);
const password = z.string().min(8).max(72);
const text = (max) => z.string().trim().min(1).max(max);

const LoginSchema = z.object({ email, password });
const SignupSchema = z.object({
    email,
    password,
    username: z.string().regex(/^[a-zA-Z0-9_]{2,20}$/),
    name: text(40),
    surname: z.string().trim().max(40).optional(),
    gender: z.enum(["male", "female"]),
    country: text(80),
    phoneNumber: text(24),
});
const ForgotSchema = z.object({ email });
const ResetSchema = z.object({
    email,
    password,
    code: z.string().regex(/^\d{6}$/),
});

async function hashPassword(value) {
    const salt = randomBytes(16).toString("hex");
    const hash = await scrypt(value, salt, 64);
    return `${salt}:${hash.toString("hex")}`;
}

async function verifyPassword(value, stored) {
    const [salt, expected] = stored.split(":");
    const actual = await scrypt(value, salt, 64);
    return timingSafeEqual(actual, Buffer.from(expected, "hex"));
}

// Compared against when no account matches, so both failures take similar time.
let placeholderHash;

async function createSession(userId) {
    const token = randomBytes(32).toString("base64url");
    await sql(
        `insert into sessions (token_hash, user_id, expires_at)
         values ($1, $2, now() + interval '7 days')`,
        [sha256(token), userId]
    );
    return json({ accessToken: token });
}

export async function requireUser(request) {
    const match = /^Bearer ([A-Za-z0-9_-]{43})$/.exec(
        request.headers.get("authorization") ?? ""
    );
    if (!match) throw new HttpError(401, "Please log in.");
    const [user] = await sql(
        `select u.id, u.email, u.username, u.name, u.surname, u.gender, u.country, u.phone_number
         from sessions s join users u on u.id = s.user_id
         where s.token_hash = $1 and s.expires_at > now()`,
        [sha256(match[1])]
    );
    if (!user) throw new HttpError(401, "Please log in.");
    return user;
}

export async function signup(request) {
    const body = await readBody(request, SignupSchema);
    await limit("signup-ip", clientAddress(request), 10, HOUR);
    await limit("signup-all", "all", 200, DAY);
    await pruneExpired();
    const [{ count }] = await sql("select count(*)::int as count from users");
    if (count >= MAX_USERS) {
        throw new HttpError(503, "Registration is currently unavailable.");
    }
    const [user] = await sql(
        `insert into users (email, username, password_hash, name, surname, gender, country, phone_number)
         values ($1, $2, $3, $4, $5, $6, $7, $8)
         on conflict (email) do nothing
         returning id`,
        [
            body.email,
            body.username,
            await hashPassword(body.password),
            body.name,
            body.surname || null,
            body.gender,
            body.country,
            body.phoneNumber,
        ]
    );
    if (!user) throw new HttpError(409, "This email is already registered.");
    return createSession(user.id);
}

export async function login(request) {
    const body = await readBody(request, LoginSchema);
    await limit("login-ip", clientAddress(request), 30, 15 * 60);
    await limit("login-email", body.email, 10, 15 * 60);
    await limit("login-all", "all", 2000, HOUR);
    const [user] = await sql(
        "select id, password_hash from users where email = $1",
        [body.email]
    );
    const valid = await verifyPassword(
        body.password,
        user?.password_hash ??
            (await (placeholderHash ??= hashPassword(
                randomBytes(16).toString("hex")
            )))
    );
    if (!user || !valid) {
        throw new HttpError(401, "Incorrect email or password.");
    }
    return createSession(user.id);
}

export async function profile(request) {
    const user = await requireUser(request);
    return json({
        id: user.id,
        email: user.email,
        username: user.username,
        name: user.name,
        surname: user.surname,
        gender: user.gender,
        country: user.country,
        phoneNumber: user.phone_number,
    });
}

function mailer() {
    const host = process.env.MAIL_HOST?.trim();
    const port = Number(process.env.MAIL_PORT?.trim() || 587);
    const user = process.env.MAIL_USER?.trim();
    const pass = process.env.MAIL_PASSWORD;
    if (!host || !user || !pass || !Number.isInteger(port)) {
        throw new HttpError(503, "Password reset email is not configured.");
    }
    return {
        from: user,
        transport: nodemailer.createTransport({
            host,
            port,
            secure: port === 465,
            requireTLS: port !== 465,
            auth: { user, pass },
            connectionTimeout: 10000,
            greetingTimeout: 10000,
            socketTimeout: 15000,
        }),
    };
}

export async function forgotPassword(request) {
    const body = await readBody(request, ForgotSchema);
    const { from, transport } = mailer();
    await limit("forgot-ip", clientAddress(request), 10, HOUR);
    await limit("forgot-email", body.email, 3, HOUR);
    await limit("forgot-all", "all", 100, DAY);
    const [user] = await sql("select id from users where email = $1", [
        body.email,
    ]);
    if (user) {
        const code = String(randomInt(0, 1000000)).padStart(6, "0");
        await sql(
            `insert into password_resets (user_id, code_hash, attempts, expires_at)
             values ($1, $2, 0, now() + interval '15 minutes')
             on conflict (user_id) do update set
               code_hash = excluded.code_hash, attempts = 0, expires_at = excluded.expires_at`,
            [user.id, await hashPassword(code)]
        );
        try {
            await transport.sendMail({
                from,
                to: body.email,
                subject: "Mathware password reset code",
                text: `Your Mathware password reset code is ${code}. It expires in 15 minutes.`,
            });
        } catch {
            throw new HttpError(502, "Could not send the reset email.");
        }
    }
    return json({ message: "If that account exists, a code has been sent." });
}

export async function resetPassword(request) {
    const body = await readBody(request, ResetSchema);
    await limit("reset-ip", clientAddress(request), 20, HOUR);
    await limit("reset-email", body.email, 10, DAY);
    const [reset] = await sql(
        `update password_resets r set attempts = r.attempts + 1
         from users u
         where u.id = r.user_id and u.email = $1 and r.expires_at > now() and r.attempts < 5
         returning r.user_id, r.code_hash`,
        [body.email]
    );
    if (!reset || !(await verifyPassword(body.code, reset.code_hash))) {
        throw new HttpError(400, "Invalid or expired code.");
    }
    const consumed = await sql(
        "delete from password_resets where user_id = $1 and code_hash = $2 returning user_id",
        [reset.user_id, reset.code_hash]
    );
    if (consumed.length === 0) {
        throw new HttpError(400, "Invalid or expired code.");
    }
    await sql("update users set password_hash = $1 where id = $2", [
        await hashPassword(body.password),
        reset.user_id,
    ]);
    await sql("delete from sessions where user_id = $1", [reset.user_id]);
    return json({ message: "Password updated." });
}
