import { Brain, FileQuestion, ChevronRight, Zap } from "lucide-react";

interface StudyActionsProps {
  onOpenFlashcards: () => void;
  onQuiz: () => void;
  disabled?: boolean;
}

export function StudyActions({ onOpenFlashcards, onQuiz, disabled }: StudyActionsProps) {
  return (
    <div className="p-6">
      <div className="flex items-center gap-2 mb-4">
        <Zap className="w-5 h-5 text-indigo-500 fill-indigo-100" />
        <h3 className="font-bold text-slate-800">Quick Tools</h3>
      </div>
      
      <div className="space-y-3">
        <button onClick={onOpenFlashcards} className="w-full group relative overflow-hidden bg-white hover:bg-slate-50 border border-slate-200 hover:border-indigo-300 transition-all rounded-xl p-4 flex items-center gap-4 text-left shadow-sm hover:shadow-md">
          <div className="bg-indigo-50 p-3 rounded-lg group-hover:bg-indigo-100 transition-colors">
            <Brain className="w-5 h-5 text-indigo-600" />
          </div>
          <div className="flex-1">
            <h4 className="font-semibold text-slate-800 text-[15px]">Smart Flashcards</h4>
            <p className="text-xs text-slate-500 mt-0.5">Quick-fire cards made from your session</p>
          </div>
          <ChevronRight className="w-5 h-5 text-slate-300 group-hover:text-indigo-400 group-hover:translate-x-1 transition-all" />
        </button>

        <button onClick={onQuiz} disabled={disabled} className="disabled:opacity-50 w-full group relative overflow-hidden bg-white hover:bg-slate-50 border border-slate-200 hover:border-purple-300 transition-all rounded-xl p-4 flex items-center gap-4 text-left shadow-sm hover:shadow-md">
          <div className="bg-purple-50 p-3 rounded-lg group-hover:bg-purple-100 transition-colors">
            <FileQuestion className="w-5 h-5 text-purple-600" />
          </div>
          <div className="flex-1">
            <h4 className="font-semibold text-slate-800 text-[15px]">Practice Quizzes</h4>
            <p className="text-xs text-slate-500 mt-0.5">Your companion quizzes you in the chat</p>
          </div>
          <ChevronRight className="w-5 h-5 text-slate-300 group-hover:text-purple-400 group-hover:translate-x-1 transition-all" />
        </button>
      </div>
    </div>
  );
}
