# Development Log – Study Companion

## 23 Nov 2026 – Backend setup
**Did:**
- Cloned GitHub repo to local folder (moved out of OneDrive to avoid sync issues)
- Set up Python venv + FastAPI backend
- Created /ask endpoint calling Claude API (claude-haiku-5-5)
- Tested via FastAPI /docs page → 200 response with explanation

**Problems & fixes:**
- `python` not recognised → Python launcher `py` worked
- main.py and .env accidentally created inside venv folder → API key not found
  (authentication error) → moved files to backend/
- .gitignore was empty → added .env, venv/, node_modules/ before first commit

**Decisions:**
- Switched LLM provider from OpenAI (proposal) to Anthropic Claude because: [your reason]
- Using Haiku model during development for speed and low cost

**Evidence:** screenshot of /docs 200 response, commit 37e8c95

## 24 Nov 2026 – Frontend + chat memory
**Did:**
- Created React + TypeScript frontend with Vite
- Connected frontend to backend (CORS configured for localhost:5173)
- Answers rendered as formatted Markdown (react-markdown)
- Added chat memory: full conversation sent to new /chat endpoint each turn

**Problems & fixes:**
- Crash: 'ThinkingBlock' has no attribute 'text' → response contains multiple
  block types; now filter for text blocks only
- Browser showed CORS error → was a side-effect of the backend crash
- Page stuck on "Thinking..." after error → added try/catch/finally error handling
- Answers cut off mid-sentence → raised max_tokens 500→1500, prompt asks for
  <200 words, warning logged if stop_reason == "max_tokens"
- npm commands run in wrong folder → cleaned up, now use separate named terminals

**Decisions:**
- API is stateless → history resent each request; capped at last 20 messages
  to control cost (cost grows with conversation length)
- Idea: per-subject session summaries to carry context between sessions
  cheaply → added to MoSCoW as Should-have

**Evidence:** screenshot of follow-up question ("explain step 2 again") answered
correctly; commit 6a4a0fc

**AI assistance:** Claude used for setup guidance, debugging and code review

**Plan vs actual:** web app core started 23 Nov (planned 14 Nov) – ~9 days
behind; ROS2 decision moved to "3 days after Pi arrives" (no hardware yet)