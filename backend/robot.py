"""
Servo control for the robot (PCA9685 board at I2C 0x40, via adafruit-circuitpython-servokit).

- All settings are in CONFIG below. Use tools/servo_calibrate.py to find safe limits.
- Every move is clamped to the channel's safety limits and done in small steps, so
  the servos glide instead of snapping.
- Gestures run in a background thread, one at a time. If one is already running,
  a new request is ignored (the API never waits for a gesture). The exception is
  "celebrate": it waits in the background (up to 5 s) for the current gesture to finish.
- If the servo board isn't available (e.g. on the laptop), it prints a warning and
  everything still "runs" with the same timings, just without moving anything.
"""
import threading
import time

# ======================= CONFIG =======================
I2C_ADDRESS = 0x40

# Left/right are the robot's own (as if you are the robot). Calibrated on the robot.
CHANNELS = {"right_arm": 0, "left_arm": 1, "head_turn": 2, "head_tilt": 3}

REST = {
    "right_arm": 40,    # arm hanging down
    "left_arm": 150,    # arm hanging down
    "head_turn": 120,   # looking straight ahead
    "head_tilt": 75,    # head level
}

# Safety limits (min, max) in degrees. Every move is clamped to these.
LIMITS = {
    "right_arm": (40, 150),
    "left_arm":  (40, 150),
    "head_turn": (60, 180),
    "head_tilt": (40, 90),
}

# Which way is which, as +1/-1 multipliers:
#   right arm UP    = higher angle                    -> +1
#   left arm UP     = lower angle                     -> -1
#   head_turn       higher angle = robot's LEFT, so "turn right" is -1
#   head_tilt       higher angle = looks DOWN         -> +1
RIGHT_ARM_UP = +1
LEFT_ARM_UP = -1
HEAD_RIGHT = -1      # robot's own right
HEAD_DOWN = +1

ARM_RAISE_DEG = 90   # how far an arm goes up from rest (right 40 -> 130, left 150 -> 60)
WAVE_DOWN_DEG = 20   # wave swings from the raised position down this far...
WAVE_UP_DEG = 10     # ...and up this far past it (right arm: 110 <-> 140)
TURN_DEG = 50        # how far the head turns left/right (120 -> 170 / 70)
NOD_DOWN_DEG = 13    # nod: head tilts down this far (75 -> 88)...
NOD_UP_DEG = 30      # ...then up this far (75 -> 45)
CELEBRATE_LOOK_UP_DEG = 20   # celebrate: head looks up while the arms are up (75 -> 55)
CELEBRATE_SHAKE_DEG = 30     # celebrate: quick happy head shake (120 -> 150 / 90)

STEP_DEG = 3         # smooth moves: this many degrees...
STEP_DELAY = 0.015   # ...every this many seconds (3 deg / 15 ms = 200 deg/s)
HEAD_STEP_DEG = 2    # head-only moves are a bit slower (2 deg / 15 ms = ~133 deg/s) so they're easy to follow
# ======================================================

_kit = None                      # the ServoKit, or None if no hardware
_current = {}                    # last angle sent to each servo
_lock = threading.Lock()         # held while a gesture runs
_cancel = threading.Event()      # set to abort the running gesture early
_enabled = True


def start():
    """Connect to the servo board (if there is one) and move everything to rest."""
    global _kit
    try:
        from adafruit_servokit import ServoKit
        _kit = ServoKit(channels=16, address=I2C_ADDRESS)
        print(f"Servos ready (PCA9685 at {hex(I2C_ADDRESS)})")
    except Exception as e:
        _kit = None
        print(f"WARNING: servo board not available ({e}). Robot movements are disabled.")
    threading.Thread(target=_with_lock, args=(_rest_from_unknown,), daemon=True).start()


def clamp(name: str, angle: float) -> float:
    lo, hi = LIMITS[name]
    return max(lo, min(hi, angle))


def _write(name: str, angle: float):
    _current[name] = angle
    if _kit is not None:
        try:
            _kit.servo[CHANNELS[name]].angle = angle
        except Exception as e:
            print(f"Servo error on {name}: {e}")


def _rest_from_unknown():
    """At startup we don't know where the servos are, so set rest directly."""
    for name, angle in REST.items():
        _write(name, clamp(name, angle))


def move(targets: dict, step_deg: float = STEP_DEG):
    """Move one or more servos together, step_deg at a time. Angles are clamped to LIMITS."""
    targets = {n: clamp(n, a) for n, a in targets.items()}
    for n in targets:
        _current.setdefault(n, targets[n])     # unknown start: no smoothing for that servo
    while True:
        if _cancel.is_set():
            return
        done = True
        for n, goal in targets.items():
            now = _current[n]
            if now != goal:
                done = False
                step = min(step_deg, abs(goal - now))
                _write(n, now + step if goal > now else now - step)
        if done:
            return
        time.sleep(STEP_DELAY)


