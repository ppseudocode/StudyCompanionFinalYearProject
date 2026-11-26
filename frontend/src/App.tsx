import { useState } from "react";
import ReactMarkdown from "react-markdown";
import Pomodoro from "./Pomodoro";
import Flashcards from "./Flashcards";
import { startSession, logEvent } from "./log";


type Msg = { role: "user" | "assistant"; content: string };
type View = "start" | "study" | "flashcards" | "summary";

export default function App() {
  const [view, setView] = useState<View>("start");
  const [notes, setNotes] = useState("");
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState("");
  const [participantId, setParticipantId] = useState("");

  // Pasted notes go in front of the chat as context
  function withNotes(msgs: Msg[]): Msg[] {
    if (!notes) return msgs;
    return [
      { role: "user", content: `My study material:\n${notes}` },
      { role: "assistant", content: "Got it, I'll use this material to help you." },
      ...msgs,
    ];
  }

  async function send(text: string) {
    logEvent("message_sent", String(text.length));
    const updated: Msg[] = [...messages, { role: "user", content: text }];
    setMessages(updated);
    setInput("");
    setLoading(true);
    try {
      const res = await fetch("http://127.0.0.1:8000/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: withNotes(updated) }),
      });
      if (!res.ok) throw new Error(`Server error ${res.status}`);
      const data = await res.json();
      setMessages([...updated, { role: "assistant", content: data.answer }]);
    } catch {
      setMessages([...updated, { role: "assistant", content: "Sorry, something went wrong. Please try again." }]);
    } finally {
      setLoading(false);
    }
  }

  if (view === "start") {
    return (
      <div style={{ maxWidth: 700, margin: "40px auto", fontFamily: "sans-serif" }}>
        <h1>Let's ace this!</h1>
        <textarea rows={10} style={{ width: "100%" }} value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Paste your study material here... (optional)" />
        <input value={participantId} onChange={(e) => setParticipantId(e.target.value)}
          placeholder="Participant ID" />
        <button disabled={!participantId.trim()}
          onClick={() => { startSession(participantId.trim()); logEvent("session_start"); setView("study"); }}>
          Start Learning Session
        </button>
      </div>
    );
  }

if (view === "flashcards") {
  return <Flashcards messages={withNotes(messages)} onBack={() => setView("study")} />;
}

  if (view === "summary") {
    return (
      <div style={{ maxWidth: 700, margin: "40px auto", fontFamily: "sans-serif" }}>
        <h2>Session summary</h2>
        <p>Messages this session: {messages.length}</p>
        <button onClick={() => { setMessages([]); setNotes(""); setView("start"); }}>
          Start a new session
        </button>
      </div>
    );
  }

  // Study dashboard: chat on the left, timer and tools on the right
  return (
    <div style={{ display: "flex", gap: 24, maxWidth: 1100, margin: "40px auto", fontFamily: "sans-serif", textAlign: "left" }}>
      <div style={{ flex: 2 }}>
        <h1>Study Companion</h1>
        {messages.map((m, i) => (
          <div key={i} style={{ margin: "12px 0", padding: 10, borderRadius: 8,
               background: m.role === "user" ? "#e8f0fe" : "#f4f4f4" }}>
            <strong>{m.role === "user" ? "You" : "Companion"}</strong>
            <ReactMarkdown>{m.content}</ReactMarkdown>
          </div>
        ))}
        <div style={{ margin: "8px 0" }}>
          <button onClick={() => { logEvent("quick_action", "explain_simply"); send("Explain that more simply"); }} disabled={loading}>Explain simply</button>
          <button onClick={() => { logEvent("quick_action", "quiz_me"); send("Quiz me on what we've covered"); }} disabled={loading} style={{ marginLeft: 8 }}>Quiz me</button>
        </div>
        <textarea rows={3} style={{ width: "100%" }} value={input}
          onChange={(e) => setInput(e.target.value)} placeholder="Ask me anything..." />
        <button onClick={() => send(input)} disabled={loading || !input}>
          {loading ? "Thinking..." : "Send"}
        </button>
      </div>
      <div style={{ flex: 1 }}>
        <Pomodoro onFocusEnd={() => setNotice("🎉 Focus session done! Enjoy your 5-minute break.")} />
        {notice && (
          <div style={{ background: "#e6f7ec", padding: 10, borderRadius: 8, marginBottom: 12 }}>
            {notice} <button onClick={() => setNotice("")}>OK</button>
          </div>
        )}
        <button onClick={() => { logEvent("flashcards_opened"); setView("flashcards"); }} style={{ display: "block", marginBottom: 8 }}>Smart Flashcards</button>
        <button onClick={() => { logEvent("session_end"); setView("summary"); }} style={{ display: "block" }}>End Session</button>
      </div>
    </div>
  );
}