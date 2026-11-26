import { useEffect, useState } from "react";
import { logEvent } from "./log";

type Card = { question: string; answer: string };
type Msg = { role: "user" | "assistant"; content: string };

export default function Flashcards({ messages, onBack }: { messages: Msg[]; onBack: () => void }) {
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
      const res = await fetch("http://127.0.0.1:8000/flashcards", {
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

  useEffect(() => { generate(); }, []);  // make cards as soon as the screen opens

  function answer(knewIt: boolean) {
    logEvent(knewIt ? "card_got_it" : "card_needs_review");
    if (index + 1 >= cards.length) {
      const finalGotIt = knewIt ? gotIt + 1 : gotIt;  // state hasn't updated yet
      logEvent("deck_complete", `${finalGotIt}/${cards.length}`);
    }
    if (knewIt) setGotIt(gotIt + 1); else setReview(review + 1);
    setIndex(index + 1);
    setRevealed(false);
  }

  const box = { maxWidth: 560, margin: "40px auto", fontFamily: "sans-serif", textAlign: "center" as const };

  if (loading) return <div style={box}><p>Making your flashcards...</p></div>;
  if (error || cards.length === 0)
    return <div style={box}><p>{error || "No cards yet."}</p><button onClick={onBack}>Back to study</button></div>;

  if (index >= cards.length) {
    return (
      <div style={box}>
        <h2>Deck Completed!</h2>
        <p>Got It: {gotIt} · To Review: {review}</p>
        <button onClick={generate}>Study Again</button>
        <button onClick={onBack} style={{ marginLeft: 8 }}>Back to study</button>
      </div>
    );
  }

  const card = cards[index];
  return (
    <div style={box}>
      <div style={{ display: "flex", justifyContent: "space-between" }}>
        <span>QUICK REVIEW</span><span>{index + 1} / {cards.length}</span>
      </div>
      <div style={{ height: 8, background: "#eee", borderRadius: 4, margin: "8px 0 24px" }}>
        <div style={{ height: 8, width: `${(index / cards.length) * 100}%`, background: "#6c63ff", borderRadius: 4 }} />
      </div>
      <div onClick={() => { setRevealed(true); logEvent("card_revealed"); }}
           style={{ minHeight: 200, padding: 32, borderRadius: 16, cursor: "pointer", fontSize: 22,
                    background: revealed ? "#7b5cff" : "#fff", color: revealed ? "#fff" : "#111",
                    boxShadow: "0 4px 20px rgba(0,0,0,0.08)" }}>
        <small>{revealed ? "ANSWER" : "QUESTION"}</small>
        <p>{revealed ? card.answer : card.question}</p>
      </div>
      {!revealed ? (
        <button onClick={() => { setRevealed(true); logEvent("card_revealed"); }} style={{ marginTop: 24 }}>Reveal Answer →</button>
      ) : (
        <div style={{ marginTop: 24 }}>
          <button onClick={() => answer(false)}>Needs Review</button>
          <button onClick={() => answer(true)} style={{ marginLeft: 8 }}>Got It</button>
        </div>
      )}
      <div><button onClick={onBack} style={{ marginTop: 16 }}>Back to study</button></div>
    </div>
  );
}