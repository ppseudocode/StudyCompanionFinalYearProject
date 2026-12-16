"""
The robot's LED matrix face: four MAX7219 8x8 modules in a 2x2 square = one 16x16 face.

- Shows the same expression as the chest screen (idle, thinking, talking, happy, focus,
  sleep): two eyes and a mouth, drawn as 16x16 pixel pictures in FACES below.
- A background thread checks the current expression 10 times a second and only
  redraws when it changes (or when an animation frame is due: idle blinks, talking
  moves its mouth).
- It can never crash the backend: if the LEDs are switched off (LED_ENABLED=false),
  not connected, or error at any point, it prints a warning and the face just stops.

Turn it off without touching code by putting this line in backend/.env:
    LED_ENABLED=false

Preview the faces on the Pi (cycles through every expression), from the backend folder:
    python led_face.py

Check each module's orientation (numbers 1-4 and a border; see MODULE_ORIENTATION):
    python led_face.py test
"""
import atexit
import os
import threading
import time

# ======================= CONFIG =======================
BRIGHTNESS = 16        # 0-255; kept low because the modules run off the Pi's 5V pin
SLEEP_BRIGHTNESS = 4   # dimmer while asleep, like the chest screen
SPI_SPEED_HZ = 500_000 # slow SPI clock; faster was unreliable over the jumper wires

# Where each module in the chain physically sits, in chain order
# (first = the module wired to the Pi). Checked on the robot: the first and last
# modules are bottom-right and bottom-left (the reverse of the note in tools/led_test.py).
MODULE_ORDER = ["bottom-right", "top-left", "top-right", "bottom-left"]

# How to correct each module if its quarter of the face looks wrong.
# One of: "none", "flip-horizontal" (mirror left-right), "flip-vertical"
# (mirror top-bottom), "rotate-180". Use `python led_face.py test` to check:
# each module should show its number the right way round.
MODULE_ORIENTATION = {
    "top-left":     "none",
    "top-right":    "none",
    "bottom-left":  "none",
    "bottom-right": "none",
}

CHECK_EVERY = 0.1      # seconds between checks of the current expression
# ======================================================

# Each expression is a list of (picture, seconds) frames; one frame = a still face.
# '#' = LED on, '.' = off. Each picture is 16 rows of 16 characters.
_EMPTY = "................"

def _face(rows):
    """Build a 16-row picture from {row number: row text}; unlisted rows are blank."""
    return [rows.get(y, _EMPTY) for y in range(16)]

_IDLE = _face({
    3:  "...##......##...",
    4:  "...##......##...",
    5:  "...##......##...",
    6:  "...##......##...",
    10: ".....#....#.....",
    11: "......####......",
})
_IDLE_BLINK = _face({
    5:  "...##......##...",
    10: ".....#....#.....",
    11: "......####......",
})
_THINKING = _face({                 # eyes look up and to the side, small mouth, thought dots
    0:  "...........#.#.#",
    2:  "....##.....##...",
    3:  "....##.....##...",
    4:  "....##.....##...",
    11: ".........###....",
})
_TALK_OPEN = _face({
    3:  "...##......##...",
    4:  "...##......##...",
    5:  "...##......##...",
    6:  "...##......##...",
    9:  "......####......",
    10: ".....######.....",
    11: ".....######.....",
    12: "......####......",
})
_TALK_SHUT = _face({
    3:  "...##......##...",
    4:  "...##......##...",
    5:  "...##......##...",
    6:  "...##......##...",
    10: "......####......",
    11: "......####......",
})
_HAPPY = _face({                    # ^ ^ eyes, rosy cheeks, big smile
    4:  "....##....##....",
    5:  "...#..#..#..#...",
    7:  ".##..........##.",
    9:  "....########....",
    10: ".....######.....",
    11: "......####......",
})
_FOCUS = _face({                    # narrowed eyes, straight mouth
    4:  "..###......###..",
    5:  "..###......###..",
    11: "......####......",
})
_SLEEP = _face({                    # Zzz, closed eyes, tiny mouth
    0:  "...........####.",
    1:  ".............#..",
    2:  "............#...",
    3:  "...........####.",
    5:  "..#..#....#..#..",
    6:  "...##......##...",
    11: ".......##.......",
})

FACES = {
    "idle":     [(_IDLE, 4.85), (_IDLE_BLINK, 0.15)],
    "thinking": [(_THINKING, 1)],
    "talking":  [(_TALK_OPEN, 0.3), (_TALK_SHUT, 0.3)],
    "happy":    [(_HAPPY, 1)],
    "focus":    [(_FOCUS, 1)],
    "sleep":    [(_SLEEP, 1)],
}

_QUADRANT = {"top-left": (0, 0), "top-right": (8, 0), "bottom-left": (0, 8), "bottom-right": (8, 8)}

_device = None     # the luma max7219 device, or None if off / not available
_images = {}       # expression -> list of (chain image, seconds), ready to send


def is_enabled_in_settings() -> bool:
    return os.getenv("LED_ENABLED", "true").strip().lower() not in ("0", "false", "no", "off")


