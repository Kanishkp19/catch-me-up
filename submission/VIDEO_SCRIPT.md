# Demo video

The finished video is `submission/catch-me-up-demo.mp4` (2 min 41 s, no music, AI voice, captions built in). The file is not in Git because of its size.

## Upload it
1. Open youtube.com, then Create > Upload video, and choose the file.
2. Title: **Catch Me Up: understand the code, not just the commits**
3. Audience: "No, it's not made for kids". Visibility: **Public**.
4. If YouTube asks about altered or synthetic content, say that the voice is AI made.
5. Copy the link into Devpost.

## Where the numbers come from
- 11 of 11 changes, about 20 seconds: the catch-up captured for the video in the demo Jira (7 to 20 December 2026).
- 8,229 commits: our earlier FastAPI test.
- 82 of 82: the backend tests, run on 22 December 2026.
- Waiting times are shortened in the video. All app screens are real captures.

## Change it
- Words: `video/narration.json`, then `python voice.py <scene>`.
- Pictures, zooms and highlights: `video/scenes.py`.
- Then `python build.py` and `npx hyperframes render . -o ../catch-me-up-demo.mp4` in `submission/video`.
