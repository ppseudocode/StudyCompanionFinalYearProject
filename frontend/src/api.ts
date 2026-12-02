// Where the FastAPI backend lives. Change it here (and only here)
// when the backend moves onto the Raspberry Pi.
export const API = "http://127.0.0.1:8000";

export type Msg = { role: "user" | "assistant"; content: string };