def _to_chain_image(picture):
    """Turn a 16x16 picture into the 32x8 strip luma expects, putting each 8x8
    quarter on the module that physically sits there (so the face isn't scrambled)."""
    from PIL import Image
    face = Image.new("1", (16, 16))
    for y, row in enumerate(picture):
        for x, ch in enumerate(row):
            if ch == "#":
                face.putpixel((x, y), 1)

    fixes = {"flip-horizontal": Image.Transpose.FLIP_LEFT_RIGHT,
             "flip-vertical": Image.Transpose.FLIP_TOP_BOTTOM,
             "rotate-180": Image.Transpose.ROTATE_180}
    strip = Image.new("1", (8 * len(MODULE_ORDER), 8))
    for i, where in enumerate(MODULE_ORDER):
        x, y = _QUADRANT[where]
        tile = face.crop((x, y, x + 8, y + 8))
        orientation = MODULE_ORIENTATION.get(where, "none")
        if orientation != "none":
            if orientation not in fixes:
                raise ValueError(f"MODULE_ORIENTATION for {where} is {orientation!r}; "
                                 f"use one of: none, {', '.join(fixes)}")
            tile = tile.transpose(fixes[orientation])
        strip.paste(tile, (8 * i, 0))   # module i = columns 8i..8i+7 of the strip
    return strip


def _connect() -> bool:
    """Set up the LED matrix. Returns False (after a warning) if it can't."""
    global _device, _images
    if not is_enabled_in_settings():
        print("LED face is off (LED_ENABLED=false).")
        return False
    try:
        from luma.core.interface.serial import spi, noop
        from luma.led_matrix.device import max7219
        _images = {name: [(_to_chain_image(pic), secs) for pic, secs in frames]
                   for name, frames in FACES.items()}
        # gpio=noop(): MAX7219 needs no extra GPIO pins, and RPi.GPIO doesn't work on the Pi 5
        serial = spi(port=0, device=0, gpio=noop(), bus_speed_hz=SPI_SPEED_HZ)
        _device = max7219(serial, cascaded=len(MODULE_ORDER), contrast=BRIGHTNESS)
        atexit.register(_clear)
        print("LED face ready")
        return True
    except Exception as e:
        _device = None
        print(f"WARNING: LED matrix not available ({e}). The LED face is disabled.")
        return False


def _show(name, frame):
    """Send one frame to the LEDs. On any error, warn and switch the LED face off."""
    global _device
    if _device is None:
        return
    try:
        _device.contrast(SLEEP_BRIGHTNESS if name == "sleep" else BRIGHTNESS)
        _device.display(_images[name][frame][0])
    except Exception as e:
        print(f"WARNING: LED matrix error ({e}). The LED face is disabled.")
        _device = None


def _clear():
    """Turn every LED off and stop the face (used when the program exits)."""
    global _device
    device, _device = _device, None   # stops the background thread too
    try:
        if device is not None:
            device.clear()
    except Exception:
        pass


def _run(get_expression):
    name, frame, next_frame_at = None, 0, 0.0
    while _device is not None:
        try:
            wanted = get_expression()
        except Exception:
            wanted = "idle"
        if wanted not in _images:
            wanted = "idle"

        now = time.monotonic()
        if wanted != name:                                   # expression changed
            name, frame = wanted, 0
            _show(name, frame)
            next_frame_at = now + _images[name][frame][1]
        elif len(_images[name]) > 1 and now >= next_frame_at:  # next animation frame
            frame = (frame + 1) % len(_images[name])
            _show(name, frame)
            next_frame_at = now + _images[name][frame][1]
        time.sleep(CHECK_EVERY)


def start(get_expression):
    """Connect to the LED matrix (if allowed and present) and keep it showing
    get_expression(). Never raises."""
    try:
        if _connect():
            threading.Thread(target=_run, args=(get_expression,), daemon=True).start()
    except Exception as e:
        print(f"WARNING: LED face could not start ({e}).")


def _test_pattern():
    """A border round the whole 16x16 square, plus the number 1 in the top-left module,
    2 top-right, 3 bottom-left and 4 bottom-right. Each module should show its number
    the right way round, with the border on its two outer edges."""
    digits = {
        1: [".#.", "##.", ".#.", ".#.", "###"],
        2: ["##.", "..#", ".#.", "#..", "###"],
        3: ["##.", "..#", ".#.", "..#", "##."],
        4: ["#.#", "#.#", "###", "..#", "..#"],
    }
    grid = [["#" if x in (0, 15) or y in (0, 15) else "." for x in range(16)] for y in range(16)]
    for number, (qx, qy) in zip(digits, [(0, 0), (8, 0), (0, 8), (8, 8)]):
        for dy, row in enumerate(digits[number]):
            for dx, ch in enumerate(row):
                grid[qy + 2 + dy][qx + 3 + dx] = ch
    return ["".join(row) for row in grid]


if __name__ == "__main__":
    import sys
    if sys.argv[1:] == ["test"]:
        # Orientation test: show the numbered pattern until Ctrl+C.
        FACES["test"] = [(_test_pattern(), 1)]
        start(lambda: "test")
        if _device is None:
            sys.exit("No LED matrix to test (see the message above).")
        print("Showing test pattern: 1 top-left, 2 top-right, 3 bottom-left, 4 bottom-right.")
        print("Press Ctrl+C to stop.")
        try:
            while True:
                time.sleep(1)
        except KeyboardInterrupt:
            pass
        finally:
            _clear()
        sys.exit()

    # Preview: show every expression for 3 seconds each, then clear.
    order = list(FACES)
    began = time.monotonic()
    start(lambda: order[int((time.monotonic() - began) // 3) % len(order)])
    try:
        for name in order:
            print("Showing", name)
            time.sleep(3)
    except KeyboardInterrupt:
        pass
    finally:
        _clear()
