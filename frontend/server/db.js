import { readdir, readFile } from "node:fs/promises";
import pg from "pg";

const databaseUrl = process.env.DATABASE_URL?.trim() ?? "";
// The platform sets CURSOR_APP_ID wherever the app is published, and nowhere else.
const published = (process.env.CURSOR_APP_ID?.trim() ?? "") !== "";
const cache = globalThis;

export async function sql(text, params = []) {
    if (databaseUrl !== "") {
        cache.dbPool ??= new pg.Pool({ connectionString: databaseUrl, max: 5 });
        return (await cache.dbPool.query(text, params)).rows;
    }
    const building = process.env.npm_lifecycle_event === "build";
    if (published && !building) {
        throw new Error(
            "DATABASE_URL is not set: declare the database in cursor-app.json and publish again"
        );
    }
    cache.dbLocal ??= startLocal().catch((error) => {
        cache.dbLocal = undefined;
        throw error;
    });
    return (await (await cache.dbLocal).query(text, params)).rows;
}

async function startLocal() {
    const { PGlite } = await import("@electric-sql/pglite");
    const db = new PGlite(
        process.env.NODE_ENV === "production" ? undefined : ".pglite"
    );
    try {
        await db.exec(
            "create table if not exists schema_migrations (name text primary key)"
        );
        const done = new Set(
            (await db.query("select name from schema_migrations")).rows.map(
                (r) => r.name
            )
        );
        const files = (await readdir("migrations").catch(() => []))
            .filter((f) => f.endsWith(".sql"))
            .sort();
        for (const file of files.filter((f) => !done.has(f))) {
            const migration = await readFile(`migrations/${file}`, "utf8");
            await db.transaction(async (tx) => {
                await tx.exec(migration);
                await tx.query(
                    "insert into schema_migrations (name) values ($1)",
                    [file]
                );
            });
        }
        return db;
    } catch (error) {
        await db.close().catch(() => undefined);
        throw error;
    }
}
