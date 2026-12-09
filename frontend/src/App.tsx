import { useRef, useState } from "react";
import {
  API, speak, stopSpeaking, waitUntilNotSpeaking, setExpression, gesture,
  setRobotEnabled as tellRobotEnabled, type Gesture, type Msg,
} from "./api";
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

  // True between "Start session" and "End session". The break line checks it after
  // waiting, so it isn't spoken if the student has ended the session in the meantime.
  const sessionLive = useRef(false);

  // Pasted notes go in front of the chat as context
  function withNotes(msgs: Msg[]): Msg[] {
    if (!notes) return msgs;
    return [
      { role: "user", content: `My study material:\n${notes}` },
      { role: "assistant", content: "Got it, I'll use this material to help you." },
      ...msgs,
    ];
  }

  // ---------- Robot reactions ----------
  // Everything the robot does in response to the app goes through here, so in the
  // "app only" condition (robot switched off) it does nothing at all.
  type RobotEvent = "session_start" | "thinking" | "reply" | "card_got_it" | "focus_end" | "all_goals";

  function robotGesture(name: Gesture) {
    // Logged with the outcome, so the export shows what the robot actually did:
    // "wave", or "wave:busy" / "wave:disabled" / "wave:unreachable" if it didn't move
    gesture(name).then((result) => logEvent("robot_gesture", result === "started" ? name : `${name}:${result}`));
  }

  // The focus-end break line must not cut off a tutor reply that's still being read out
  // (POST /speak always stops the current speech). So wait until the robot is quiet first.
  async function speakBreakLineWhenQuiet() {
    let waited: number;
    try {
      waited = await waitUntilNotSpeaking(60_000, 500);   // check every 0.5 s, at most 60 s
    } catch (e) {
      console.warn("Couldn't check whether the robot is speaking; skipping the break line.", e);
      return;
    }
    if (!sessionLive.current) return;   // session ended while we were waiting
    if (waited > 0) {
      logEvent("break_speech_delayed", waited.toFixed(1));   // seconds waited, for the report
      setExpression("happy", 4);        // happy again, now that the line is finally said
    }
    speak("Nice focus session, time for a short break.");
  }

  function robotReact(event: RobotEvent) {
    if (!robotEnabled) return;
    switch (event) {
      case "session_start":
        setExpression("happy", 4);
        robotGesture("wave");
        speak("Hi! I'm your study buddy. Let's get started!");
        break;
      case "thinking":
        setExpression("thinking");
        break;
      case "reply":
        setExpression("idle");   // the face shows "talking" by itself while the reply is read out
        break;
      case "card_got_it":
        robotGesture("nod");
        setExpression("happy", 2);
        break;
      case "focus_end":
        setExpression("happy", 4);    // face and nod straight away, as the banner appears
        robotGesture("nod");
        void speakBreakLineWhenQuiet();   // the spoken line waits for any reply to finish
        break;
      case "all_goals":
        setExpression("happy", 5);
        // Short delay: the last goal is often a "Got it" card, whose nod would still be
        // running, and the robot ignores a new gesture while one is in progress.
        setTimeout(() => robotGesture("celebrate"), 1500);
        break;
    }
  }

  async function send(text: string) {
    if (!text.trim() || loading) return;
    logEvent("message_sent", String(text.length));
    const updated: Msg[] = [...messages, { role: "user", content: text }];
    setMessages(updated);
    setLoading(true);
    robotReact("thinking");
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
      robotReact("reply");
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
        robotEnabled={robotEnabled}
        onRobotEnabledChange={(on) => { setRobotEnabled(on); tellRobotEnabled(on); }}
        onStart={() => {
          startSession(participantId.trim().toUpperCase());
          logEvent("session_start", robotEnabled ? "robot_on" : "robot_off");
          tellRobotEnabled(robotEnabled);   // make sure the robot matches the switch (e.g. after a backend restart)
          sessionLive.current = true;
          robotReact("session_start");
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
          onFocusEnd={() => { setFocusCompleted((n) => n + 1); robotReact("focus_end"); }}
          goals={{
            asked: messages.some((m) => m.role === "user"),
            timerStarted,
            deckCompleted,
          }}
          celebrated={celebrated}
          onCelebrate={() => { setCelebrated(true); robotReact("all_goals"); }}
          onOpenFlashcards={() => { logEvent("flashcards_opened"); setView("flashcards"); }}
          onEndSession={() => { sessionLive.current = false; stopSpeaking(); logEvent("session_end"); setView("summary"); }}
        />
      </div>
      {view === "flashcards" && (
        <FlashcardsPage
          messages={withNotes(messages)}
          onDeckComplete={() => setDeckCompleted(true)}
          onGotIt={() => robotReact("card_got_it")}
          onBack={() => setView("study")}
        />
      )}
    </>
  );
}
