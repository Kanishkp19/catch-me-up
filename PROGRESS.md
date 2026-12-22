# Progress

- **Done:** plan; Python backend with Atlassian token checks; Next.js shell; repo reader (safe download, files, functions, import links); change engine (history, noise, groups, ranking)
- **Tried on:** Flask, Express, FastAPI (8,229 commits), Django (3,997 commits). Every commit was accounted for
- **In progress:** M0. The real Jira connection is untested; needs the Forge login
- **Next step:** Forge login, `forge register`, demo site, Render; then Gemini summaries and lessons
- **Known weak spots:** wide clean-up changes rank too high, because they touch many files including the reader's
- **Decisions:** zero cost: Gemini free tier, Render free, Neon free. Public repos and sample Jira data only, because Google uses free-tier content
- **Commands:** use Node 24 with `export PATH=/opt/homebrew/opt/node@24/bin:$PATH`; `npm run forge` in `frontend`; `uv run pytest` in `backend`
- **Deadline:** 23 Dec 2026, 1:30 AM IST