def pause(seconds: float):
    """Wait, but stop early if the gesture is cancelled."""
    _cancel.wait(seconds)


# ---------- Gestures (each runs while holding the lock) ----------
def rest():
    move(dict(REST))


def wave():
    up = REST["right_arm"] + RIGHT_ARM_UP * ARM_RAISE_DEG
    move({"right_arm": up})
    for _ in range(3):
        move({"right_arm": up - RIGHT_ARM_UP * WAVE_DOWN_DEG})   # swing a little way down...
        move({"right_arm": up + RIGHT_ARM_UP * WAVE_UP_DEG})     # ...and a little past up
    move({"right_arm": REST["right_arm"]})


def nod():
    down = REST["head_tilt"] + HEAD_DOWN * NOD_DOWN_DEG   # 88
    up = REST["head_tilt"] - HEAD_DOWN * NOD_UP_DEG       # 45
    for _ in range(2):
        move({"head_tilt": down}, HEAD_STEP_DEG)
        pause(0.15)
        move({"head_tilt": up}, HEAD_STEP_DEG)
        pause(0.15)
    move({"head_tilt": REST["head_tilt"]}, HEAD_STEP_DEG)   # back to level


def look_around():
    left = REST["head_turn"] - HEAD_RIGHT * TURN_DEG     # 170 (robot's left)
    right = REST["head_turn"] + HEAD_RIGHT * TURN_DEG    # 70 (robot's right)
    move({"head_turn": left}, HEAD_STEP_DEG)
    pause(0.5)
    move({"head_turn": right}, HEAD_STEP_DEG)
    pause(0.5)
    move({"head_turn": REST["head_turn"]}, HEAD_STEP_DEG)


def celebrate():
    # 1. Both arms up while the head looks up
    move({
        "left_arm": REST["left_arm"] + LEFT_ARM_UP * ARM_RAISE_DEG,
        "right_arm": REST["right_arm"] + RIGHT_ARM_UP * ARM_RAISE_DEG,
        "head_tilt": REST["head_tilt"] - HEAD_DOWN * CELEBRATE_LOOK_UP_DEG,
    })
    # 2. Happy head shake, left-right twice, with the arms still up
    for _ in range(2):
        move({"head_turn": REST["head_turn"] - HEAD_RIGHT * CELEBRATE_SHAKE_DEG}, HEAD_STEP_DEG)
        move({"head_turn": REST["head_turn"] + HEAD_RIGHT * CELEBRATE_SHAKE_DEG}, HEAD_STEP_DEG)
    move({"head_turn": REST["head_turn"]}, HEAD_STEP_DEG)
    pause(0.3)
    # 3. Arms down and head level again
    move({"left_arm": REST["left_arm"], "right_arm": REST["right_arm"], "head_tilt": REST["head_tilt"]})


GESTURES = {"rest": rest, "wave": wave, "nod": nod, "look_around": look_around, "celebrate": celebrate}


def _with_lock(fn, blocking=True):
    if not _lock.acquire(blocking=blocking):
        return
    try:
        fn()
    except Exception as e:
        print(f"Gesture error: {e}")
    finally:
        _lock.release()


def gesture(name: str) -> str:
    """Start a gesture in the background. Returns 'started', 'busy', 'disabled' or 'unknown'."""
    fn = GESTURES.get(name)
    if fn is None:
        return "unknown"
    if not _enabled:
        return "disabled"
    if _lock.acquire(blocking=False):
        queued = False
    elif name == "celebrate":
        queued = True        # don't skip celebrate: wait for the current gesture in the background
    else:
        return "busy"        # nod/wave/look_around are dropped so rapid repeats don't pile up

    def run():
        if queued:
            print("celebrate:queued")
            deadline = time.monotonic() + 5.0
            while not _lock.acquire(blocking=False):   # check every 0.1s, for at most 5s
                if time.monotonic() >= deadline or not _enabled:
                    print("celebrate: gave up waiting (still busy or robot disabled)")
                    return
                time.sleep(0.1)
        try:
            fn()
        except Exception as e:
            print(f"Gesture error ({name}): {e}")
        finally:
            _lock.release()
    threading.Thread(target=run, daemon=True).start()
    return "queued" if queued else "started"


def is_busy() -> bool:
    return _lock.locked()


def is_enabled() -> bool:
    return _enabled


def set_enabled(enabled: bool):
    """Disabling stops the current gesture, goes to rest and ignores gestures until re-enabled."""
    global _enabled
    _enabled = enabled
    if not enabled:
        _cancel.set()                # make a running gesture stop early

        def go_to_rest():
            with _lock:              # wait for the cancelled gesture to let go
                _cancel.clear()
                try:
                    rest()
                except Exception as e:
                    print(f"Gesture error (rest): {e}")
        threading.Thread(target=go_to_rest, daemon=True).start()
