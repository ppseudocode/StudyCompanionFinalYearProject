import { useEffect, useState } from "react";
import { logEvent } from "./log";

const FOCUS = 25 * 60;  // 25 minutes, in seconds
const BREAK = 5 * 60;   // 5 minutes

type Props = { onFocusEnd?: () => void };  // lets App react when a session ends

export default function Pomodoro({ onFocusEnd }: Props) {
  const [mode, setMode] = useState<"focus" | "break">("focus");
  const [secondsLeft, setSecondsLeft] = useState(FOCUS);
  const [running, setRunning] = useState(false);
  const [completed, setCompleted] = useState(0);

  // While running, take one second off every second
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearInterval(id);  // stop ticking when paused
  }, [running]);

  // When the clock hits zero, switch between focus and break
  useEffect(() => {
    if (secondsLeft > 0) return;
    if (mode === "focus") {
      logEvent("focus_complete");
      setCompleted((c) => c + 1);
      onFocusEnd?.();          // tell App a session finished
      setMode("break");
      setSecondsLeft(BREAK);
    } else {
      setMode("focus");
      setSecondsLeft(FOCUS);
      setRunning(false);       // wait for the student to start the next one
    }
  }, [secondsLeft, mode, onFocusEnd]);

  function reset() {
    logEvent("timer_reset");
    setRunning(false);
    setMode("focus");
    setSecondsLeft(FOCUS);
  }

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const ss = String(secondsLeft % 60).padStart(2, "0");

  return (
    <div style={{ padding: 12, borderRadius: 8, marginBottom: 16,
         background: mode === "focus" ? "#fff4e5" : "#e6f7ec" }}>
      <strong>{mode === "focus" ? "Focus time" : "Break time"}</strong>
      <div style={{ fontSize: 40, fontWeight: "bold" }}>{mm}:{ss}</div>
      <button onClick={() => { logEvent(running ? "timer_pause" : "timer_start"); setRunning(!running); }}>{running ? "Pause" : "Start"}</button>
      <button onClick={reset} style={{ marginLeft: 8 }}>Reset</button>
      <span style={{ marginLeft: 12 }}>Sessions completed: {completed}</span>
    </div>
  );
}