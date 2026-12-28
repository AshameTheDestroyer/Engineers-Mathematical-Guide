import { forgotPassword } from "../../server/auth.js";
import { route } from "../../server/http.js";

const handle = route(forgotPassword);

export async function POST(request) {
    return handle(request);
}
