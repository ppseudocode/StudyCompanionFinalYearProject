import { useState } from "react";
import { API, speak, stopSpeaking, type Msg } from "./api";
import { startSession, logEvent } from "./log";
import { StartPage } from "./pages/StartPage";
import { SessionPage } from "./pages/SessionPage";
import { FlashcardsPage } from "./pages/FlashcardsPage";
import { SummaryPage } from "./pages/SummaryPage";

type View = "start" | "study" | "flashcards" | "summary";

// App holds the session's data and decides which page to show.
// The pages themselves only draw things and call these functions.
export default function App() {
  const [view, setView] = useState<View>("start");
  const [participantId, setParticipantId] = useState("");
  const [notes, setNotes] = useState("");
  const [robotEnabled, setRobotEnabled] = useState(true);
  const [startedAt, setStartedAt] = useState(0);

  const [messages, setMessages] = useState<Msg[]>([]);
  const [loading, setLoading] = useState(false);

  // Used by the "Your Goals" card and the summary
  const [timerStarted, setTimerStarted] = useState(false);
  const [focusCompleted, setFocusCompleted] = useState(0);
  const [deckCompleted, setDeckCompleted] = useState(false);
  const [celebrated, setCelebrated] = useState(false);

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
    if (!text.trim() || loading) return;
    logEvent("message_sent", String(text.length));
    const updated: Msg[] = [...messages, { role: "user", content: text }];
    setMessages(updated);
    setLoading(true);
    try {
      const res = await fetch(`${API}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: withNotes(updated) }),
      });
      if (!res.ok) throw new Error(`Server error ${res.status}`);
      const data = await res.json();
      setMessages([...updated, { role: "assistant", content: data.answer }]);
      if (robotEnabled) speak(data.answer);   // robot reads the reply aloud (not in the app-only condition)
    } catch {
      setMessages([...updated, { role: "assistant", content: "Sorry, something went wrong. Please try again." }]);
    } finally {
      setLoading(false);
    }
  }

  function quickAction(name: string, prompt: string) {
    logEvent("quick_action", name);
    send(prompt);
  }

  function resetEverything() {
    setMessages([]); setNotes(""); setParticipantId("");
    setTimerStarted(false); setFocusCompleted(0); setDeckCompleted(false); setCelebrated(false);
    setView("start");
  }

  if (view === "start") {
    return (
      <StartPage
        participantId={participantId} onParticipantIdChange={setParticipantId}
        notes={notes} onNotesChange={setNotes}
        robotEnabled={robotEnabled} onRobotEnabledChange={setRobotEnabled}
        onStart={() => {
          startSession(participantId.trim().toUpperCase());
          logEvent("session_start", robotEnabled ? "robot_on" : "robot_off");
          setStartedAt(Date.now());
          setView("study");
        }}
      />
    );
  }

  if (view === "summary") {
    return (
      <SummaryPage
        startedAt={startedAt}
        messageCount={messages.filter((m) => m.role === "user").length}
        focusCompleted={focusCompleted}
        deckCompleted={deckCompleted}
        onRestart={resetEverything}
      />
    );
  }

  // Study + flashcards: the session screen stays mounted (just hidden) while
  // flashcards are open, so the focus timer and typed text aren't lost.
  return (
    <>
      <div hidden={view !== "study"}>
        <SessionPage
          startedAt={startedAt}
          messages={messages}
          loading={loading}
          onSend={send}
          onQuickAction={quickAction}
          onTimerStart={() => setTimerStarted(true)}
          onFocusEnd={() => setFocusCompleted((n) => n + 1)}
          goals={{
            asked: messages.some((m) => m.role === "user"),
            timerStarted,
            deckCompleted,
          }}
          celebrated={celebrated}
          onCelebrate={() => setCelebrated(true)}
          onOpenFlashcards={() => { logEvent("flashcards_opened"); setView("flashcards"); }}
          onEndSession={() => { stopSpeaking(); logEvent("session_end"); setView("summary"); }}
        />
      </div>
      {view === "flashcards" && (
        <FlashcardsPage
          messages={withNotes(messages)}
          onDeckComplete={() => setDeckCompleted(true)}
          onBack={() => setView("study")}
        />
      )}
    </>
  );
}
