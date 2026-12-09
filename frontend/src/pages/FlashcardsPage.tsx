// Your original Flashcards.tsx logic, restyled to match the session screen.
// When you bring in the Figma Flashcards design, keep everything above `return`.
import { useEffect, useState, type ReactNode } from "react";
import { ArrowLeft, Brain, RotateCcw } from "lucide-react";
import { API, type Msg } from "../api";
import { logEvent } from "../log";
import { Button } from "../components/ui/button";
import { Progress } from "../components/ui/progress";

type Card = { question: string; answer: string };

interface FlashcardsPageProps {
  messages: Msg[];
  onDeckComplete: () => void;
  onGotIt?: () => void;   // student pressed "Got It" (robot reacts)
  onBack: () => void;
}

export function FlashcardsPage({ messages, onDeckComplete, onGotIt, onBack }: FlashcardsPageProps) {
  const [cards, setCards] = useState<Card[]>([]);
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [gotIt, setGotIt] = useState(0);
  const [review, setReview] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function generate() {
    setLoading(true); setError("");
    setIndex(0); setRevealed(false); setGotIt(0); setReview(0);
    try {
      const res = await fetch(`${API}/flashcards`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages }),
      });
      const data = await res.json();
      if (data.error) setError(data.error);
      setCards(data.cards);
    } catch {
      setError("Something went wrong, please try again.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetching once on open is intended
    generate();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);  // make cards as soon as the screen opens

  function reveal() {
    setRevealed(true);
    logEvent("card_revealed");
  }

  function answer(knewIt: boolean) {
    logEvent(knewIt ? "card_got_it" : "card_needs_review");
    if (knewIt) onGotIt?.();
    if (index + 1 >= cards.length) {
      const finalGotIt = knewIt ? gotIt + 1 : gotIt;  // state hasn't updated yet
      logEvent("deck_complete", `${finalGotIt}/${cards.length}`);
      onDeckComplete();
    }
    if (knewIt) setGotIt(gotIt + 1); else setReview(review + 1);
    setIndex(index + 1);
    setRevealed(false);
  }

  // ---------- Layout ----------
  const shell = (children: ReactNode) => (
    <div className="min-h-[100dvh] flex flex-col items-center justify-center bg-slate-50 font-sans text-slate-900 relative overflow-hidden p-4">
      <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-[50vw] h-[50vh] rounded-full bg-indigo-300/20 blur-[120px]" />
        <div className="absolute bottom-[-10%] right-[-5%] w-[40vw] h-[40vh] rounded-full bg-purple-300/20 blur-[120px]" />
      </div>
      <div className="relative z-10 w-full max-w-xl">{children}</div>
    </div>
  );

  const backButton = (
    <Button variant="ghost" onClick={onBack} className="text-slate-600 rounded-xl">
      <ArrowLeft className="w-4 h-4 mr-1" /> Back to study
    </Button>
  );

  if (loading) {
    return shell(
      <div className="text-center space-y-4">
        <Brain className="w-10 h-10 text-indigo-500 mx-auto animate-pulse" />
        <p className="text-slate-600 font-medium">Making your flashcards...</p>
      </div>
    );
  }

  if (error || cards.length === 0) {
    return shell(
      <div className="text-center space-y-4">
        <p className="text-slate-600">{error || "No cards yet."}</p>
        <div className="flex gap-2 justify-center">
          <Button onClick={generate} className="bg-indigo-600 hover:bg-indigo-700 rounded-xl">Try again</Button>
          {backButton}
        </div>
      </div>
    );
  }

  if (index >= cards.length) {
    return shell(
      <div className="bg-white/70 backdrop-blur-xl rounded-[24px] border border-slate-200/60 shadow-sm p-8 text-center space-y-6">
        <h2 className="text-2xl font-bold text-slate-800">Deck Completed! 🎉</h2>
        <div className="flex justify-center gap-4">
          <div className="bg-emerald-50 text-emerald-700 rounded-xl px-5 py-3">
            <p className="text-2xl font-bold">{gotIt}</p><p className="text-xs font-semibold">Got It</p>
          </div>
          <div className="bg-amber-50 text-amber-700 rounded-xl px-5 py-3">
            <p className="text-2xl font-bold">{review}</p><p className="text-xs font-semibold">To Review</p>
          </div>
        </div>
        <div className="flex gap-2 justify-center">
          <Button onClick={generate} className="bg-indigo-600 hover:bg-indigo-700 rounded-xl">
            <RotateCcw className="w-4 h-4 mr-1" /> Study Again
          </Button>
          {backButton}
        </div>
      </div>
    );
  }

  const card = cards[index];
  return shell(
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        {backButton}
        <span className="text-sm font-semibold text-slate-500">{index + 1} / {cards.length}</span>
      </div>

      <Progress value={(index / cards.length) * 100} className="h-2.5 bg-slate-100"
        indicatorClassName="bg-gradient-to-r from-indigo-500 to-purple-500" />

      <button
        onClick={() => !revealed && reveal()}
        className={`w-full min-h-[240px] rounded-[24px] p-8 flex flex-col items-center justify-center gap-3 text-center shadow-lg transition-colors ${
          revealed
            ? "bg-gradient-to-br from-indigo-500 to-purple-600 text-white shadow-indigo-500/20"
            : "bg-white text-slate-800 border border-slate-200/60 shadow-slate-200/50 cursor-pointer hover:border-indigo-200"
        }`}
      >
        <span className={`text-xs font-bold tracking-widest ${revealed ? "text-indigo-100" : "text-indigo-500"}`}>
          {revealed ? "ANSWER" : "QUESTION"}
        </span>
        <p className="text-xl font-semibold leading-snug">{revealed ? card.answer : card.question}</p>
      </button>

      {!revealed ? (
        <Button onClick={reveal} className="w-full h-11 bg-indigo-600 hover:bg-indigo-700 rounded-xl font-semibold">
          Reveal Answer →
        </Button>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          <Button onClick={() => answer(false)} variant="outline"
            className="h-11 rounded-xl border-amber-200 text-amber-700 hover:bg-amber-50 font-semibold">
            Needs Review
          </Button>
          <Button onClick={() => answer(true)}
            className="h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 font-semibold">
            Got It
          </Button>
        </div>
      )}
    </div>
  );
}
