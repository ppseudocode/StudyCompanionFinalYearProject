import { API } from "./api";

let participant = "";
let session = "";

export function startSession(p: string) {
  participant = p;
  session = crypto.randomUUID();   // a random unique ID for this session
}

export function logEvent(event: string, detail = "") {
  fetch(`${API}/log`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ participant, session, event, detail }),
  }).catch(() => {});   // never let logging break the app
}
