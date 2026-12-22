# Progress

- **Done:** course, catch-up, questions, Jira task panel and Rovo agent, all tested inside the demo Jira (`one-atlas-c1b9t`). Server is live on Render and redeploys on every push to `main`
- **Tried on:** Flask, Express, FastAPI (8,229 commits), Django (3,997 commits). Every commit was accounted for
- **In progress:** public version: `forge deploy -e production`, then the user copies the installation link from the developer console
- **Next step:** public sample repo with matching Jira tasks, setup guide and privacy note, video, Devpost text
- **Known weak spots:** task guides are only useful when the task belongs to the chosen repo, and AI suggestions can be wrong in detail
- **Decisions:** zero cost: Groq free plan (Google's terms bar the free Gemini tier for apps offered in the EEA, UK or Switzerland), Render free, Neon free. Public repos and sample Jira data only
- **Commands:** use Node 24 with `export PATH=/opt/homebrew/opt/node@24/bin:$PATH`; `npm run forge` in `frontend`; `uv run pytest` in `backend`
- **Deadline:** 23 Dec 2026, 1:30 AM IST
