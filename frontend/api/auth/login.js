import { login } from "../../server/auth.js";
import { route } from "../../server/http.js";

const handle = route(login);

export async function POST(request) {
    return handle(request);
}
