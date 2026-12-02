import { Clock, BookOpen } from "lucide-react";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";

interface SessionNavProps {
  sessionTime: string;
  onEndSession: () => void;
}

export function SessionNav({ sessionTime, onEndSession }: SessionNavProps) {
  return (
    <nav className="border-b border-slate-200/60 px-6 py-4 flex items-center justify-between bg-white/70 backdrop-blur-xl shadow-sm/50 sticky top-0 z-20 shrink-0">
      {/* Left section */}
      <div className="flex items-center gap-6">
        <div className="flex items-center gap-2.5">
          <div className="bg-gradient-to-br from-indigo-500 to-purple-500 p-2 rounded-xl shadow-sm shadow-indigo-500/20">
            <BookOpen className="w-5 h-5 text-white" />
          </div>
          <span className="font-bold text-[19px] tracking-tight text-slate-800">StudySpace</span>
        </div>
        
        <div className="h-6 w-px bg-slate-200 hidden md:block"></div>
        
        <div className="hidden md:flex items-center gap-4">
          <Badge variant="secondary" className="flex items-center gap-1.5 px-3 py-1 bg-white border border-slate-200 shadow-sm text-slate-700 hover:bg-slate-50 transition-colors rounded-full">
            <Clock className="w-3.5 h-3.5 text-indigo-500" />
            <span className="font-medium">Session: {sessionTime}</span>
          </Badge>
        </div>
      </div>

      {/* Right section */}
      <div className="flex items-center gap-4">
        <Button onClick={onEndSession} className="bg-red-500 hover:bg-red-600 shadow-md transition-all shadow-red-500/20 font-semibold rounded-xl px-5 text-[15px]">
          End Session
        </Button>
      </div>
    </nav>
  );
}
