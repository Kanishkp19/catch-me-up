# Progress

- **Done:** course, catch-up, questions, Jira task panel and Rovo agent, all tested inside the demo Jira (`one-atlas-c1b9t`). Server is live on Render and redeploys on every push to `main`
- **Tried on:** Flask, Express, FastAPI (8,229 commits), Django (3,997 commits). Every commit was accounted for
- **In progress:** production version is deployed. Turning on sharing in the developer console (Distribution) needs the user's yes. Answer "Yes" to storing personal data: the database keeps Atlassian account IDs
- **Next step:** public sample repo with matching Jira tasks, setup guide and privacy note, video, Devpost text
- **Known weak spots:** AI details can be wrong, so every explanation links to its source; task guides only help when the task belongs to the chosen repo; GitHub allows few free searches a minute, and without them reasons come from commit messages only
- **Decisions:** zero cost: Groq free plan (Google's terms bar the free Gemini tier for apps offered in the EEA, UK or Switzerland), Render free, Neon free. Public repos and sample Jira data only
- **Commands:** use Node 24 with `export PATH=/opt/homebrew/opt/node@24/bin:$PATH`; `npm run forge` in `frontend`; `uv run pytest` in `backend`
- **Deadline:** 23 Dec 2026, 1:30 AM IST
