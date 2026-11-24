import { useState } from "react";
import ReactMarkdown from "react-markdown";
import Pomodoro from "./Pomodoro";

type Msg = { role: "user" | "assistant"; content: string };

export default function App() {
  const [messages, setMessages] = useState<Msg[]>([]); // the whole conversation
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState("");

  async function send() {
    const updated: Msg[] = [...messages, { role: "user", content: input }];
    setMessages(updated);  // show the student's message straight away
    setInput("");
    setLoading(true);
    try {
      const res = await fetch("http://127.0.0.1:8000/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: updated }),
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

  return (
    <div style={{ maxWidth: 700, margin: "40px auto", fontFamily: "sans-serif", textAlign: "left" }}>
      <h1>Study Companion</h1>
      <Pomodoro onFocusEnd={() => setNotice("🎉 Focus session done! Enjoy your 5-minute break.")} />
      {notice && (
        <div style={{ background: "#e6f7ec", padding: 10, borderRadius: 8, marginBottom: 12 }}>
         {notice} <button onClick={() => setNotice("")} style={{ marginLeft: 8 }}>OK</button>
        </div>
      )}
      {messages.map((m, i) => (
        <div key={i} style={{ margin: "12px 0", padding: 10, borderRadius: 8,
             background: m.role === "user" ? "#e8f0fe" : "#f4f4f4" }}>
          <strong>{m.role === "user" ? "You" : "Companion"}</strong>
          <ReactMarkdown>{m.content}</ReactMarkdown>
        </div>
      ))}
      <textarea rows={3} style={{ width: "100%" }} value={input}
        onChange={(e) => setInput(e.target.value)}
        placeholder="Ask a question or paste your study material..." />
      <button onClick={send} disabled={loading || !input}>
        {loading ? "Thinking..." : "Send"}
      </button>
    </div>
  );
}