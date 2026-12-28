import { ask } from "../server/assistant.js";
import { route } from "../server/http.js";

const handle = route(ask);

export async function POST(request) {
    return handle(request);
}
