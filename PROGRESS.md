# Progress

- **Done:** course, catch-up, questions, Jira task panel and Rovo agent, all tested inside the demo Jira (`one-atlas-c1b9t`). Server is live on Render and redeploys on every push to `main`
- **Tried on:** Flask, Express, FastAPI (8,229 commits), Django (3,997 commits). Every commit was accounted for
- **Sharing:** on for anyone with the link. The install button is on https://catch-me-up-api.onrender.com/guide, the privacy note on `/privacy`
- **Demo:** sample repo https://github.com/Kanishkp19/paper-lantern-shop, Jira project SHOP (SHOP-9 is the open task for the panel), leave dates 7 to 20 Dec 2026
- **Video:** animated film with characters, `submission/catch-me-up-film.mp4` (not in Git); sources in `submission/film`, notes in `submission/VIDEO_SCRIPT.md`. The older `catch-me-up-demo.mp4` is a spare
- **Submitted:** https://devpost.com/software/catch-me-up-i75e80, video https://youtu.be/oV9Wk_rxzyc. This repo is public
- **Next step:** keep the server and the submitted app unchanged and online until judging ends (3 Feb 2027)
- **Known weak spots:** AI details can be wrong, so every explanation links to its source; task guides only help when the task belongs to the chosen repo; GitHub allows few free searches a minute, and without them reasons come from commit messages only
- **Decisions:** zero cost: Groq free plan (Google's terms bar the free Gemini tier for apps offered in the EEA, UK or Switzerland), Render free, Neon free. Public repos and sample Jira data only
- **Commands:** use Node 24 with `export PATH=/opt/homebrew/opt/node@24/bin:$PATH`; `npm run forge` in `frontend`; `uv run pytest` in `backend`
- **Deadline:** 23 Dec 2026, 1:30 AM IST
