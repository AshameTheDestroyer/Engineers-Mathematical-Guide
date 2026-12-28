import { resetPassword } from "../../server/auth.js";
import { route } from "../../server/http.js";

const handle = route(resetPassword);

export async function POST(request) {
    return handle(request);
}
