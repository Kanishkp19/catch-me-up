"""Mixes the voices with music and sounds. Everything is made here, so no licence is needed."""

import json
from pathlib import Path

import numpy as np
import soundfile as sf

HERE = Path(__file__).parent
RATE = 48000
BEAT = 0.62
NOTES = {name: 261.63 * 2 ** (step / 12) for step, name in enumerate(["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"])}
HAPPY = [["C", "E", "G"], ["G", "B", "D"], ["A", "C", "E"], ["F", "A", "C"]]
SAD = [["A", "C", "E"], ["F", "A", "C"], ["D", "F", "A"], ["E", "G", "B"]]
SAD_SCENES = {"pile", "dig", "stats"}
MUSIC = 0.085
random = np.random.default_rng(7)


def pluck(pitch: float, length: float, soft: float = 0.5) -> np.ndarray:
    """Makes one plucked note out of overtones that fade at different speeds."""
    t = np.arange(int(RATE * length)) / RATE
    tone = sum(np.sin(2 * np.pi * pitch * k * t) * np.exp(-t * (2.2 + 1.9 * k)) * soft ** (k - 1) for k in range(1, 7))
    return tone * np.minimum(1, t / 0.004)


def add(track: np.ndarray, sound: np.ndarray, at: float, level: float = 1.0) -> None:
    """Adds a sound to the track at a time in seconds."""
    start = max(0, int(at * RATE))
    end = min(len(track), start + len(sound))
    track[start:end] += sound[: end - start] * level


def swish(length: float, low: float, high: float) -> np.ndarray:
    """Makes a rush of air that goes from one pitch to another."""
    count = int(RATE * length)
    noise = random.standard_normal(count)
    k = np.linspace(low, high, count)
    out, state = np.zeros(count), 0.0
    for i in range(count):
        state += k[i] * (noise[i] - state)
        out[i] = state
    return out * np.sin(np.linspace(0, np.pi, count)) ** 2


def bell(pitch: float) -> np.ndarray:
    """Makes a small bright bell."""
    t = np.arange(int(RATE * 0.9)) / RATE
    return (np.sin(2 * np.pi * pitch * t) + 0.4 * np.sin(2 * np.pi * pitch * 2.76 * t)) * np.exp(-6 * t)


def tick() -> np.ndarray:
    """Makes one tick of a clock."""
    t = np.arange(int(RATE * 0.04)) / RATE
    return np.sin(2 * np.pi * 2100 * t) * np.exp(-160 * t)


def play_music(track: np.ndarray, scenes: list[dict], length: float) -> None:
    """Plays soft chords, calmer in the sad part of the story."""
    pattern = [0, 1, 2, 1]
    for beat in range(int(length / BEAT)):
        now = beat * BEAT
        scene = next(s["id"] for s in reversed(scenes) if now >= s["at"])
        sad = scene in SAD_SCENES
        chord = (SAD if sad else HAPPY)[(beat // 4) % 4]
        if beat % 4 == 0:
            add(track, pluck(NOTES[chord[0]] / 2, 2.4, 0.35), now, 0.9)
        if sad and beat % 2:
            continue
        note = NOTES[chord[pattern[beat % 4]]]
        add(track, pluck(note, 1.5), now, 0.75)
        if not sad:
            add(track, pluck(note * 2, 0.9, 0.35), now + BEAT / 2, 0.32)


def play_sounds(track: np.ndarray, scenes: dict[str, dict]) -> None:
    """Adds the sounds that belong to what is seen."""
    def at(scene: str, line: int = 0) -> float:
        return scenes[scene]["lines"][line]["s"]

    for i in range(4):
        add(track, swish(2.6, 0.02, 0.06), i * 1.5, 0.35)
    for i in range(24):
        add(track, swish(0.22, 0.5, 0.15), scenes["pile"]["at"] + 1.1 + i * 0.16, 0.1)
    for i in range(16):
        add(track, tick(), scenes["dig"]["at"] + 0.3 + i * 0.32, 0.22)
    for line in (0, 1):
        for i in range(5):
            add(track, bell(500 + 70 * i), at("stats", line) + (1.3 if line == 0 else 0.1) + i * 0.13, 0.06)
    for i, pitch in enumerate([1047, 1319, 1568, 2093]):
        add(track, bell(pitch), at("spark", 1) - 0.45 + i * 0.09, 0.16)
        add(track, bell(pitch), scenes["end"]["at"] + 0.7 + i * 0.11, 0.12)
    add(track, swish(1.7, 0.05, 0.4), at("ask", 2) + 0.1, 0.4)
    for i in range(7):
        add(track, tick(), scenes["story"]["at"] + 0.1 + i * 0.18, 0.25)
    for when in (at("ask") + 0.5, at("ask", 1) + 1.1, at("ask", 2) - 0.2):
        add(track, tick(), when, 0.45)
    for when in (at("story", 1) - 0.3, at("why", 1) - 0.35, at("honest", 1) - 0.4, at("course", 1) - 0.25, scenes["task"]["at"] + 0.1):
        add(track, swish(0.4, 0.1, 0.45), when, 0.2)
    add(track, bell(1760), at("course") + 3.75, 0.2)
    for i in range(11):
        add(track, bell(700 + 45 * i), at("how") + 1.2 + i * 0.27, 0.05)
    for i in range(20):
        add(track, tick(), at("how", 1) + 1 + i * 0.12, 0.14)


def main() -> None:
    """Writes sound/mix.wav."""
    timing = json.loads((HERE / "src" / "timing.json").read_text())
    size = int(timing["length"] * RATE)
    voice, music, sounds = np.zeros(size), np.zeros(size), np.zeros(size)
    for scene in timing["scenes"]:
        for line in scene["lines"]:
            clip, rate = sf.read(HERE / "sound" / f'{line["n"]:02}.wav')
            steps = np.arange(int(len(clip) * RATE / rate)) * rate / RATE
            clip = np.interp(steps, np.arange(len(clip)), clip)
            loud = np.sqrt(np.mean(clip[np.abs(clip) > 0.01] ** 2))
            add(voice, clip, line["s"], 0.12 / loud)
    play_music(music, timing["scenes"], timing["length"])
    play_sounds(sounds, {scene["id"]: scene for scene in timing["scenes"]})
    block = RATE // 20
    speaking = np.array([np.abs(voice[i : i + block]).max() > 0.02 for i in range(0, size, block)], float)
    smooth = np.convolve(speaking, np.ones(9) / 9, "same")
    duck = 1 - 0.55 * np.interp(np.arange(size), np.arange(len(smooth)) * block, smooth)
    fade = np.minimum(1, np.minimum(np.arange(size) / RATE / 0.8, (size - np.arange(size)) / RATE / 2.2))
    mixed = voice + music / np.abs(music).max() * MUSIC * 1.9 * duck * fade + sounds * 0.45
    sf.write(HERE / "sound" / "mix-raw.wav", mixed / max(1.0, np.abs(mixed).max() / 0.95), RATE)


if __name__ == "__main__":
    main()
