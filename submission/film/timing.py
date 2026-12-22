"""Works out when every scene and line happens, and how open each mouth is."""

import json
from pathlib import Path

import numpy as np
import soundfile as sf

HERE = Path(__file__).parent
FPS = 30
BETWEEN_LINES = 0.28
# Scene: (seconds before the first line, seconds after the last line)
ROOM = {
    "beach": (1.0, 0.7), "arrive": (0.5, 0.9), "pile": (0.4, 0.7), "dig": (0.2, 0.7), "stats": (0.6, 0.9),
    "spark": (0.6, 0.7), "ask": (0.4, 0.6), "story": (0.2, 0.6), "why": (0.2, 0.6), "honest": (0.2, 0.8),
    "coffee": (0.3, 0.9), "leo": (0.9, 0.4), "course": (0.3, 0.9), "task": (0.3, 0.3), "rovo": (0.2, 0.9),
    "how": (0.5, 0.9), "home": (0.4, 0.9), "end": (0.9, 2.6),
}


def loudness(sound: np.ndarray, rate: int) -> list[float]:
    """Returns how loud the voice is in each video frame, from 0 to 1."""
    size = rate // FPS
    level = [float(np.sqrt(np.mean(sound[i : i + size] ** 2))) for i in range(0, len(sound), size)]
    top = max(np.percentile(level, 92), 1e-4)
    return [round(min(1.0, value / top), 2) for value in level]


def main() -> None:
    """Writes src/timing.json for the picture and the sound mix."""
    clock, scenes = 0.0, []
    for number, (scene, who, text) in enumerate(json.loads((HERE / "script.json").read_text())):
        sound, rate = sf.read(HERE / "sound" / f"{number:02}.wav")
        if not scenes or scenes[-1]["id"] != scene:
            if scenes:
                clock += ROOM[scenes[-1]["id"]][1]
                scenes[-1]["end"] = round(clock, 3)
            scenes.append({"id": scene, "at": round(clock, 3), "lines": []})
            clock += ROOM[scene][0]
        else:
            clock += BETWEEN_LINES
        length = len(sound) / rate
        line = {"n": number, "who": who, "text": text.replace("A.I.", "AI"), "s": round(clock, 3), "e": round(clock + length, 3)}
        scenes[-1]["lines"].append(line | {"amp": loudness(sound, rate)})
        clock += length
    clock += ROOM[scenes[-1]["id"]][1]
    scenes[-1]["end"] = round(clock, 3)
    (HERE / "src" / "timing.json").write_text(json.dumps({"length": round(clock, 3), "scenes": scenes}))
    for scene in scenes:
        print(f'{scene["at"]:7.2f} {scene["id"]:7}', [round(line["s"] - scene["at"], 2) for line in scene["lines"]], round(scene["end"] - scene["at"], 2))


if __name__ == "__main__":
    main()
