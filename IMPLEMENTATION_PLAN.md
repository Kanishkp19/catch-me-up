# Catch Me Up: implementation plan

**One line:** an app inside Jira that teaches you a codebase, or everything that changed while you were away, in the style you choose, with a source link behind every claim.

**Hackathon:** Codegeist 2026, category "Apps for Software Teams", plus the "Best Agents" bonus.
**Deadline:** 23 Dec 2026, 1:30 AM India time. **Our target:** submitted by 12:15 AM.
**Plan written:** 22 Dec 2026, about 4:15 PM.

---

## 1. The problem and the users

| User | Situation today | What the app gives them |
|---|---|---|
| **New joiner** | Handed a repo and told to "go through it" for days or weeks | A course built from that repo: big picture, then modules, then the files for their first task |
| **Person back from leave** | Hundreds or thousands of changes, no idea which ones matter | A short briefing: what changed, why, what affects their work, what is safe to ignore |
| **Anyone starting a Jira task** | Doesn't know which files matter or why they look that way | "Explain this task" inside the Jira issue |

**What makes it different from existing code explainers:** they mostly explain *what the code does*. We join three sources:

- **Code** (GitHub): what changed
- **Work** (Jira, GitHub pull requests): why it changed
- **Decisions** (Confluence): what was agreed

Both user stories use one engine. A new joiner is simply someone who has been away since the first commit.

---

## 2. Full feature list

Nothing you asked for is dropped. "Tonight" is what the submitted version must do. "Next" is planned in detail here and built straight after.

| # | Feature | Tonight | Next |
|---|---|---|---|
| 1 | Add any public GitHub repo by URL | Yes | Private repos through a GitHub App |
| 2 | Understand the **whole** codebase (file, module, system) | Yes, up to the size limits in section 6 | Raise limits after load tests |
| 3 | Guided course for new joiners | Yes | Team-made courses |
| 4 | Catch-up briefing between two dates | Yes | Automatic briefing when leave ends |
| 5 | Handle thousands of commits | Yes, the design is built for it | Prove it at 10,000+ commits |
| 6 | Teaching style: simple, detailed, technical, story, or your own words | Yes | Remember style per topic |
| 7 | Experience level and language (English, Hindi, Hinglish and others) | Yes | Reviewed translations |
| 8 | "Explain this task" in a Jira issue | Yes | Suggested first change |
| 9 | Source link for every claim | Yes | Automatic check that the source supports the claim |
| 10 | Ask questions about the code | Yes | Saved conversations |
| 11 | Quiz and progress tracking | Yes | Spaced repetition |
| 12 | Architecture map | Simple module map | Interactive graph |
| 13 | Rovo agent | Yes, if Rovo works on our site | More skills |
| 14 | Confluence decisions as a source | Yes, if time allows; first item to move | Full search with permissions |
| 15 | MCP server (bonus prize) | Only if everything else is finished | Yes |
| 16 | Teamwork Graph (bonus prize) | No | Yes |
| 17 | Bitbucket and GitLab | No | Yes |

---

## 3. Architecture

```mermaid
flowchart LR
  U[User in Jira] --> F[Next.js screens inside Forge]
  R[Rovo agent] --> E
  F -->|invokeRemote| E[Forge endpoint, signed token]
  E --> A[FastAPI server, Python]
  A --> P[(PostgreSQL: data, search, job queue)]
  W[Job runner, inside the same server] --> P
  W -->|git clone| G[Public GitHub repo]
  W -->|summaries and lessons| C[Gemini API, free tier]
  A -->|read as the user| J[Jira and Confluence]
```

### Why it is shaped this way

| Decision | Reason |
|---|---|
| **Forge app is the front door** | Required by the hackathon. Judges install it with a link. |
| **Next.js built as static files** | Forge hosts files, not a Node server. `output: "export"` produces them. Server features of Next.js (server actions, cookies, rewrites) are therefore not used. |
| **Python runs outside Forge** | Forge supports this through "Forge Remote". Forge Containers is an alternative, but it is in Preview and its docs don't confirm Python, so we don't rely on it. |
| **Everything slow is a background job** | A Forge screen waits **25 seconds** at most for our server. Reading a repo takes longer, so the server returns a job ID and the screen shows progress. |
| **`git clone`, not the GitHub API** | GitHub allows only 60 API calls an hour without a login. A clone gives all files and history in one go. |
| **One PostgreSQL for data, search and queue** | Fewer moving parts. No Redis, no separate vector database. |
| **No vector search at first** | Code questions depend on exact names and imports, which text search and an import graph handle well. We add vectors only if the tests in section 11 show misses. |
| **Lessons don't depend on Rovo** | We could not confirm that judges' sites have Rovo. The main app must work without it; Rovo is an extra way in. |

