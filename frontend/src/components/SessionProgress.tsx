import { useEffect, useRef } from "react";
import { CheckCircle2, Circle, Trophy } from "lucide-react";
import { Progress } from "./ui/progress";
import { motion } from "motion/react";
import confetti from "canvas-confetti";
import { logEvent } from "../log";

export interface Goals {
  asked: boolean;         // sent at least one message
  timerStarted: boolean;  // started the focus timer
  deckCompleted: boolean; // finished a flashcard deck
}

// Goals tick themselves off from what the student actually does
interface SessionProgressProps {
  goals: Goals;
  celebrated: boolean;      // confetti already shown this session?
  onCelebrate: () => void;
}

export function SessionProgress({ goals, celebrated, onCelebrate }: SessionProgressProps) {
  const items = [
    { id: "asked", label: "Ask your companion a question", completed: goals.asked },
    { id: "timer", label: "Start a focus timer", completed: goals.timerStarted },
    { id: "deck", label: "Complete a flashcard deck", completed: goals.deckCompleted },
  ];
  const allDone = items.every((i) => i.completed);

  // Confetti (and a log entry) once, when every goal is done
  const fired = useRef(false);  // stops React's dev mode logging it twice
  useEffect(() => {
    if (allDone && !celebrated && !fired.current) {
      fired.current = true;
      logEvent("all_goals_complete");
      confetti({ particleCount: 100, spread: 70, origin: { y: 0.6 }, colors: ["#4f46e5", "#10b981", "#f59e0b"] });
      onCelebrate();
    }
  }, [allDone, celebrated, onCelebrate]);

  const completedCount = items.filter((item) => item.completed).length;
  const progress = (completedCount / items.length) * 100;

  return (
    <div className="p-6">
      <div className="mb-6">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Trophy className="w-5 h-5 text-amber-500 fill-amber-500/20" />
            <h3 className="font-bold text-slate-800">Your Goals</h3>
          </div>
          <span className="text-sm font-semibold text-slate-500 bg-slate-100 px-2 py-1 rounded-md">
            {completedCount}/{items.length}
          </span>
        </div>
        <Progress 
          value={progress} 
          className="h-2.5 bg-slate-100" 
          indicatorClassName="bg-amber-400"
        />
      </div>

      <div className="space-y-3">
        {items.map((item) => (
          <motion.div
            key={item.id}
            className={`group flex items-center gap-3 p-3 rounded-xl transition-all border ${
              item.completed 
                ? "bg-slate-50 border-slate-200/60" 
                : "bg-white border-slate-200 hover:border-indigo-200 hover:shadow-sm"
            }`}
          >
            {item.completed ? (
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ type: "spring", stiffness: 300, damping: 20 }}
              >
                <CheckCircle2 className="w-5 h-5 text-indigo-500 fill-indigo-100 shrink-0" />
              </motion.div>
            ) : (
              <Circle className="w-5 h-5 text-slate-300 group-hover:text-indigo-300 shrink-0 transition-colors" />
            )}
            <span
              className={`text-[15px] font-medium transition-all ${
                item.completed ? "text-slate-400 line-through" : "text-slate-700"
              }`}
            >
              {item.label}
            </span>
          </motion.div>
        ))}
      </div>
    </div>
  );
}
