from fastapi import FastAPI
from pydantic import BaseModel
from dotenv import load_dotenv
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import PlainTextResponse, FileResponse
from typing import Literal, Optional
from pathlib import Path

import anthropic
import json
import sqlite3, datetime, time


load_dotenv()                 # reads your key from .env
import speech   # the robot's voice (speech.py)
import robot    # the robot's servos (robot.py)
import led_face # the robot's LED matrix face (led_face.py)
client = anthropic.Anthropic() # connects to Claude using that key
app = FastAPI()
speech.warm_up()  # load the voice in the background so the first reply isn't slow
robot.start()     # connect to the servo board and move everything to rest

class Message(BaseModel):
    role: str       # "user" or "assistant"
    content: str

class Chat(BaseModel):
    messages: list[Message]

@app.post("/chat")
def chat(c: Chat):
    history = [m.model_dump() for m in c.messages][-20:]  # last 20 messages only
    reply = client.messages.create(
        model="claude-haiku-5-5",
        max_tokens=1500,
        system="You are a friendly, laid-back study buddy. Talk like a supportive friend," \
        " not a teacher: casual language, the odd emoji, lots of encouragement, " \
        "never make the student feel silly for asking. Explain things step by step in plain language," \
        " using everyday examples. Keep answers under 200 words unless asked for more.", #system="You are a patient study companion. Explain step by step in plain language. Keep answers under 200 words unless the student asks for more detail.",
        messages=history,
    )
    if reply.stop_reason == "max_tokens":
        print("WARNING: answer was cut off by max_tokens")
    answer = "".join(b.text for b in reply.content if b.type == "text")
    return {"answer": answer}

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],  # only your frontend may call the API
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.post("/flashcards")
def flashcards(c: Chat):
    material = "\n".join(m.content for m in c.messages)[-6000:]
    reply = client.messages.create(
        model="claude-haiku-5-5",
        max_tokens=1500,
        system="You create study flashcards. Reply with ONLY a JSON array, no other text.",
        messages=[{"role": "user", "content":
            f'Make 5 flashcards from this material as [{{"question": "...", "answer": "..."}}]. '
            f'Keep answers short.\n\n{material}'}],
    )
    text = "".join(b.text for b in reply.content if b.type == "text")
    text = text.strip().removeprefix("```json").removeprefix("```").removesuffix("```")
    try:
        return {"cards": json.loads(text)}
    except json.JSONDecodeError:
        return {"cards": [], "error": "Couldn't make flashcards, please try again."}


DB = "events.db"
con = sqlite3.connect(DB)
con.execute("""CREATE TABLE IF NOT EXISTS events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ts TEXT, participant TEXT, session TEXT, event TEXT, detail TEXT)""")
con.commit(); con.close()

class Event(BaseModel):
    participant: str
    session: str
    event: str
    detail: str = ""

@app.post("/log")
def log(e: Event):
    con = sqlite3.connect(DB)
    con.execute("INSERT INTO events (ts, participant, session, event, detail) VALUES (?,?,?,?,?)",
                (datetime.datetime.now().isoformat(timespec="seconds"),
                 e.participant, e.session, e.event, e.detail))
    con.commit(); con.close()
    return {"ok": True}

@app.get("/export")
def export():
    con = sqlite3.connect(DB)
    rows = con.execute("SELECT ts, participant, session, event, detail FROM events").fetchall()
    con.close()
    lines = ["timestamp,participant,session,event,detail"] + [",".join(f'"{v}"' for v in r) for r in rows]
    return PlainTextResponse("\n".join(lines), media_type="text/csv")


# ---------- Robot speech ----------
class SpeakRequest(BaseModel):
    text: str

@app.post("/speak")
def speak(r: SpeakRequest):
    """Say a piece of text out loud on the robot's speaker (cuts off anything already playing)."""
    speech.speak(r.text)
    return {"ok": True}

@app.post("/speak/stop")
def stop_speaking():
    speech.stop()
    return {"ok": True}

@app.get("/status")
def status():
    """Polled by the face page (and the app): is the robot talking, moving, enabled, and its face."""
    return {
        "speaking": speech.is_speaking(),
        "expression": current_expression(),
        "gesture_busy": robot.is_busy(),
        "robot_enabled": robot.is_enabled(),
    }


# ---------- Robot face ----------
Expression = Literal["idle", "thinking", "talking", "happy", "focus", "sleep"]
_face = {"name": "idle", "until": None}   # until = time to go back to idle, or None

def current_expression() -> str:
    if not robot.is_enabled():
        return "sleep"
    if _face["until"] is not None and time.time() >= _face["until"]:
        _face.update(name="idle", until=None)
    return _face["name"]

def led_expression() -> str:
    """What the LED face shows: the same as the chest screen, which also shows a
    talking mouth whenever the robot is speaking (unless it's asleep)."""
    name = current_expression()
    if name != "sleep" and speech.is_speaking():
        return "talking"
    return name

# The LED face follows every change to the chest face: /face/expression, the
# timed return to idle, and sleeping when the robot is switched off.
led_face.start(led_expression)

@app.get("/face")
def face():
    """The robot's face, shown full screen on its display."""
    return FileResponse(Path(__file__).parent / "face.html")

class ExpressionRequest(BaseModel):
    name: Expression
    seconds: Optional[float] = None   # go back to idle after this long (None = stay)

@app.post("/face/expression")
def set_expression(r: ExpressionRequest):
    if not robot.is_enabled():
        return {"ok": False, "reason": "robot disabled"}
    _face.update(name=r.name, until=time.time() + r.seconds if r.seconds else None)
    return {"ok": True}


# ---------- Robot movement ----------
class GestureRequest(BaseModel):
    name: Literal["wave", "nod", "look_around", "celebrate", "rest"]

@app.post("/robot/gesture")
def gesture(r: GestureRequest):
    """Start a gesture. result is 'started', 'queued' (celebrate waiting for the current gesture),
    'busy' (another gesture is running) or 'disabled'."""
    result = robot.gesture(r.name)
    return {"ok": result in ("started", "queued"), "result": result}

class EnabledRequest(BaseModel):
    enabled: bool

@app.post("/robot/enabled")
def set_robot_enabled(r: EnabledRequest):
    """Off = 'app only' study condition: servos rest, face sleeps, gestures are ignored."""
    robot.set_enabled(r.enabled)
    if not r.enabled:
        _face.update(name="sleep", until=None)
    elif _face["name"] == "sleep":
        _face.update(name="idle", until=None)   # wake up (don't override a face set just before)
    return {"ok": True, "robot_enabled": robot.is_enabled()}
