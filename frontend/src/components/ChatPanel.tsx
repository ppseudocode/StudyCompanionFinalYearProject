import { useState, useRef, useEffect } from "react";
import { Send, Sparkles, BookA, Calculator, HelpCircle, User, GraduationCap } from "lucide-react";
import { Button } from "./ui/button";
import { Textarea } from "./ui/textarea";
import { Avatar } from "./ui/avatar";
import { motion, AnimatePresence } from "motion/react";
import ReactMarkdown from "react-markdown";
import type { Msg } from "../api";

interface ChatPanelProps {
  messages: Msg[];
  loading: boolean;
  onSend: (text: string) => void;
  onQuickAction: (name: string, prompt: string) => void;
}

// Shown at the top of the chat only – it isn't sent to Claude
const GREETING = "Hi! I'm here to help you study. Ask me anything about your subjects, or let me know if you need help understanding a topic.";

export function ChatPanel({ messages, loading, onSend, onQuickAction }: ChatPanelProps) {
  const [input, setInput] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

  const handleSend = () => {
    if (!input.trim() || loading) return;
    onSend(input);
    setInput("");
  };

  // Keep the newest message in view
  useEffect(() => {
    const box = scrollRef.current;
    if (box) box.scrollTo({ top: box.scrollHeight, behavior: "smooth" });
  }, [messages, loading]);

  const shown = [{ role: "assistant" as const, content: GREETING }, ...messages];

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="p-5 border-b border-slate-200/60 bg-white shrink-0 shadow-sm/30 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="bg-gradient-to-br from-indigo-500 to-purple-500 w-10 h-10 rounded-xl flex items-center justify-center shadow-md shadow-indigo-500/20">
            <GraduationCap className="w-5 h-5 text-white" />
          </div>
          <div>
            <h2 className="font-bold text-slate-800 flex items-center gap-1.5">
              Study Companion <Sparkles className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
            </h2>
            <p className="text-xs text-slate-500 font-medium">Ready to explain & practice</p>
          </div>
        </div>
      </div>

      <div ref={scrollRef} className="flex-1 min-h-0 overflow-y-auto px-5 py-6 bg-slate-50/50">
        <div className="space-y-6">
          <AnimatePresence>
            {shown.map((message, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 10, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.2 }}
                className={`flex gap-3 ${message.role === "user" ? "justify-end" : ""}`}
              >
                {message.role === "assistant" && (
                  <Avatar className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-500 shadow-sm flex items-center justify-center shrink-0">
                    <GraduationCap className="w-4 h-4 text-white" />
                  </Avatar>
                )}
                
                <div
                  className={`max-w-[75%] rounded-2xl px-4 py-3 text-[15px] leading-relaxed shadow-sm ${
                    message.role === "user"
                      ? "bg-indigo-600 text-white rounded-br-sm"
                      : "bg-white text-slate-800 border border-slate-200/60 rounded-bl-sm"
                  }`}
                >
                  {message.role === "assistant" ? (
                    <div className="markdown"><ReactMarkdown>{message.content}</ReactMarkdown></div>
                  ) : (
                    <span className="whitespace-pre-wrap">{message.content}</span>
                  )}
                </div>
                
                {message.role === "user" && (
                  <Avatar className="w-8 h-8 rounded-lg bg-slate-800 flex items-center justify-center shrink-0">
                    <User className="w-4 h-4 text-white" />
                  </Avatar>
                )}
              </motion.div>
            ))}
          </AnimatePresence>
          {loading && (
            <div className="flex gap-3">
              <Avatar className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-500 shadow-sm flex items-center justify-center shrink-0">
                <GraduationCap className="w-4 h-4 text-white" />
              </Avatar>
              <div className="bg-white border border-slate-200/60 rounded-2xl rounded-bl-sm px-4 py-3 text-[15px] text-slate-500 shadow-sm">
                Thinking<span className="animate-pulse">...</span>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="p-4 border-t border-slate-200/60 bg-white/80 backdrop-blur-md shrink-0 shadow-[0_-4px_20px_-10px_rgba(0,0,0,0.1)]">
        {(
          <div className="flex gap-2 mb-3 overflow-x-auto pb-1 no-scrollbar">
            <Button variant="secondary" size="sm" disabled={loading || messages.length === 0} onClick={() => onQuickAction("explain_simply", "Explain that more simply")} className="rounded-full text-xs bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-100 shrink-0">
              <HelpCircle className="w-3.5 h-3.5 mr-1" /> Explain simply
            </Button>
            <Button variant="secondary" size="sm" disabled={loading} onClick={() => onQuickAction("quiz_me", "Quiz me on what we've covered")} className="rounded-full text-xs bg-purple-50 text-purple-700 hover:bg-purple-100 border border-purple-100 shrink-0">
              <BookA className="w-3.5 h-3.5 mr-1" /> Quiz me
            </Button>
            <Button variant="secondary" size="sm" disabled={loading} onClick={() => onQuickAction("solve_step_by_step", "Help me work through a problem step by step")} className="rounded-full text-xs bg-teal-50 text-teal-700 hover:bg-teal-100 border border-teal-100 shrink-0">
              <Calculator className="w-3.5 h-3.5 mr-1" /> Step by step
            </Button>
          </div>
        )}

        <div className="flex gap-2 relative">
          <Textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={loading ? "Thinking..." : "Ask me anything..."}
            className="resize-none pr-12 min-h-[52px] h-[52px] py-3.5 rounded-xl border-slate-200 shadow-sm focus-visible:ring-indigo-500"
            rows={1}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
          />
          <Button 
            onClick={handleSend}
            disabled={loading || !input.trim()}
            size="icon"
            className={`absolute right-2 top-2 h-9 w-9 shrink-0 rounded-lg transition-all ${
              input.trim() ? "bg-indigo-600 hover:bg-indigo-700 shadow-sm shadow-indigo-500/30" : "bg-slate-100 text-slate-400 hover:bg-slate-200"
            }`}
          >
            <Send className="w-4 h-4 ml-0.5" />
          </Button>
        </div>
      </div>
    </div>
  );
}
