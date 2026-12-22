# Demo video

The finished video is `submission/catch-me-up-film.mp4` (2 min 34 s): a short animated film with five characters, captions, and real app screens. It is not in Git because of its size. The older version, `catch-me-up-demo.mp4`, is a spare.

## Upload it
1. Open youtube.com, then Create > Upload video, and choose the file.
2. Title: **Catch Me Up: understand the code, not just the commits**
3. Audience: "No, it's not made for kids". Visibility: **Public**.
4. If YouTube asks about altered or synthetic content, say that the voices are AI made.
5. Copy the link into Devpost.

## Where the numbers come from
- Half of developers lose 10 or more hours a week, and finding information is the top time waster: Atlassian, State of Developer Experience 2025, https://www.atlassian.com/blog/developer/developer-experience-report-2025
- 6 in 10 (61%) spend more than 30 minutes a day searching for answers: Stack Overflow Developer Survey 2024, https://survey.stackoverflow.co/2024/professional-developers
- 11 changes in 20 seconds: the catch-up captured in the demo Jira (7 to 20 December 2026).
- About 5 minutes of reading: that catch-up is about 1,140 words, at 238 words a minute.
- 8,229 commits: our earlier FastAPI test.

The surveys show how much time teams lose. We did not measure how many of those hours the app saves, and the film does not claim it.

## Good to know
- The characters are made up. All app screens are real captures; waiting times are shortened.
- Voices, music and sounds are made on this computer, so there is nothing to license.

## Change it
All in `submission/film` (run `npm install` once):
- Words: `script.json`, then `python voice.py <line number>` and `python timing.py`.
- Scenes: `src/act1.js`, `src/act2.js`, `src/act3.js`. Sound: `python mix.py`.
- Then `./build.sh` and `npx hyperframes render dist -o ../catch-me-up-film.mp4 --fps 30 --quality looks`.
