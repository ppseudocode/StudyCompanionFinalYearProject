from fastapi import FastAPI
from pydantic import BaseModel
from dotenv import load_dotenv
import anthropic

load_dotenv()                 # reads your key from .env
client = anthropic.Anthropic() # connects to Claude using that key
app = FastAPI()

class Question(BaseModel):    # the shape of data the app expects
    text: str

@app.post("/ask")             # address the frontend will send questions to
def ask(q: Question):
    reply = client.messages.create(
        model="claude-haiku-5-5",
        max_tokens=500,
        system="You are a patient study companion. Explain step by step.",
        messages=[{"role": "user", "content": q.text}],
    )
    return {"answer": reply.content[0].text}