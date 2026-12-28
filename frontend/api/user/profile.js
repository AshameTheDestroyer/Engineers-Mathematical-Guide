import { profile } from "../../server/auth.js";
import { route } from "../../server/http.js";

const handle = route(profile);

export async function GET(request) {
    return handle(request);
}
