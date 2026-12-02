// Where the FastAPI backend lives. Change it here (and only here)
// when the backend moves onto the Raspberry Pi.
export const API = "http://studybot.local:8000";

// Ask the robot to say something out loud (fire-and-forget: never blocks the app)
export function speak(text: string) {
  fetch(`${API}/speak`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text }),
  }).catch(() => {});
}

export function stopSpeaking() {
  fetch(`${API}/speak/stop`, { method: "POST" }).catch(() => {});
}

export type Msg = { role: "user" | "assistant"; content: string };