### Tools and versions (checked 22 Dec 2026)

| Part | Choice |
|---|---|
| Frontend | Next.js 16.5, React 19.3, TypeScript strict, `@forge/bridge` 7.5 |
| Forge | `@forge/cli` 16.2, Node 24 (your Mac has 26, which Forge doesn't support; we install 24 beside it) |
| Backend | Python 3.12, FastAPI 0.168, Pydantic 2.14, SQLAlchemy 2.1, psycopg 3.3 |
| Jobs | Procrastinate 3.12 (a job queue that lives in PostgreSQL), run inside the web server because free hosting has no separate worker |
| Code parsing | tree-sitter 0.27 with `tree-sitter-language-pack` 2.2 |
| AI | Gemini free tier through Google's `google-genai` Python SDK; Groq as a possible backup |
| Hosting | Render free web service, Neon free PostgreSQL |
| Token checks | PyJWT 2.15 |

---

## 4. Folder structure

```
CODEGIEST/
  IMPLEMENTATION_PLAN.md
  PROGRESS.md                 what's done, what's next
  forge-app/
    manifest.yml              screens, permissions, agent, remote server
    static/app/               built Next.js files (generated)
  frontend/                   Next.js
    src/app/page.tsx          single entry page
    src/screens/              Home, Course, Lesson, CatchUp, Ask, Quiz, TaskPanel
    src/components/           Citation, StylePicker, JobProgress, ModuleMap
    src/lib/api.ts            the only file that calls the backend
    scripts/prepare-forge.mjs makes the build safe for Forge
  backend/
    app/main.py               FastAPI start-up
    app/auth.py               checks Atlassian's signed token
    app/routes/               repos, lessons, catchups, ask, quiz, rovo
    app/ingest/               clone, history, parse, graph
    app/understand/           summaries, modules, course order
    app/changes/              grouping, noise filter, ranking
    app/teach/                evidence, prompts, lesson, quiz, citations
    app/atlassian/            Jira and Confluence readers
    app/db/                   tables and migrations
    tests/
```

Rules for all code: files under 300 lines, functions under 30, no `any`, every error handled, tests with every piece of logic, small conventional commits.

---

## 5. How the system understands a repo

### Step 1: Fetch safely
- Accept only `https://github.com/{owner}/{name}`, checked against a strict pattern. This stops people pointing our server at private addresses.
- Clone with submodules and large-file downloads off, a time limit and a size limit.
- **Never run code from the repo.** No installs, no builds, no hooks. We only read text.
- Don't follow symbolic links. Skip binaries, generated files, `node_modules`, lockfiles and minified files, and **record why** each was skipped.

### Step 2: Read the structure
- tree-sitter finds functions, classes and imports with exact line numbers.
- Full support first: Python, JavaScript, TypeScript, Java, Go. Other languages are still read as plain text.
- Build an import graph: which file uses which.
- Read README, docs and config files to find entry points and how to run the project.

### Step 3: Build understanding from the bottom up
A large repo doesn't fit in one AI request, so we work in levels:

1. **File cards:** purpose, main functions, what it depends on.
2. **Module cards:** made from the file cards in a folder or tightly linked group.
3. **System card:** made from the module cards: architecture, main flows, vocabulary.

Each card is stored with the hash of its content. **If a file hasn't changed, we never pay to summarise it again.** An update after 50 changed files reprocesses about 50 cards, not the whole repo.

### Step 4: Decide the teaching order
- Start with the system card and the entry points.
- Teach a module after the modules it depends on; circular dependencies are taught together.
- Move modules related to the user's Jira task to the front.

---

## 6. How it handles thousands of changes

Sending 5,000 commits to an AI is slow, expensive and unreliable. Ordinary code does most of the reduction first:

```mermaid
flowchart LR
  A[5,000 commits] --> B[Remove noise, with reasons]
  B --> C[Group into change sets]
  C --> D[Score importance for this user]
  D --> E[Summarise each group]
  E --> F[Merge into themes]
  F --> G[One personal briefing]
```

1. **Noise filter:** lockfiles, formatting-only edits, generated files, version bumps.
2. **Grouping:** by pull request, then Jira key (such as `SHOP-42`), then commits touching the same files close together in time.
3. **Net effect:** compare the start and end states. If something was added and later removed, say so in one line, don't teach it.
4. **Scoring for this person:**

| Signal | Why it matters |
|---|---|
| Touches files they worked on or their task needs | Directly affects them |
| Close to those files in the import graph | Could break their work |
| Changes a public function, API, database or config | Others must adapt |
| Linked Jira issue is high priority | The team cared about it |
| Many people or files involved | Probably a large shift |

5. **Coverage count:** the briefing shows, for example, "5,000 commits: 3,100 noise, 1,900 in 84 groups, 9 matter to you". **Every commit is accounted for** and the rest can be opened. A test enforces that the totals match.

### Size limits

| | Tonight (free hosting) | Production target |
|---|---|---|
| Files analysed | 3,000 | 50,000 |
| Commits in one catch-up | 5,000 | 50,000 |
| Repo size | 200 MB | 5 GB |

These are design limits, **not measured results**. Beyond a limit, the app says exactly what was left out and never silently skips it.

---

## 7. How it teaches

### Style settings
- **Style:** Simple, Detailed, Technical, Story, or a free-text wish ("explain with cricket examples")
- **Level:** beginner, intermediate, expert
- **Length:** 5, 15 or 30 minutes
- **Language**

Style changes the wording only. The facts and sources stay the same.

### What each lesson contains
1. The point in two sentences
2. The explanation, with small code extracts
3. **Why it is like this** (pull request, Jira issue or decision)
4. **What it means for you** (their task or their files)
5. Files to read, in order
6. Common mistakes
7. Three check questions

### Keeping the AI honest
1. Our code selects the evidence and gives each item an ID.
2. The AI must return structured data where each claim lists evidence IDs.
3. Our code **rejects any ID we didn't supply**, retries once, then removes claims that still have no source.
4. Links point to the exact commit and line numbers, so they never drift.
5. If there is no recorded reason for a change, the lesson says **"No reason was recorded"** and does not guess.

An ID check proves the source exists, not that it supports the claim. Section 11 covers measuring that.

### Free AI, and what it costs us

| Job | Model | Price |
|---|---|---|
| Lessons, briefings, answers, quizzes | Gemini, best free model we have access to (candidate: `gemini-helium`) | Free tier |
| File summaries | A lighter free Gemini model (candidate: `gemini-3.8-flash`) | Free tier |

Claude Haiku and Opus were considered and dropped because they are paid.

**The limit is now requests, not money.** Google shows each project's free limits only inside AI Studio, so we read the real numbers there before fixing batch sizes. To use few requests we:
- put many files in one summary request
- save every summary and lesson, and never pay for the same content twice
- analyse the demo repos before judging, so judges mostly read saved lessons
- queue work when the limit is reached and say when it will continue

**Privacy:** Google says free-tier content is **used to improve its products**. The free version is therefore for public repos and sample Jira data only, and the app must say so. A real company version needs a paid AI plan.

### Free hosting limits
- 512 MB of memory and a small share of a processor, so repos are read one at a time and file by file.
- The server **sleeps after 15 idle minutes and takes about a minute to wake**, longer than Forge's 25-second wait. The app shows "waking up" and retries.
- Files on the server are temporary, so everything worth keeping goes in the database.
- Neon's free database holds 1 GB per project, so we store summaries and line numbers, not whole repos.

---|---|---|
| Lessons, briefings, answers, quizzes | Claude Opus 5.6 | $4 / $20 |
| Thousands of small file summaries | Claude Haiku 5.5 (needs your OK) | $0.10 / $0.50 |

Rough estimates, before the model's thinking tokens:
- One lesson (40,000 tokens in, 6,000 out): **about $0.28**
- Summarising a 2,000-file repo (1 million in, 400,000 out): **about $0.30**

| Free AI limit reached during judging | Medium | Saved sample lessons, waiting queue |: reuse saved cards and lessons, cache repeated prompt text, a daily limit per site, and a total spending cap. Claude Opus 5.6 requires 30-day data retention by Anthropic; that is acceptable for public repos, and must be stated in our privacy notes because Jira text is also sent.

---

## 8. Data stored

Every private row carries the Atlassian site ID (`cloud_id`), and every query filters by it.

| Table | Holds | Shared between sites? |
|---|---|---|
| `repos` | GitHub URL, default branch, last commit read | Yes, public data |
| `snapshots` | One analysed version, status, what was skipped | Yes |
| `files`, `symbols`, `imports` | Structure and line numbers | Yes |
| `cards` | File, module and system summaries, by content hash | Yes |
| `commits`, `commit_files` | History | Yes |
| `site_repos` | Which site added which repo | **Private** |
| `profiles` | Style, level, language per user | **Private** |
| `lessons`, `lesson_claims` | Lessons and their evidence | **Private** |
| `catchups`, `change_groups` | Briefings and scores | **Private** |
| `quiz_attempts`, `progress` | Learning progress | **Private** |
| `usage` | AI tokens and cost per site | **Private** |

Jobs live in the queue's own tables. We store Atlassian account IDs, never names or emails. Atlassian tokens are used during a request and never stored.

---

## 9. Backend API

Every route except `/health` requires a valid Atlassian token.

| Route | Purpose | Answers |
|---|---|---|
| `GET /health` | Is the server alive | At once |
| `POST /repos` | Add a repo and start reading it | Job ID |
| `GET /repos`, `GET /repos/{id}` | List, status, module map | At once |
| `GET /jobs/{id}` | Progress | At once |
| `PUT /profile` | Save teaching style | At once |
| `POST /courses` | Build a course for a repo or task | Job ID |
| `POST /catchups` | Build a briefing for two dates | Job ID |
| `GET /lessons/{id}` | Read a lesson | At once |
| `POST /ask` | Ask a question | Job ID |
| `POST /lessons/{id}/quiz` | Submit answers | At once |
| `POST /rovo/{action}` | Used by the Rovo agent | Short, saved results |
| `POST /lifecycle/uninstalled` | Delete that site's private data | At once |

---

## 10. Forge app and screens

### Modules
- `jira:globalPage`: the main app
- `jira:issuePanel`: "Explain this task"
- `rovo:agent` with `action` modules: explain a module, catch me up, find the right file
- `endpoint` and `remotes`: the signed connection to Python
- Uninstall event: triggers data deletion

### Screens
1. **Home:** "I'm new here" or "I was away", plus repo progress
2. **Set-up:** repo, dates or Jira task, style
3. **Course:** ordered chapters, module map, progress
4. **Lesson:** explanation with clickable sources; switch style from the same screen
5. **Catch-up:** needs you, good to know, safe to ignore, with the coverage count
6. **Ask:** question and sourced answer
7. **Quiz:** score, and which part to re-read

Every screen has designed loading, empty and error states, keyboard access, and light and dark themes.

### Next.js inside Forge: known traps
| Trap | Handling |
|---|---|
| Files must use **relative** paths, or they return 403 | Set a relative asset prefix, then check in a real Jira page |
| Next.js adds inline scripts, which Forge blocks by default | `prepare-forge.mjs` moves them into files, so we avoid allowing `unsafe-inline` |
| The page lives at an unknown path in an iframe | One page, with screens switched in React state |
| Free and shared apps can upload only **250 files a week** in production | Few production deploys; development deploys aren't counted |
| Changing endpoints forces every site to approve again | Freeze the manifest before creating the judges' link |

### Security
- Check each token's signature, issuer (`forge/invocation-token`), audience (our app ID) and expiry.
- Read Jira **as the user**, so nobody sees an issue they couldn't open themselves.
- Treat code, commits and issues as untrusted. A repo could contain "ignore your instructions", so the AI that reads it has no tools and can't take actions.
- Display AI text as plain formatted text, never raw HTML.
- Secrets only in the host's settings, never in git.
- Rate limits per user and per site.

---

## 11. Testing

| Level | What we check |
|---|---|
| **Unit** | URL checks, noise rules, grouping, scoring, teaching order, citation checks, expired and forged tokens |
| **Integration** | A small git repo created in the test goes through the full pipeline; site A can't read site B's lessons |
| **Accounting** | Every commit appears exactly once in the coverage count |
| **AI quality** | 20 questions with known answers on a repo we understand: correct answer, correct source, honest "not recorded" |
| **Scale** | Small, medium, then large public repos (Flask, FastAPI, Django), recording time, memory and cost |
| **Real use** | Clean install from the judges' link on a site that has never seen the app |

**Ready for production means:** all tests pass, the AI set reaches 90% correct with zero invented source links, a crashed job restarts without duplicates, database backups have been restored once, and errors raise an alert.

---

## 12. Demo material

- **Sample repo:** a small public online-shop project with a realistic history: a login change, a payment change, a reverted experiment, and plenty of noise. Commits carry Jira keys.
- **Matching Jira issues** that explain why, and one Confluence decision page.
- **One well-known public repo**, already analysed, to show it isn't hard-coded to our sample.
- Saved lessons for both, so judges see results immediately even if the free AI limit is reached.

The sample data will be labelled as sample data in the app and the video.

---

## 13. Build order for tonight

Writing roughly 80,000 tokens of code takes me about 10 minutes in total. The time below is mostly installs, deploys, real tests, fixes and the steps only you can do.

| Clock | Milestone | Done when |
|---|---|---|
| 4:20-5:15 PM | **M0. Prove the risky parts:** accounts, Node 24, demo site, Python online | A Next.js page inside Jira shows a reply from Python with a verified token. We also know whether Rovo works. |
| 5:15-6:30 PM | **M1. Read a repo:** clone, parse, graph, history, cards | A public repo shows real modules and a system summary |
| 6:30-7:45 PM | **M2. Teach:** course, lesson, styles, sources | Same lesson in two styles, every link opens the right line |
| 7:45-9:00 PM | **M3. Catch up:** noise, groups, scoring, briefing | Two dates give a personal briefing and the count adds up |
| 9:00-9:45 PM | **M4. Complete it:** ask, quiz, Jira task panel, Rovo agent | Each works on the sample and on the well-known repo |
| 9:45-10:30 PM | **M5. Harden and release:** limits, deletion, clean install | Installed from the link on a clean site |
| 10:30-11:30 PM | **M6. Video:** you record, using my script | Public on YouTube, under 5 minutes |
| 11:30 PM-12:15 AM | **M7. Submit:** Devpost text, link, category | Submission confirmed |
| 12:15-1:30 AM | Spare time for problems | |

### If we run late, move these to "Next" in this order
1. MCP server
2. Confluence source
3. Quiz history (keep the quiz)
4. Rovo agent
5. Module map picture (keep the list)

**Never cut:** adding a repo, the course, the catch-up briefing, styles, source links, the install link.
**Hard stop:** no new features after 9:45 PM.

---

## 14. After the hackathon

| Phase | Work |
|---|---|
| **P1. Scale** | 50,000 files and commits, partial clones, parallel workers, load tests |
| **P2. Private repos** | GitHub App with read-only access, encrypted storage, per-user access checks, data deletion on request |
| **P3. Always up to date** | GitHub webhooks refresh only what changed; automatic briefing when leave ends |
| **P4. Deeper context** | Confluence search, Teamwork Graph, MCP server, Bitbucket, GitLab |
| **P5. Business** | Marketplace listing, admin dashboard, pricing, security review |

Check the rules before updating the submitted app during judging (5 January to 3 February 2027). Safest is to leave that version alone and work on a copy.

---

## 15. Risks

| Risk | Chance | Response |
|---|---|---|
| Next.js doesn't run cleanly inside Forge (passed a local imitation of Forge's rules on 22 Dec) | Low | Tested first, in M0. Fallback: allow the exact scripts by fingerprint. |
| Rovo unavailable on our site or the judges' | Medium | Main app doesn't need it |
| Too much for one evening | **High** | Fixed cut order and the 9:45 PM stop |
| AI invents something | Medium | Source checks, "not recorded" rule, quality tests |
| AI credit runs out during judging | Medium | Spending cap plus saved sample lessons |
| Our server is down during judging | Medium | Health alert; must stay online until at least 3 February 2027 |
| The demo site expires | Low | Lasts 90 days by default, past the end of judging |
| India not eligible | Low | A third-party guide's exclusion list doesn't include India; confirm on the official rules page |

