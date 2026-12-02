import { useState, useEffect } from "react";
import { Play, Pause, RotateCcw, Brain, Coffee } from "lucide-react";
import { Button } from "./ui/button";
import { Progress } from "./ui/progress";
import { motion } from "motion/react";
import { logEvent } from "../log";

const FOCUS = 25 * 60;  // 25 minutes, in seconds
const BREAK = 5 * 60;   // 5 minutes

interface PomodoroTimerProps {
  onStart?: () => void;     // first time the timer is started (for the goals card)
  onFocusEnd?: () => void;  // a 25-minute focus block finished
}

export function PomodoroTimer({ onStart, onFocusEnd }: PomodoroTimerProps) {
  const [mode, setMode] = useState<"focus" | "break">("focus");
  const [timeLeft, setTimeLeft] = useState(FOCUS);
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
  }, [timeLeft, mode, onFocusEnd]);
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
    </div>
  );
}
