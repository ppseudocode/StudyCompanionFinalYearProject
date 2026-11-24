from fastapi import FastAPI
from pydantic import BaseModel
from dotenv import load_dotenv
from fastapi.middleware.cors import CORSMiddleware

import anthropic

load_dotenv()                 # reads your key from .env
client = anthropic.Anthropic() # connects to Claude using that key
app = FastAPI()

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
        system="You are a friendly, laid-back study buddy. Talk like a supportive friend, not a teacher: casual language, the odd emoji, lots of encouragement, never make the student feel silly for asking. Explain things step by step in plain language, using everyday examples. Keep answers under 200 words unless asked for more.", #system="You are a patient study companion. Explain step by step in plain language. Keep answers under 200 words unless the student asks for more detail.",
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