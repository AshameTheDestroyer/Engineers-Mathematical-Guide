import { signup } from "../../server/auth.js";
import { route } from "../../server/http.js";

const handle = route(signup);

export async function POST(request) {
    return handle(request);
}
