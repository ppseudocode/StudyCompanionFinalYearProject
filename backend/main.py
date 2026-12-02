from fastapi import FastAPI
from pydantic import BaseModel
from dotenv import load_dotenv
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import PlainTextResponse

import anthropic
import json
import sqlite3, datetime


load_dotenv()                 # reads your key from .env
import speech   # the robot's voice (speech.py)
client = anthropic.Anthropic() # connects to Claude using that key
app = FastAPI()
speech.warm_up()  # load the voice in the background so the first reply isn't slow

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
    """Lets the app (and later the face page) know whether the robot is talking."""
    return {"speaking": speech.is_speaking()}
