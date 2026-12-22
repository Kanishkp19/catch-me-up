# Progress

- **Done:** repo reader, change engine, AI lessons, catch-up briefings, questions, saved progress, secure API, all main screens. Works end to end on this Mac
- **Tried on:** Flask, Express, FastAPI (8,229 commits), Django (3,997 commits). Every commit was accounted for
- **In progress:** Forge registration (`scripts/forge-setup.sh`, the user names a Developer Space and accepts terms)
- **Next step:** Render from `render.yaml`, set `FORGE_APP_ID` and `remotes.baseUrl`, deploy, open in Jira; then Jira task panel, Rovo, sample repo, video
- **Known weak spots:** ranking uses files and titles, so version bumps and wide clean-ups can still rank high
- **Decisions:** zero cost: Groq free plan (Google's terms bar the free Gemini tier for apps offered in the EEA, UK or Switzerland), Render free, Neon free. Public repos and sample Jira data only
- **Commands:** use Node 24 with `export PATH=/opt/homebrew/opt/node@24/bin:$PATH`; `npm run forge` in `frontend`; `uv run pytest` in `backend`
- **Deadline:** 23 Dec 2026, 1:30 AM IST
