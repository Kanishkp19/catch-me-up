"""Records narration.json with a free voice that runs on this computer.

Run: python voice.py [scene ...]. Needs kokoro-onnx and soundfile, and the voice
model that `npx hyperframes tts` downloads the first time it is used.
"""

import json
import sys
from pathlib import Path

import soundfile as sf
from kokoro_onnx import Kokoro

HERE = Path(__file__).parent
MODELS = Path.home() / ".cache/hyperframes/tts"
VOICE = "am_michael"


def main() -> None:
    """Records the scenes named on the command line, or all of them."""
    model, voices = next(MODELS.rglob("*.onnx")), next(MODELS.rglob("*.bin"))
    speaker = Kokoro(str(model), str(voices))
    for name, text in json.loads((HERE / "narration.json").read_text()):
        if sys.argv[1:] and name not in sys.argv[1:]:
            continue
        sound, rate = speaker.create(text, voice=VOICE, speed=1.0, lang="en-us")
        sf.write(HERE / "assets" / f"{name}.wav", sound, rate)


if __name__ == "__main__":
    main()
