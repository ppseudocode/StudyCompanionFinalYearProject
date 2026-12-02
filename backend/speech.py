"""
Text-to-speech for the robot.

Uses Piper (offline neural voice) and plays the audio on the USB speaker.
Speech is streamed sentence by sentence, so the robot starts talking almost
straight away instead of waiting for the whole reply to be generated.
A new speak() call cuts off whatever is currently being said.

Settings (optional, in .env):
    PIPER_VOICE    path to the voice model   (default voices/en_GB-alba-medium.onnx)
    SPEECH_VOLUME  0.0 - 1.0                 (default 0.2)
    AUDIO_DEVICE   ALSA output device        (default plughw:CARD=Device,DEV=0)
"""
import os
import re
import subprocess
import threading

VOICE_PATH = os.getenv("PIPER_VOICE", "voices/en_GB-alba-medium.onnx")
VOLUME = float(os.getenv("SPEECH_VOLUME", "0.2"))
# Device by NAME, not number, so it still works if the card number changes
AUDIO_DEVICE = os.getenv("AUDIO_DEVICE", "plughw:CARD=Device,DEV=0")

_voice = None
_lock = threading.Lock()
_generation = 0          # goes up on every speak()/stop(); old speech checks it and stops
_player = None           # the running aplay process, if any
_speaking = threading.Event()


def _get_voice():
    """Load the Piper voice once (takes a second or two), then reuse it."""
    global _voice
    if _voice is None:
        from piper import PiperVoice   # imported here so the backend still runs without Piper (e.g. on the laptop)
        _voice = PiperVoice.load(VOICE_PATH)
    return _voice


def warm_up():
    """Load the voice in the background at startup, so the first reply isn't delayed."""
    def _load():
        try:
            _get_voice()
            print(f"Speech ready: {VOICE_PATH}")
        except Exception as e:
            print(f"Speech unavailable ({e}). The app will still work, just silently.")
    threading.Thread(target=_load, daemon=True).start()


_EMOJI = re.compile("[\U0001F000-\U0001FAFF☀-➿️‍]")


def clean_for_speech(text: str) -> str:
    """Turn a Markdown chat reply into something that sounds right read aloud."""
    text = re.sub(r"```.*?```", " ", text, flags=re.S)            # drop code blocks
    text = re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", text)          # [link](url) -> link
    text = re.sub(r"^\s*(#+|[-*•]|\d+[.)])\s+", "", text, flags=re.M)  # headings, bullets, "1."
    text = re.sub(r"[*_`>#|]", "", text)                           # leftover Markdown symbols
    text = _EMOJI.sub("", text)
    for symbol, word in {"×": " times ", "≈": " about ", "→": " to ", "÷": " divided by "}.items():
        text = text.replace(symbol, word)
    text = re.sub(r"\n+", ". ", text)                              # line breaks become pauses
    text = re.sub(r"\s+", " ", text).replace(". .", ".")
    return text.strip()


def _stop_player():
    global _player
    if _player and _player.poll() is None:
        _player.kill()
    _player = None


def stop():
    """Stop talking immediately."""
    global _generation
    with _lock:
        _generation += 1
        _stop_player()
    _speaking.clear()


def is_speaking() -> bool:
    return _speaking.is_set()


def speak(text: str):
    """Start saying `text` (in the background). Cuts off anything already being said."""
    global _generation
    text = clean_for_speech(text)
    if not text:
        return
    with _lock:
        _generation += 1
        my_turn = _generation
        _stop_player()
    threading.Thread(target=_run, args=(text, my_turn), daemon=True).start()


def _run(text: str, my_turn: int):
    global _player
    from piper import SynthesisConfig
    voice = _get_voice()
    config = SynthesisConfig(volume=VOLUME)
    _speaking.set()
    try:
        for chunk in voice.synthesize(text, syn_config=config):   # one chunk per sentence
            with _lock:
                if my_turn != _generation:                         # a newer speak()/stop() happened
                    return
                if _player is None:
                    _player = subprocess.Popen(
                        ["aplay", "-q", "-D", AUDIO_DEVICE, "-t", "raw", "-f", "S16_LE",
                         "-c", str(chunk.sample_channels), "-r", str(chunk.sample_rate)],
                        stdin=subprocess.PIPE,
                    )
                player = _player
            try:
                player.stdin.write(chunk.audio_int16_bytes)
                player.stdin.flush()
            except (BrokenPipeError, ValueError):                  # player was killed
                return
        with _lock:
            player = _player if my_turn == _generation else None
        if player:
            player.stdin.close()
            player.wait()                                          # wait for the last sentence to finish
    except Exception as e:
        print(f"Speech error: {e}")
    finally:
        with _lock:
            if my_turn == _generation:
                _speaking.clear()
