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

## 24 Nov 2026 – Pomodoro timer + app structure
**Did:**
- Pomodoro timer: 25-min focus / 5-min break cycle, start/pause/reset, session counter
- Restructured app into views based on my Figma designs: Start → Study dashboard
  → Flashcards → Session summary
- Start screen: student pastes study notes, which are sent as context with every
  chat request
- Quick-action chips ("Explain simply", "Quiz me") from Figma design

**Decisions:**
- Session-end notification: non-blocking banner instead of alert() – alert()
  freezes the page, which paused the timer
- Scope (MoSCoW): login, streaks and goals checklist moved to Won't-have –
  single-user prototype, evaluated in supervised sessions; streaks need
  multi-day data not available in study

## 25–26 Nov 2026 – Flashcards + event logging
**Did:**
- /flashcards endpoint: Claude generates 5 Q&A cards as JSON from notes + chat
- Flashcard review matching Figma: reveal → Got It / Needs Review, progress,
  deck-complete screen with counts
- Event logging: SQLite database (events.db) + /log and /export (CSV) endpoints
- Participant ID on start screen; logEvent calls for session start/end,
  messages, quick actions, timer, flashcard actions
- Tested full logging run → all events exported correctly

**Problems & fixes:**
- Claude sometimes wraps JSON in ``` marks → stripped before parsing; invalid
  JSON returns friendly error instead of crashing
- Stray unclosed send() function in App.tsx broke compilation → removed

**Decisions:**
- Logging is fire-and-forget so a failed log never breaks the app
- Data minimisation: participants identified by code only; message LENGTH
  logged, not content; events.db excluded from Git
- Metric definition (set before data collection): interaction frequency =
  user-initiated events per minute; a quick-action chip counts once
  (its matching message_sent excluded)
- Procedure: refresh browser between participants; delete events.db before
  first real session (test data)

**Evaluation prep:**
- Drafted evaluation session pack: script, counterbalancing (order + topic),
  observation sheet, questionnaires (incl. SUS), analysis plan
- Checked against ethics form: storage (password-protected device / uni
  OneDrive), data withdrawal deadline, dissemination wording added
- Ethics form inconsistency found (Section A includes 13–17s, Section B says
  no vulnerable participants) → evaluation limited to adults; informing Phillip

**Hardware:**
- Uni printing underway – 6 parts printed
- No reply on parts order → ordering core parts myself (receipts kept);
  servo arms (Could-have) deferred

**AI assistance:** Claude used for guidance, code review and debugging; Claude
Code used to insert logging calls – changes reviewed before committing

**Plan vs actual:** all web-app Must-haves done before 27 Nov feature freeze ✅;
hardware ~10 days behind plan; participant sessions still planned 28 Nov – 4 Dec



## 2 Dec 2026 (late session, ~00:30–02:50): Figma design merged into the frontend

### What was done
- Merged the Figma Make "Main session screen" design into the existing React frontend,
  keeping all the working functionality (Claude chat via /chat, flashcards via /flashcards,
  Pomodoro timer, event logging via /log).
- Restructured `frontend/src`:
  - `App.tsx` now holds the session data (messages, notes, participant ID) and switches between pages
  - `pages/`: StartPage, SessionPage, FlashcardsPage, SummaryPage
  - `components/`: the Figma pieces (ChatPanel, PomodoroTimer, SessionNav, SessionProgress, StudyActions)
  - `components/ui/`: only the 10 shadcn building blocks actually used (Figma exports ~48)
  - `api.ts`: backend URL in one place, ready for the move to the Pi
- Added Tailwind CSS v4 and the Figma design's packages.
- Removed Vite starter leftovers (App.css, index.css, assets/, public/icons.svg) and the old
  Pomodoro.tsx and Flashcards.tsx (their logic now lives in the new components).

### Changes made for the study (not just the visuals)
- **Start page:** Figma style, with participant ID, optional study notes and a researcher-only
  **robot on/off switch**. Logged as `session_start` with `robot_on` / `robot_off`, so data from
  the app-only vs app+robot conditions is labelled automatically.
- **Goals card:** replaced the Figma placeholder tasks with three real goals (ask a question, start
  the focus timer, complete a flashcard deck) that tick off automatically and log `all_goals_complete`.
- **Session badge:** shows real elapsed time instead of a placeholder.
- **Chat:** Claude's replies are rendered as Markdown (lists, bold, steps); quick actions
  (Explain simply / Quiz me / Step by step) send straight away and are logged.
- **Summary page:** real stats (minutes, questions asked, focus sessions, flashcard deck).
- Flashcards and Summary restyled to match the session screen (Figma versions not merged yet).

### Problems found and fixed
- **Timer reset when opening Flashcards:** switching pages unmounted the timer. Fixed by keeping
  the session screen mounted (hidden) while flashcards are open. This bug was also in the old version.
- **`all_goals_complete` not logged / logged twice:** the last goal is completed on the Flashcards
  page, so the goals card missed it. Moved the "celebrated" flag into App and added a guard
  against React StrictMode running effects twice in development.
- **Chat didn't scroll and the input box jumped:** the message list wasn't height-limited, and
  auto-scroll moved the whole panel. Replaced Radix ScrollArea with a plain scrolling div and
  made the input bar part of the layout instead of absolutely positioned.
- **Dependency audit:** `npm audit` found a critical issue in `cross-spawn` (command injection on
  Windows), pulled in only by ESLint (a development tool, not shipped in the app). Fixed with
  `npm audit fix` (lockfile only); tsc and eslint still pass.

### Decisions
- Scope the artefact to the evaluation: build what participants use or what gets measured in a
  25–30 min session. Streaks, accounts, spaced repetition and uploads go to future work.
- No non-functional UI (e.g. the Figma bell icon and streak badge removed), since dead buttons
  confuse participants and can lower SUS scores.

### Checks
- `tsc -b` and `eslint .` pass with no errors.
- Full flow tested: start → chat → timer → flashcards → back (timer still running) → summary,
  with every log event arriving at the backend.

### Commit
- `04ca8c6` "Merge Figma design into frontend; fix chat panel scrolling; fix cross-spawn
  vulnerability" on `event-logging` (one commit, because the changes couldn't be split cleanly).

### Note for the report
- Figma Make (AI) generated the original UI code, and Claude helped with the merge and fixes.
  Both need declaring under the university's AI policy.

### Next
- Collect the Pi Hut parts; sort the SD card and jumper wires; boot the Pi on the phone hotspot.
- Rename "StudySpace" in the top bar to "Study Companion".
- Optional: bring in the Figma Flashcards and Summary designs.
- Robot side: servo presets, speech output, face page, robot reactions to app events.