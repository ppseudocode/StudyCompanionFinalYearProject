# Embodied AI Study Companion – Artefact User Guide

CIS017-3 Undergraduate Project · Karl Maxwell Ogunmiloyo (2166684) · University of Bedfordshire · December 2026

A desktop study companion that pairs a web study app with a small 3D-printed robot. The app provides an AI tutor (Claude API), a Pomodoro focus timer, flashcards and a session summary. The robot runs on a Raspberry Pi 5 and reacts to study events with speech, an animated face on its chest screen and servo gestures (wave, nod, look around, celebrate).

---

## 1. What is in this zip

```
frontend/   React + TypeScript + Vite web app (runs on the laptop)
backend/    FastAPI server, robot control and logging (runs on the Pi)
  main.py          API endpoints
  robot.py         Servo gestures (PCA9685)
  static/face.html Animated face shown on the chest screen
  tools/           Calibration and LED test scripts
  requirements.txt Python dependencies
README.md   This guide
```

**Not included, on purpose:**
- `.env`, which holds the Anthropic API key. You need to make your own (see 3.2).
- `events.db` and any CSV exports, which hold participant study logs and are kept private under the ethics approval.
- `node_modules/` and `venv/`, which are rebuilt by the install steps.

---

## 2. Hardware

| Part | Purpose |
|---|---|
| Raspberry Pi 5 (4 GB) with active cooler | Runs the backend, speech and robot control |
| Freenove 4.3" DSI touchscreen | Chest screen showing the animated face |
| Adafruit PCA9685 16-channel servo driver | Drives the servos over I2C (address 0x40) |
| 4 × MG90D metal-gear servos | Right arm, left arm, head turn, head tilt |
| Mean Well 5 V supply | Separate power for the servos |
| USB speaker | Speech output |
| 4 × MAX7219 8×8 LED matrices (optional) | LED face in the head (see Known issues) |
| 3D-printed body | Adapted from an open-source Thingiverse model (credited in the report) |

**Wiring (Pi → PCA9685):** VCC → pin 1 (3.3 V), SDA → pin 3, SCL → pin 5, GND → pin 9. Servo power goes to the PCA9685 green terminal from the 5 V supply, never from the Pi.

| Channel | Joint | Safe range (°) | Rest (°) |
|---|---|---|---|
| 0 | Right arm | 40–150 | 40 |
| 1 | Left arm | 40–150 | 150 |
| 2 | Head turn | 60–180 | 120 |
| 3 | Head tilt | 40–90 | 75 |

---

## 3. Installation

### 3.1 Laptop (frontend)
Requires Node.js 18 or newer.
```bash
cd frontend
npm install
```

### 3.2 Raspberry Pi (backend)
Requires Raspberry Pi OS (64-bit) with I2C enabled (`sudo raspi-config` → Interface Options → I2C).
```bash
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
```
Create `backend/.env` containing your own key:
```
ANTHROPIC_API_KEY=your-key-here
```
Piper TTS and the voice `en_GB-alba-medium` must be installed on the Pi for speech.

---

## 4. Starting the system

1. Connect the laptop and the Pi to the **same network** (a phone hotspot was used during the study).
2. Power the **Pi first**, then switch on the **servo supply**.
3. Start the backend (SSH from the laptop):
   ```bash
   ssh max@studybot.local
   cd ~/StudyCompanionFinalYearProject/backend
   source venv/bin/activate
   uvicorn main:app --host 0.0.0.0 --port 8000
   ```
4. Start the face on the chest screen (second SSH window):
   ```bash
   WAYLAND_DISPLAY=wayland-0 firefox --kiosk http://localhost:8000/face &
   ```
5. Start the web app on the laptop:
   ```bash
   cd frontend
   npm run dev
   ```
   Open **http://localhost:5173**.
6. Check that the robot is reachable: **http://studybot.local:8000/status**

To shut down, stop uvicorn with Ctrl+C, then run `sudo shutdown now` on the Pi, then switch off the servo supply.

---

## 5. Using the app

1. **Start page.** Enter a participant code (for example P1). Optionally paste study notes so the tutor can use them. The researcher switch turns the robot **on or off** (this is how the robot and app-only conditions were run).
2. **Study session.**
   - Chat with the AI tutor. The quick actions are *Explain simply*, *Quiz me* and *Step by step*.
   - Set the Pomodoro timer to any length, then start a focus session. The robot nods and shows a focus face, then speaks a break message when the timer ends.
   - Three goals tick off automatically: ask a question, start a focus session, complete a flashcard deck.
3. **Flashcards.** Generate five cards from the session and mark each as *Got it* or *Needs review*. The robot celebrates when a deck is finished.
4. **Summary.** Shows minutes studied, questions asked, focus sessions and flashcards completed.
5. **Export logs.** `http://studybot.local:8000/export` downloads the event log as CSV. Only event types and message lengths are logged, never message content.

### Main endpoints

| Endpoint | Purpose |
|---|---|
| `POST /chat` | AI tutor reply |
| `POST /flashcards` | Generate flashcards |
| `POST /log` | Record a study event |
| `GET /export` | Download the logs as CSV |
| `POST /speak`, `/speak/stop` | Text-to-speech |
| `POST /face/expression` | Set the face (idle, thinking, talking, happy, focus, sleep) |
| `POST /robot/gesture` | wave, nod, look_around, celebrate, rest |
| `POST /robot/enabled` | Robot on or off |
| `GET /status` | Health check |

Test a gesture:
```bash
curl -X POST http://studybot.local:8000/robot/gesture -H "Content-Type: application/json" -d '{"name":"wave"}'
```

---

## 6. Troubleshooting

| Problem | Check |
|---|---|
| App cannot reach the robot | Both devices on the same network? Does `/status` load? Is uvicorn running? |
| `studybot.local` not found | Use the Pi's IP address instead (`hostname -I` on the Pi) |
| Servos do not move | Is the servo supply on? Run `i2cdetect -y 1` and check that **40** appears |
| Gesture returns `busy` | Another gesture is still running. Wait a second and try again |
| No sound | Run `aplay -l` and check the USB speaker is listed. Set volume with `amixer -c Device set 'PCM' 50%` |
| Face not showing | Restart the Firefox kiosk command in step 4.4 |
| Tutor gives no reply | Check that `.env` contains a valid API key and the Pi has internet access |

---

## 7. Known issues

- **LED face:** the MAX7219 modules expect 5 V logic, but the Pi outputs 3.3 V, so the image comes out scrambled. A level shifter is the planned fix. The LED face was unplugged during the study, and the chest screen face was used instead.
- **Celebrate gesture:** this was sometimes skipped (`celebrate:busy`) when it was triggered while another gesture was still running.
- **Speech delay:** the break message can start several seconds after the timer ends while speech is generated on the Pi.

---

## 8. Credits

- AI tutor: Anthropic Claude API (Claude Haiku model)
- Speech: Piper TTS (`en_GB-alba-medium`)
- Robot body: adapted from an open-source Thingiverse model (see the report's References)
- UI: React, Tailwind CSS, shadcn/ui, initial layout from Figma Make

<img width="3024" height="4032" alt="IMG_1687" src="https://github.com/user-attachments/assets/fa46361a-03ad-4d1f-a346-c94d116023b3" />
