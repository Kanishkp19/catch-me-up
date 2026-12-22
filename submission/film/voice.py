"""Records script.json with free voices that run on this computer.

Run: python voice.py [line number ...]. Needs kokoro-onnx and soundfile.
"""

import json
import sys
from pathlib import Path

import soundfile as sf
from kokoro_onnx import Kokoro

HERE = Path(__file__).parent
MODELS = Path.home() / ".cache/hyperframes/tts"
# Speaker: (voice, speed, how much higher to play it back)
CAST = {
    "narrator": ("am_michael", 1.0, 1.0),
    "maya": ("af_heart", 1.05, 1.0),
    "ben": ("am_puck", 1.0, 1.0),
    "leo": ("bm_george", 1.08, 1.04),
    "lumi": ("af_bella", 0.95, 1.13),
}

# Names that the voices say better when spelled as they sound.
SOUNDS_LIKE = {"Asha": "Aahsha"}


def main() -> None:
    """Records the lines given on the command line, or all of them."""
    speaker = Kokoro(str(next(MODELS.rglob("*.onnx"))), str(next(MODELS.rglob("*.bin"))))
    (HERE / "sound").mkdir(exist_ok=True)
    wanted = [int(n) for n in sys.argv[1:]]
    for number, (_, who, text) in enumerate(json.loads((HERE / "script.json").read_text())):
        if wanted and number not in wanted:
            continue
        voice, speed, higher = CAST[who]
        for name, spelled in SOUNDS_LIKE.items():
            text = text.replace(name, spelled)
        language = "en-gb" if voice.startswith("b") else "en-us"
        sound, rate = speaker.create(text, voice=voice, speed=speed, lang=language)
        sf.write(HERE / "sound" / f"{number:02}.wav", sound, int(rate * higher))
        print(number, who, round(len(sound) / rate / higher, 2), flush=True)


if __name__ == "__main__":
    main()
