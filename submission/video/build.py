"""Builds index.html and the narration track for the demo video.

Needs the recorded lines in assets/<scene>.wav. Run: python build.py
"""

import json
import re
from pathlib import Path

import numpy as np
import soundfile as sf

from scenes import CARDS, SCREENS

HERE = Path(__file__).parent
ASSETS = HERE / "assets"
GAP_SECONDS = 0.45
LEAD_SECONDS = 0.4
END_SECONDS = 1.6
FRAME_SECONDS = 0.02
QUIET = 0.012
RATE = 24000
SHORTEST_PAUSE = 0.14


def sentences(text: str) -> list[str]:
    """Splits narration into the sentences shown as captions."""
    plain = text.replace("A.I.", "AI")
    return re.findall(r"[^.?!]+[.?!]+", plain)


def pauses(sound: np.ndarray, rate: int) -> list[float]:
    """Finds the times at which speech starts again after a pause."""
    size = int(rate * FRAME_SECONDS)
    loud = [np.sqrt(np.mean(sound[i : i + size] ** 2)) > QUIET for i in range(0, len(sound), size)]
    found, quiet = [], 0
    for index, is_loud in enumerate(loud):
        if is_loud and quiet * FRAME_SECONDS >= SHORTEST_PAUSE and index > quiet:
            found.append(index * FRAME_SECONDS)
        quiet = 0 if is_loud else quiet + 1
    return found


def sentence_starts(parts: list[str], sound: np.ndarray, rate: int) -> list[float]:
    """Guesses each start from the text length, then moves it to the nearest pause."""
    total, length = len(sound) / rate, sum(map(len, parts))
    options, starts, said = pauses(sound, rate), [0.0], 0
    for part in parts[:-1]:
        said += len(part)
        guess = total * said / length
        later = [p for p in options if p > starts[-1] + 0.2]
        starts.append(min(later, key=lambda p: abs(p - guess)) if later else guess)
    return starts


def timed(scene: dict, starts: list[float], begin: float, length: float) -> dict:
    """Replaces every (sentence, seconds) pair with a time in the video."""

    def when(pair: tuple[int, float] | None) -> float:
        return round(begin + (length if pair is None else starts[pair[0]] + pair[1]), 3)

    return {
        "images": [[when(at), name] for at, name in scene.get("images", [])],
        "cams": [[when(at), *rest] for at, *rest in scene.get("cams", [])],
        "clicks": [[when(at), *rest] for at, *rest in scene.get("clicks", [])],
        "boxes": [[when(at), when(end), *rest] for at, end, *rest in scene.get("boxes", [])],
        "scrolls": [[when(at), *rest] for at, *rest in scene.get("scrolls", [])],
        "blocks": [when(block["at"]) for block in scene.get("blocks", [])],
    }


def screen_html(name: str, scene: dict) -> str:
    """Draws the browser window: captures, scrolled strip, highlight boxes and pointer."""
    strip = scene.get("strip")
    images = [image for _, image in scene.get("images", [])] or [f"{strip[0]}_base"]
    parts = [f'<img id="{name}-i{i}" class="shot" src="assets/{image}.jpg" alt="">' for i, image in enumerate(images)]
    if strip:
        file, offset, top, width = strip
        parts.append(
            f'<div class="pane" style="top:{top}px;width:{width}px;height:{720 - top}px">'
            f'<img id="{name}-strip" data-y="{offset}" src="assets/{file}.jpg" style="width:{width}px" alt=""></div>'
        )
    parts += [
        f'<i id="{name}-b{i}" class="box" style="left:{x}px;top:{y}px;width:{w}px;height:{h}px"></i>'
        for i, (_, _, x, y, w, h) in enumerate(scene.get("boxes", []))
    ]
    if scene.get("clicks"):
        parts.append(f'<svg id="{name}-hand" class="hand" viewBox="0 0 24 24"><path d="M4 2l15 11-7 1-4 7z"/></svg>')
    return f'<div class="window" id="{name}-window"><div class="view" id="{name}-view">{"".join(parts)}</div></div>'


def card_html(name: str, scene: dict) -> str:
    """Draws a scene made of text."""
    blocks = "".join(
        f'<div id="{name}-t{i}" class="{b["css"]}">{b["html"]}</div>' for i, b in enumerate(scene["blocks"])
    )
    return f'<div class="card {scene["layout"]}">{blocks}</div>'


def scene_html(name: str) -> str:
    """Draws one scene. The title scene has both a card and a window."""
    if name in CARDS:
        return card_html(name, CARDS[name])
    window = screen_html(name, SCREENS[name])
    if name == "title":
        return '<div class="card talk" id="title-card"><div class="big">Catch Me Up</div></div>' + window
    return window


def scene_markup(name: str, parts: list[str], starts: list[float], begin: float, clock: float, length: float) -> list[str]:
    """Writes one scene and its captions. A scene may begin before its first word."""
    shown = clock + length - begin
    body = [f'<section id="s-{name}" class="clip" data-start="{begin:.3f}" data-duration="{shown:.3f}">{scene_html(name)}</section>']
    for i, (part, start, end) in enumerate(zip(parts, starts, [*starts[1:], length])):
        body.append(
            f'<div id="c-{name}-{i}" class="clip caption" data-start="{clock + start:.3f}" '
            f'data-duration="{end - start:.3f}"><p>{part.strip()}</p></div>'
        )
    return body


def write_page(length: float, body: list[str], plan: list[dict]) -> None:
    """Fills in the page template."""
    page = (HERE / "page.tmpl").read_text()
    for key, value in {"{{LENGTH}}": f"{length:.3f}", "{{BODY}}": "\n".join(body), "{{PLAN}}": json.dumps(plan)}.items():
        page = page.replace(key, value)
    (HERE / "index.html").write_text(page)


def main() -> None:
    """Places every scene on the timeline and writes the page and the sound."""
    clock, body, plan = LEAD_SECONDS, [], []
    track = [np.zeros(int(LEAD_SECONDS * RATE))]
    script = json.loads((HERE / "narration.json").read_text())
    for index, (name, text) in enumerate(script):
        sound, rate = sf.read(ASSETS / f"{name}.wav")
        parts = sentences(text)
        starts = sentence_starts(parts, sound, rate)
        length = len(sound) / rate + (END_SECONDS if index == len(script) - 1 else GAP_SECONDS)
        begin = 0.0 if index == 0 else clock
        scene = (SCREENS | CARDS)[name]
        plan.append({"id": name, "at": round(begin, 3), "end": round(clock + length, 3)} | timed(scene, starts, clock, length))
        if "late" in scene:
            plan[-1]["late"] = round(clock + scene["late"], 3)
        body += scene_markup(name, parts, starts, begin, clock, length)
        track += [sound, np.zeros(int(length * rate) - len(sound))]
        clock += length
    sf.write(ASSETS / "narration.wav", np.concatenate(track), RATE)
    write_page(clock, body, plan)
    print("total", round(clock, 1))


if __name__ == "__main__":
    main()
