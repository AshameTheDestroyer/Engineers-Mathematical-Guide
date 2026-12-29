/** A path inside this app, or undefined when the value is missing or outside it. */
export function ReturnPath(search: string): string | undefined {
    const value = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search).get("return");
    if (value == null || !value.startsWith("/") || value.startsWith("//") || value.includes("://")) {
        return undefined;
    }
    return value;
}

export function WithReturn(href: string, path: string) {
    const join = href.includes("?") ? "&" : "?";
    return `${href}${join}return=${encodeURIComponent(path)}`;
}

export function AfterSignIn(role: string | undefined, search: string) {
    return ReturnPath(search) ?? (role == "admin" ? "/dashboard/courses" : "/website");
}
