"""
Servo calibration: move one channel to an angle you type, to find safe limits.

Run on the Pi from the backend folder, with the backend STOPPED
(two programs driving the same servo board will fight):

    cd backend
    python tools/servo_calibrate.py

Commands:
    <channel> <angle>   e.g. "2 100"  moves channel 2 to 100 degrees (smoothly)
    <name> <angle>      e.g. "head_tilt 80"
    r                   all servos to rest
    l                   show the current CONFIG limits
    q                   quit (servos are moved to rest first)

Move a little at a time and watch for the servo straining or hitting the frame.
When you've found the safe range for a servo, update LIMITS (and REST) in robot.py.
"""
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))   # so "import robot" finds backend/robot.py
import robot

STEP_DEG = 2
STEP_DELAY = 0.02


def main():
    try:
        from adafruit_servokit import ServoKit
        kit = ServoKit(channels=16, address=robot.I2C_ADDRESS)
    except Exception as e:
        print(f"Can't reach the servo board ({e}).")
        print("Check the wiring, that I2C is enabled (sudo raspi-config), and `i2cdetect -y 1` shows 40.")
        return

    names = {ch: name for name, ch in robot.CHANNELS.items()}
    current = {}   # angles this script has set (unknown until first move)

    def move(ch: int, angle: float):
        start = current.get(ch)
        if start is None:                     # unknown position: go straight there
            kit.servo[ch].angle = angle
        else:
            a = start
            while a != angle:
                a = min(angle, a + STEP_DEG) if angle > a else max(angle, a - STEP_DEG)
                kit.servo[ch].angle = a
                time.sleep(STEP_DELAY)
        current[ch] = angle

    def show_limits():
        for name, ch in robot.CHANNELS.items():
            lo, hi = robot.LIMITS[name]
            print(f"  ch {ch}  {name:<10} limits {lo}-{hi}   rest {robot.REST[name]}")

    def all_rest():
        for name, ch in robot.CHANNELS.items():
            move(ch, robot.REST[name])

    print(__doc__.split("Commands:")[1].split("Move a little")[0])
    show_limits()

    try:
        while True:
            cmd = input("> ").strip().lower()
            if not cmd:
                continue
            if cmd == "q":
                break
            if cmd == "r":
                all_rest(); print("All at rest."); continue
            if cmd == "l":
                show_limits(); continue

            parts = cmd.split()
            if len(parts) != 2:
                print("Type: <channel or name> <angle>, e.g. 2 100"); continue
            who, angle_text = parts
            if who.isdigit():
                ch = int(who)
            elif who in robot.CHANNELS:
                ch = robot.CHANNELS[who]
            else:
                print(f"Unknown servo '{who}'. Names: {', '.join(robot.CHANNELS)}"); continue
            if not 0 <= ch <= 15:
                print("Channel must be 0-15."); continue
            try:
                angle = float(angle_text)
            except ValueError:
                print("Angle must be a number."); continue
            if not 0 <= angle <= 180:
                print("Angle must be 0-180."); continue

            name = names.get(ch)
            if name:
                lo, hi = robot.LIMITS[name]
                if not lo <= angle <= hi:
                    ok = input(f"  {angle} is outside {name}'s current limits {lo}-{hi}. Move anyway? [y/N] ")
                    if ok.strip().lower() != "y":
                        continue
            move(ch, angle)
            print(f"  ch {ch}{f' ({name})' if name else ''} -> {angle:g}")
    except (KeyboardInterrupt, EOFError):
        print()
    finally:
        print("Moving to rest...")
        all_rest()


if __name__ == "__main__":
    main()
