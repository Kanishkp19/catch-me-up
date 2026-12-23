<div align="center">

<a href="https://youtu.be/oV9Wk_rxzyc"><img src="submission/gallery/1-cover.jpg" alt="Catch Me Up: understand the code, not just the commits" width="820"></a>

# Catch Me Up

**Back from leave, or new to the team?**<br>
Catch Me Up explains a codebase inside Jira: what changed, why, and what it means for you,<br>
in the tone you choose, with links to the source.

[![Watch the demo](https://img.shields.io/badge/Watch_the_demo-FF0000?style=for-the-badge&logo=youtube&logoColor=white)](https://youtu.be/oV9Wk_rxzyc)
[![Install in Jira](https://img.shields.io/badge/Install_in_Jira-0B57C4?style=for-the-badge&logo=jira&logoColor=white)](https://catch-me-up-api.onrender.com/guide)
[![View on Devpost](https://img.shields.io/badge/View_on_Devpost-003E54?style=for-the-badge&logo=devpost&logoColor=white)](https://devpost.com/software/catch-me-up-i75e80)

![Atlassian Forge](https://img.shields.io/badge/Atlassian_Forge-0052CC?logo=atlassian&logoColor=white)
![Next.js](https://img.shields.io/badge/Next.js_16-000000?logo=nextdotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![Python](https://img.shields.io/badge/Python_3.12+-3776AB?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?logo=fastapi&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white)

Built for Codegeist 2026, Atlassian's hackathon · Apps for Software Teams

[Demo](#demo) · [Features](#what-it-does) · [Try it](#try-it-in-5-minutes) · [How it works](#how-it-works) · [Run your own](#run-your-own-copy) · [Limits](#good-to-know)

</div>

---

## Why

Joining a project is slow. Coming back from leave is almost as bad: the code has moved on, and the people who know why are busy. Commit lists say what changed, but rarely in words a tired human can use.

Catch Me Up explains it the way a patient colleague would.

> In [Atlassian's 2025 survey](https://www.atlassian.com/blog/developer/developer-experience-report-2025), half of developers said they lose 10 or more hours a week, and finding information was the top time waster. In [Stack Overflow's 2024 survey](https://survey.stackoverflow.co/2024/professional-developers), 61% spent more than 30 minutes a day searching for answers.

## Demo

**[▶ Watch the film on YouTube](https://youtu.be/oV9Wk_rxzyc)** (2 min 34 s). It is a short animated story with captions and real screens from the app.

In our sample project, the app explained two weeks of changes in 20 seconds, as a text that takes about five minutes to read.

## What it does

| | |
|---|---|
| **I was away** | Reads every change between two dates. Explains the important ones: what changed, how it worked before, why, and what it means for you. Routine changes are set aside with a reason, and every commit is counted. |
| **I'm new here** | Turns a public GitHub project into a short course, with lessons, links to the real code, quizzes and a question box. |
| **Inside a Jira task** | Explains what the task means, which files to read first, and what to be careful about. |
| **Rovo agent** | Ask the same things in chat. |
| **Your tone** | Friendly, very simple, professional, a story, funny, or described in your own words. |

### It does not invent reasons

AI likes to guess *why* a change was made. Here, a reason is shown only if the author really wrote those words. If nobody wrote one down, the app says so:

<p align="center"><img src="submission/gallery/3-no-reason.jpg" alt="A change whose reason reads: The authors did not write a reason that I could find" width="760"></p>

### See it in Jira

<table>
<tr>
<td width="50%"><img src="submission/gallery/2-catch-up.jpg" alt="Catch-up page: 11 changes by 3 people, every one accounted for"><p align="center"><b>Catch-up:</b> the story of your time away</p></td>
<td width="50%"><img src="submission/gallery/4-course.jpg" alt="A lesson that compares the shop's code to a kitchen"><p align="center"><b>Course:</b> lessons linked to real files</p></td>
</tr>
<tr>
<td><img src="submission/gallery/5-quiz.jpg" alt="A quiz question answered correctly"><p align="center"><b>Quiz:</b> check what you understood</p></td>
<td><img src="submission/gallery/6-jira-task.jpg" alt="The Catch Me Up panel on a Jira task"><p align="center"><b>Jira task:</b> what it means and where to start</p></td>
</tr>
<tr>
<td colspan="2" align="center"><img src="submission/gallery/7-rovo.jpg" alt="The Rovo agent explaining changes with source links" width="50%"><p align="center"><b>Rovo:</b> ask in chat, with source links</p></td>
</tr>
</table>

## Try it in 5 minutes

You need a Jira Cloud site where you can install apps. A free one works. You do not need an API key.

1. Open the **[setup guide](https://catch-me-up-api.onrender.com/guide)** and press **Install Catch Me Up**.
2. In Jira, open **Apps → Catch Me Up** and choose **I was away**.
3. Paste the sample project, `https://github.com/Kanishkp19/paper-lantern-shop`, and pick **7 to 20 December 2026**.
4. Go back and choose **I'm new here** with the same address.

The [sample shop](https://github.com/Kanishkp19/paper-lantern-shop), its people and its history are made up. Any public GitHub project within the [limits](#good-to-know) works too.

## How it works

```mermaid
flowchart LR
    subgraph Jira["Jira (Atlassian Forge)"]
        UI["Page and task panel<br/>Next.js"]
        Rovo["Rovo agent<br/>2 actions"]
    end
    UI -->|signed token| API["FastAPI service<br/>Python on Render"]
    Rovo -->|signed token| API
    API <--> DB[("PostgreSQL on Neon<br/>job queue and results")]
    API -->|download, never run| GH["Public GitHub repo"]
    API -->|write explanations| AI["Open models on Groq"]
```

**Ordinary code does the parts that must be exact. AI only writes the explanations.** For a catch-up:

```mermaid
flowchart LR
    A["Read every commit<br/>between two dates"] --> B["Set routine changes<br/>aside, with a reason"]
    B --> C["Group related work<br/>such as a shared Jira key"]
    C --> D["Rank by what<br/>affects you"]
    D --> E["AI explains<br/>the top 12 groups"]
    E --> F["Check quotes<br/>against the original"]
```

- **Noise:** lockfiles, formatting, routine dependency updates, and work that was added and then undone.
- **Ranking:** your own files, code connected to them, and changes to APIs, settings, security or data come first.
- **Checks:** a "why" must match the author's own text, and links must point to real files.
- **Scale:** in our tests on FastAPI's repository, all 8,229 commits were accounted for.

### Security

- Every request from Jira must carry a token signed by Atlassian. The server checks its signature, issuer, audience and expiry.
- Only `https://github.com/owner/project` addresses are accepted, and code from a project is never run.
- Text from a project is treated as data, not as instructions to the AI.
- You can open only the results you asked for. Rovo chats that do not identify the user share one identity per Jira site.

What is stored, and who receives it, is in the [privacy note](https://catch-me-up-api.onrender.com/privacy).

## Built with

| Part | Tools |
|---|---|
| Jira app | Atlassian Forge: Custom UI page, issue panel, Rovo agent, scheduled trigger |
| Screens | Next.js 16, React 19, TypeScript, Jira's design tokens (light and dark mode) |
| Service | Python, FastAPI, tree-sitter |
| Data | PostgreSQL on Neon, which also holds the job queue |
| AI | Open models on Groq |
| Hosting | Docker on Render |

## Project structure

```
backend/      Python service
  app/ingest/    downloads and reads a project
  app/changes/   noise, grouping, ranking and catch-ups
  app/teach/     courses, questions and Jira tasks
  app/ai/        the AI client and tones
  tests/
frontend/     Next.js screens shown inside Jira
forge-app/    Forge manifest
submission/   hackathon text, pictures and film source
```

## Run your own copy

You need Node.js 24, Python 3.12+, [uv](https://docs.astral.sh/uv/), Git, a PostgreSQL database, a [Groq](https://console.groq.com) key and an [Atlassian developer account](https://developer.atlassian.com/platform/forge/getting-started/).

**1. Register the Forge app.** This writes your own app ID into `forge-app/manifest.yml`.

```bash
cd forge-app
npx @forge/cli login
npx @forge/cli register "Catch Me Up"
```

**2. Start the service.**

```bash
cd backend
cp .env.example .env   # fill in FORGE_APP_ID, GROQ_API_KEY and DATABASE_URL
uv sync
uv run uvicorn app.main:app --reload
```

Jira must be able to reach the service over public HTTPS. [`render.yaml`](render.yaml) sets it up on Render's free plan. Then put your service's address in `remotes.baseUrl` in `forge-app/manifest.yml`.

**3. Build the screens and install the app.**

```bash
cd frontend
npm install
npm run forge          # builds the screens into forge-app/static/app
cd ../forge-app
npx @forge/cli deploy
npx @forge/cli install
```

**Run the checks**

```bash
cd backend && uv run pytest
cd frontend && npm run typecheck
```

Tests that need a database are skipped when `DATABASE_URL` is empty.

## Good to know

- Works with **public** GitHub projects up to 200 MB. It reads up to 3,000 files per project.
- Each person can start 25 new requests a day. Most results take one to two minutes.
- It runs on free services, so it can be slower when many people use it.
- AI can make mistakes. Explanations link to their source so you can check.

## What's next

- Private repositories
- Reading linked Jira tasks for more context
- A team view for whole departments of new joiners

## Licence

[MIT](LICENSE). You can use, change and share the code if you keep the copyright notice.

---

<div align="center">

Made by [Kanishk Pandey](https://github.com/Kanishkp19) for Codegeist 2026

[YouTube](https://youtu.be/oV9Wk_rxzyc) · [Devpost](https://devpost.com/software/catch-me-up-i75e80) · [Setup guide](https://catch-me-up-api.onrender.com/guide) · [Privacy](https://catch-me-up-api.onrender.com/privacy)

</div>
