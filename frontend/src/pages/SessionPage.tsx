import { useEffect, useState } from "react";
import type { Msg } from "../api";
import { SessionNav } from "../components/SessionNav";
import { ChatPanel } from "../components/ChatPanel";
import { PomodoroTimer } from "../components/PomodoroTimer";
import { SessionProgress, type Goals } from "../components/SessionProgress";
import { StudyActions } from "../components/StudyActions";

interface SessionPageProps {
  startedAt: number;
  messages: Msg[];
  loading: boolean;
  onSend: (text: string) => void;
  onQuickAction: (name: string, prompt: string) => void;
  onTimerStart: () => void;
  onFocusEnd: () => void;
  goals: Goals;
  celebrated: boolean;
  onCelebrate: () => void;
  onOpenFlashcards: () => void;
  onEndSession: () => void;
}

// "12m" or "1h 05m" since the session started
function elapsed(startedAt: number) {
  const mins = Math.floor((Date.now() - startedAt) / 60000);
  const h = Math.floor(mins / 60);
  return h > 0 ? `${h}h ${String(mins % 60).padStart(2, "0")}m` : `${mins}m`;
}

export function SessionPage(p: SessionPageProps) {
  const [sessionTime, setSessionTime] = useState(elapsed(p.startedAt));
  const [notice, setNotice] = useState("");

  // Update the "Session: …" badge every 30 seconds
  useEffect(() => {
    const id = setInterval(() => setSessionTime(elapsed(p.startedAt)), 30000);
    return () => clearInterval(id);
  }, [p.startedAt]);

  return (
    <div className="h-[100dvh] flex flex-col bg-slate-50 font-sans text-slate-900 relative overflow-hidden">
      {/* Background decoration */}
      <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-[50vw] h-[50vh] rounded-full bg-indigo-300/20 blur-[120px]" />
        <div className="absolute bottom-[-10%] right-[-5%] w-[40vw] h-[40vh] rounded-full bg-emerald-300/20 blur-[120px]" />
        <div className="absolute top-[20%] right-[10%] w-[30vw] h-[30vh] rounded-full bg-purple-300/20 blur-[120px]" />
      </div>

      <div className="relative z-10 flex flex-col h-full w-full overflow-hidden">
        <SessionNav sessionTime={sessionTime} onEndSession={p.onEndSession} />

        <div className="flex-1 flex flex-col md:flex-row overflow-y-auto md:overflow-hidden p-4 md:p-6 gap-6 max-w-[1500px] w-full mx-auto">
          {/* Left Panel - Chat */}
          <div className="flex-1 bg-white/70 backdrop-blur-xl rounded-[24px] shadow-sm shadow-slate-200/50 border border-slate-200/60 overflow-hidden flex flex-col relative group min-h-[500px] md:min-h-0 shrink-0">
            <ChatPanel messages={p.messages} loading={p.loading} onSend={p.onSend} onQuickAction={p.onQuickAction} />
          </div>

          {/* Right Panel - Tools */}
          <div className="w-full md:w-[360px] lg:w-[400px] flex flex-col gap-6 overflow-y-auto pb-4 pr-1 shrink-0 hide-scrollbar min-h-0">
            {notice && (
              <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-2xl px-4 py-3 text-sm font-medium flex items-center justify-between gap-3 shrink-0">
                <span>{notice}</span>
                <button onClick={() => setNotice("")} className="text-emerald-700 font-semibold hover:underline">OK</button>
              </div>
            )}
            <div className="bg-white/70 backdrop-blur-xl rounded-[24px] shadow-sm shadow-slate-200/50 border border-slate-200/60 overflow-hidden shrink-0">
              <PomodoroTimer
                onStart={p.onTimerStart}
                onFocusEnd={() => { p.onFocusEnd(); setNotice("🎉 Focus session done! Enjoy your 5-minute break."); }}
              />
            </div>
            <div className="bg-white/70 backdrop-blur-xl rounded-[24px] shadow-sm shadow-slate-200/50 border border-slate-200/60 overflow-hidden shrink-0">
              <SessionProgress goals={p.goals} celebrated={p.celebrated} onCelebrate={p.onCelebrate} />
            </div>
            <div className="bg-white/70 backdrop-blur-xl rounded-[24px] shadow-sm shadow-slate-200/50 border border-slate-200/60 overflow-hidden shrink-0">
              <StudyActions
                onOpenFlashcards={p.onOpenFlashcards}
                onQuiz={() => p.onQuickAction("quiz_me", "Quiz me on what we've covered")}
                disabled={p.loading}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
