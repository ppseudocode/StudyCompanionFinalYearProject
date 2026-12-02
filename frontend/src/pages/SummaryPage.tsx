// Simple summary built from real session data.
// When you bring in the Figma Summary design, pass it these same props.
import { useState } from "react";
import { MessageSquare, Timer, Brain, Clock } from "lucide-react";
import { Button } from "../components/ui/button";

interface SummaryPageProps {
  startedAt: number;
  messageCount: number;
  focusCompleted: number;
  deckCompleted: boolean;
  onRestart: () => void;
}

export function SummaryPage(p: SummaryPageProps) {
  // Worked out once, when the summary opens
  const [minutes] = useState(() => Math.max(1, Math.round((Date.now() - p.startedAt) / 60000)));

  const stats = [
    { icon: Clock, label: "Minutes studied", value: minutes, colour: "text-indigo-600 bg-indigo-50" },
    { icon: MessageSquare, label: "Questions asked", value: p.messageCount, colour: "text-purple-600 bg-purple-50" },
    { icon: Timer, label: "Focus sessions", value: p.focusCompleted, colour: "text-emerald-600 bg-emerald-50" },
    { icon: Brain, label: "Flashcard deck", value: p.deckCompleted ? "Done" : "—", colour: "text-amber-600 bg-amber-50" },
  ];

  return (
    <div className="min-h-[100dvh] flex items-center justify-center bg-slate-50 font-sans text-slate-900 relative overflow-hidden p-4">
      <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-[50vw] h-[50vh] rounded-full bg-indigo-300/20 blur-[120px]" />
        <div className="absolute bottom-[-10%] right-[-5%] w-[40vw] h-[40vh] rounded-full bg-emerald-300/20 blur-[120px]" />
      </div>

      <div className="relative z-10 w-full max-w-lg bg-white/70 backdrop-blur-xl rounded-[24px] shadow-sm shadow-slate-200/50 border border-slate-200/60 p-8 space-y-6">
        <div>
          <h1 className="font-bold text-[22px] tracking-tight text-slate-800">Session summary</h1>
          <p className="text-sm text-slate-500">Nice work, here's what you did.</p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {stats.map((s) => (
            <div key={s.label} className="bg-white border border-slate-200 rounded-xl p-4 space-y-2">
              <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${s.colour}`}>
                <s.icon className="w-5 h-5" />
              </div>
              <p className="text-2xl font-bold text-slate-800">{s.value}</p>
              <p className="text-xs font-medium text-slate-500">{s.label}</p>
            </div>
          ))}
        </div>

        <Button onClick={p.onRestart} className="w-full bg-indigo-600 hover:bg-indigo-700 rounded-xl h-11 font-semibold">
          Start a new session
        </Button>
      </div>
    </div>
  );
}
