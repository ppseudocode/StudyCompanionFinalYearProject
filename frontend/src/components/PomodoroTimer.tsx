import { useState, useEffect } from "react";
import { Play, Pause, RotateCcw, Brain, Coffee } from "lucide-react";
import { Button } from "./ui/button";
import { Progress } from "./ui/progress";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { motion } from "motion/react";
import { logEvent } from "../log";

// Allowed lengths in minutes; the student can change them while the timer isn't running
const FOCUS_RANGE = { min: 1, max: 60, default: 25 };
const BREAK_RANGE = { min: 1, max: 15, default: 5 };

// Turn typed text into a whole number of minutes inside the range,
// or null if it isn't a number at all (then the old value is kept)
function toMinutes(text: string, range: { min: number; max: number }): number | null {
  const n = Math.round(Number(text));
  if (text.trim() === "" || !Number.isFinite(n)) return null;
  return Math.min(range.max, Math.max(range.min, n));
}

interface PomodoroTimerProps {
  onStart?: () => void;     // first time the timer is started (for the goals card)
  onFocusEnd?: () => void;  // a 25-minute focus block finished
}

export function PomodoroTimer({ onStart, onFocusEnd }: PomodoroTimerProps) {
  // Lengths in use (minutes), and the text currently typed in each box
  const [focusMin, setFocusMin] = useState(FOCUS_RANGE.default);
  const [breakMin, setBreakMin] = useState(BREAK_RANGE.default);
  const [focusText, setFocusText] = useState(String(FOCUS_RANGE.default));
  const [breakText, setBreakText] = useState(String(BREAK_RANGE.default));
  const FOCUS = focusMin * 60;  // in seconds
  const BREAK = breakMin * 60;

  const [mode, setMode] = useState<"focus" | "break">("focus");
  const [timeLeft, setTimeLeft] = useState(FOCUS_RANGE.default * 60);
  const [isRunning, setIsRunning] = useState(false);
  const [completed, setCompleted] = useState(0);

  // While running, take one second off every second
  useEffect(() => {
    if (!isRunning) return;
    const id = setInterval(() => setTimeLeft((s) => s - 1), 1000);
    return () => clearInterval(id);  // stop ticking when paused
  }, [isRunning]);

  // When the clock hits zero, switch between focus and break
  /* eslint-disable react-hooks/set-state-in-effect -- reacting to the clock reaching 0 is intended */
  useEffect(() => {
    if (timeLeft > 0) return;
    if (mode === "focus") {
      logEvent("focus_complete");
      setCompleted((c) => c + 1);
      onFocusEnd?.();
      setMode("break");
      setTimeLeft(BREAK);        // break starts straight away
    } else {
      setMode("focus");
      setTimeLeft(FOCUS);
      setIsRunning(false);       // wait for the student to start the next one
    }
  }, [timeLeft, mode, onFocusEnd, FOCUS, BREAK]);
  /* eslint-enable react-hooks/set-state-in-effect */

  const toggleTimer = () => {
    logEvent(isRunning ? "timer_pause" : "timer_start");
    if (!isRunning) onStart?.();
    setIsRunning(!isRunning);
  };

  const resetTimer = () => {
    logEvent("timer_reset");
    setIsRunning(false);
    setMode("focus");
    setTimeLeft(FOCUS);
  };

  const switchMode = (newMode: "focus" | "break") => {
    if (newMode === mode) return;
    logEvent("timer_mode", newMode);
    setMode(newMode);
    setTimeLeft(newMode === "focus" ? FOCUS : BREAK);
    setIsRunning(false);
  };

  // Called when the student leaves a box or presses Enter
  const applySettings = () => {
    if (isRunning) {           // can't change lengths mid-period: put the boxes back
      setFocusText(String(focusMin));
      setBreakText(String(breakMin));
      return;
    }
    const f = toMinutes(focusText, FOCUS_RANGE) ?? focusMin;   // not a number: keep the old value
    const b = toMinutes(breakText, BREAK_RANGE) ?? breakMin;
    setFocusText(String(f));   // show the value actually used (e.g. 90 becomes 60)
    setBreakText(String(b));
    if (f === focusMin && b === breakMin) return;   // nothing changed
    setFocusMin(f);
    setBreakMin(b);
    setTimeLeft((mode === "focus" ? f : b) * 60);   // start the current period again at its new length
    logEvent("pomodoro_settings", `focus=${f},break=${b}`);
  };

  const minutes = Math.floor(timeLeft / 60);
  const seconds = timeLeft % 60;
  const totalTime = mode === "focus" ? FOCUS : BREAK;
  const progress = ((totalTime - timeLeft) / totalTime) * 100;

  return (
    <div className="p-6 relative overflow-hidden group">
      {/* Background ambient glow */}
      <div 
        className={`absolute -top-10 -right-10 w-40 h-40 blur-3xl opacity-20 rounded-full transition-colors duration-1000 ${
          mode === "focus" ? "bg-indigo-500" : "bg-emerald-500"
        }`} 
      />

      <div className="flex items-center justify-between mb-8">
        <div>
          <h3 className="font-bold text-slate-800 text-lg tracking-tight">Focus Timer</h3>
          <p className="text-xs text-slate-400 font-medium">Sessions completed: {completed}</p>
        </div>
        <div className="bg-slate-100 p-1 rounded-xl flex gap-1 shadow-inner">
          <button
            onClick={() => switchMode("focus")}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all ${
              mode === "focus" 
                ? "bg-white shadow-sm text-indigo-700" 
                : "text-slate-500 hover:text-slate-700"
            }`}
          >
            <Brain className="w-3.5 h-3.5" />
            Focus
          </button>
          <button
            onClick={() => switchMode("break")}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all ${
              mode === "break" 
                ? "bg-white shadow-sm text-emerald-700" 
                : "text-slate-500 hover:text-slate-700"
            }`}
          >
            <Coffee className="w-3.5 h-3.5" />
            Break
          </button>
        </div>
      </div>

      <div className="text-center relative z-10 mb-8 flex flex-col items-center">
        <motion.div
          animate={{ scale: isRunning ? [1, 1.02, 1] : 1 }}
          transition={{ repeat: isRunning ? Infinity : 0, duration: 2, ease: "easeInOut" }}
          className={`text-7xl font-bold tracking-tighter ${
            mode === "focus" ? "text-indigo-600" : "text-emerald-600"
          } drop-shadow-sm`}
          style={{ fontVariantNumeric: "tabular-nums" }}
        >
          {String(minutes).padStart(2, "0")}:{String(seconds).padStart(2, "0")}
        </motion.div>
        
        <div className="w-full mt-6 space-y-2">
          <div className="flex justify-between text-xs font-medium text-slate-400">
            <span>{Math.floor(progress)}% done</span>
            <span>{Math.ceil(timeLeft / 60)} min left</span>
          </div>
          <Progress 
            value={progress} 
            className="h-3 rounded-full bg-slate-100" 
            indicatorClassName={mode === "focus" ? "bg-gradient-to-r from-indigo-500 to-purple-500" : "bg-gradient-to-r from-emerald-400 to-teal-500"}
          />
        </div>
      </div>

      <div className="flex gap-3 justify-center">
        <Button 
          onClick={toggleTimer} 
          size="lg"
          className={`flex-1 rounded-xl gap-2 shadow-md transition-all ${
            mode === "focus"
              ? "bg-indigo-600 hover:bg-indigo-700 shadow-indigo-500/20"
              : "bg-emerald-600 hover:bg-emerald-700 shadow-emerald-500/20"
          }`}
        >
          {isRunning ? (
            <>
              <Pause className="w-5 h-5 fill-current" />
              Pause Timer
            </>
          ) : (
            <>
              <Play className="w-5 h-5 fill-current" />
              Start Timer
            </>
          )}
        </Button>
        <Button onClick={resetTimer} variant="outline" size="icon" className="h-11 w-11 shrink-0 rounded-xl border-slate-200 text-slate-600 hover:bg-slate-50 shadow-sm">
          <RotateCcw className="w-5 h-5" />
        </Button>
      </div>

      {/* Length settings: only editable while the timer isn't running */}
      <div className="mt-5 pt-4 border-t border-slate-100 relative z-10">
        <div className="flex gap-3">
          {([
            { id: "focus-min", label: "Focus (min)", text: focusText, setText: setFocusText, range: FOCUS_RANGE },
            { id: "break-min", label: "Break (min)", text: breakText, setText: setBreakText, range: BREAK_RANGE },
          ] as const).map((s) => (
            <div key={s.id} className="flex-1 space-y-1.5">
              <Label htmlFor={s.id} className="text-xs font-medium text-slate-500">{s.label}</Label>
              <Input
                id={s.id}
                type="number"
                inputMode="numeric"
                min={s.range.min}
                max={s.range.max}
                step={1}
                value={s.text}
                disabled={isRunning}
                onChange={(e) => s.setText(e.target.value)}
                onBlur={applySettings}
                onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }}
                className="h-9 rounded-xl border-slate-200 bg-white text-center font-semibold text-slate-700 shadow-sm focus-visible:ring-indigo-500"
              />
            </div>
          ))}
        </div>
        <p className="text-[11px] text-slate-400 mt-2">
          {isRunning ? "Pause the timer to change the lengths." : `Focus ${FOCUS_RANGE.min}–${FOCUS_RANGE.max} min, break ${BREAK_RANGE.min}–${BREAK_RANGE.max} min.`}
        </p>
      </div>
    </div>
  );
}
