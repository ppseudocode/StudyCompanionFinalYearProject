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

// Is the robot talking right now? Asks GET /status once.
// Throws if the robot can't be reached (each check gives up after 2 s, so it never hangs).
export async function isSpeaking(): Promise<boolean> {
  const res = await fetch(`${API}/status`, { cache: "no-store", signal: AbortSignal.timeout(2000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  return data.speaking === true;
}

// Wait until the robot has finished talking: check every `everyMs`, give up after `maxMs`.
// Returns how many seconds it waited (0 if it wasn't talking). Throws if /status fails.
export async function waitUntilNotSpeaking(maxMs = 60_000, everyMs = 500): Promise<number> {
  const start = Date.now();
  let waited = false;
  while (await isSpeaking()) {
    if (Date.now() - start >= maxMs) break;            // waited long enough: stop waiting
    waited = true;
    await new Promise((resolve) => setTimeout(resolve, everyMs));
  }
  return waited ? (Date.now() - start) / 1000 : 0;
}

// ---------- Robot face and movement ----------
// All of these fail quietly (a console warning only), so the app keeps working
// even if the robot is switched off or unreachable.
export type Expression = "idle" | "thinking" | "talking" | "happy" | "focus" | "sleep";
export type Gesture = "wave" | "nod" | "look_around" | "celebrate" | "rest";

async function robotPost(path: string, body: unknown): Promise<Record<string, unknown> | null> {
  try {
    const res = await fetch(`${API}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (e) {
    console.warn(`Robot request ${path} failed:`, e);
    return null;
  }
}

// Show an expression on the robot's face; with `seconds`, it goes back to idle afterwards
export function setExpression(name: Expression, seconds?: number) {
  void robotPost("/face/expression", { name, seconds });
}

// Start a gesture. Resolves to "started", "busy" (another gesture was running),
// "disabled" (robot switched off) or "unreachable".
export async function gesture(name: Gesture): Promise<string> {
  const data = await robotPost("/robot/gesture", { name });
  return typeof data?.result === "string" ? data.result : "unreachable";
}

// Off = the "app only" condition: servos rest, the face sleeps, gestures are ignored
export function setRobotEnabled(enabled: boolean) {
  void robotPost("/robot/enabled", { enabled });
}

export type Msg = { role: "user" | "assistant"; content: string };