---

## 16. What only you can do

1. **Atlassian account:** log in to Forge on your Mac with a token you create. Type it in the terminal, not in chat.
2. **Gemini key:** create a free one in Google AI Studio, without turning on billing.
3. **Render and Neon accounts:** free plans.
4. **GitHub:** approve creating the public sample repo.
5. **Official rules:** read the [rules page](https://codegeist2026.devpost.com/rules) for eligibility and whether external servers are allowed. I couldn't open it.
6. **Video and final submit.**

---

## Sources

- [Forge Remote essentials](https://developer.atlassian.com/platform/forge/remote/essentials/): token checks, 25-second limit
- [Custom UI](https://developer.atlassian.com/platform/forge/custom-ui/): relative paths, file limits
- [Permissions](https://developer.atlassian.com/platform/forge/manifest-reference/permissions/): script rules
- [Endpoints](https://developer.atlassian.com/platform/forge/manifest-reference/endpoint/): re-approval on change
- [Forge Containers](https://developer.atlassian.com/platform/forge/containers-reference/): Preview status
- [Demo site](https://developer.atlassian.com/platform/forge/provision-a-demo-development-site/): 90 days
- [Sharing an app](https://developer.atlassian.com/platform/forge/distribute-your-apps/): installation link
- [Next.js static export](https://nextjs.org/docs/app/guides/static-exports): what works and what doesn't
- [GitHub API limits](https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api): 60 an hour without login
- [Third-party rules summary](https://reconscribe.com/atlassian-codegeist-2026/): judging dates and exclusions
