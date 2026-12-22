# Progress

- **Done:** plan; Python backend with Atlassian token checks; Next.js shell; repo reader (safe download, files, functions, import links); change engine (history, noise, groups, ranking)
- **Tried on:** Flask, Express, FastAPI (8,229 commits), Django (3,997 commits). Every commit was accounted for
- **In progress:** M0. The real Jira connection is untested; needs the Forge login
- **Next step:** Forge login, `forge register`, demo site, Render; then Groq summaries and lessons
- **Known weak spots:** ranking uses files and titles, so version bumps and wide clean-ups can still rank high
- **Decisions:** zero cost: Groq free plan (Google's terms bar the free Gemini tier for apps offered in the EEA, UK or Switzerland), Render free, Neon free. Public repos and sample Jira data only
- **Commands:** use Node 24 with `export PATH=/opt/homebrew/opt/node@24/bin:$PATH`; `npm run forge` in `frontend`; `uv run pytest` in `backend`
- **Deadline:** 23 Dec 2026, 1:30 AM IST
