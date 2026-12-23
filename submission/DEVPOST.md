# Devpost text (copy each part into the matching box)

**Project name:** Catch Me Up

**Tagline:** Back from leave or new to the team? Catch Me Up explains a codebase inside Jira: what changed, why, and what it means for you, in the tone you choose, with links to the source.

**Category:** Apps for Software Teams

**Bonus prize:** Best Agents

**Install link:** use the Install button on https://catch-me-up-api.onrender.com/guide (or copy the link from the developer console)

**Setup guide:** https://catch-me-up-api.onrender.com/guide

**Sample project:** https://github.com/Kanishkp19/paper-lantern-shop

**Pictures:** `submission/gallery` (start with `1-cover.jpg`)

**Video:** https://youtu.be/oV9Wk_rxzyc

---

## Inspiration
Joining a project is slow. Coming back from leave is almost as bad: the code has moved on, and the people who know why are busy. Commit lists say what changed, but rarely in words a tired human can use. We wanted something that explains it the way a patient colleague would.

It is also a common problem. In [Atlassian's 2025 survey](https://www.atlassian.com/blog/developer/developer-experience-report-2025), half of developers said they lose 10 or more hours a week, and finding information was the top time waster. In [Stack Overflow's 2024 survey](https://survey.stackoverflow.co/2024/professional-developers), 61% spent more than 30 minutes a day searching for answers. In our sample project, the app explained two weeks of changes in 20 seconds, as a text that takes about five minutes to read.

## What it does
- **I'm new here:** reads a public GitHub project and turns it into a short course, with lessons, links to the real code, quizzes and a question box.
- **I was away:** reads every change between two dates. It explains the important ones: what changed, how it worked before, why, and what it means for you. Routine changes are set aside with a reason, and every commit is counted.
- **Inside a Jira task:** explains what the task means, which files to read first, and what to be careful about.
- **Rovo agent:** ask the same things in chat.
- **Your tone:** friendly, very simple, professional, a story, funny, or described in your own words.

If nobody wrote down why a change was made, the app says so. It does not invent a reason.

## How we built it
The app is built on Atlassian Forge: a Jira page, an issue panel, a Rovo agent with two actions, and a scheduled trigger. The screens are Next.js, shown with Forge Custom UI, and use Jira's own design tokens, so light and dark mode match.

Forge calls a Python (FastAPI) service, which checks Forge's signed token on every request. Ordinary code does the counting, grouping and ranking: it reads the Git history, works out which files depend on each other, joins changes that share a Jira key, and spots work that was added and then undone. AI (open models on Groq) only writes the explanations. The app then checks them: links must point to real files, and a reason is shown only if the author really wrote those words.

## Challenges we ran into
- **Honest reasons.** AI likes to guess why. We make it quote the author, then check the quote against the original text.
- **Large projects.** The free AI allowance is small, so changes are ranked first and only the top ones are explained in full. In our tests, all 8,229 commits in one large project were accounted for.
- **Quizzes.** We found the AI sometimes marked the wrong option as correct by miscounting. It now writes out the right answer, and our code places it.

## Accomplishments that we're proud of
When nobody wrote down a reason, the app says that plainly instead of guessing. It also notices when an experiment was added and removed while you were away.

## What we learned
AI is most useful when ordinary code does the parts that must be exact. The hard part was not writing text, but deciding what a person really needs to read.

## What's next
Private repositories, reading the linked Jira tasks for more context, and a team view for whole departments of new joiners.

## Built with
atlassian-forge, jira, rovo, next.js, react, typescript, python, fastapi, postgresql, neon, render, groq, tree-sitter, three.js

---

## How to test it (for the judges)
1. Open the setup guide and press Install. Choose a Jira Cloud site.
2. In Jira, open Apps > Catch Me Up.
3. Choose "I was away", paste the sample project's address, and pick 7 to 20 December 2026.
4. Go back, choose "I'm new here" with the same address.

No account or API key is needed. In our tests, results took under two minutes. The sample shop's people and history are made up and labelled as sample data.

---

## Additional info page
**App ID:** ari:cloud:ecosystem::app/f93345e2-8d82-4c0c-9280-3b5a33369ddd

**Start date:** 22 December 2026. **New project:** yes

**Installation link:** https://developer.atlassian.com/console/install/f93345e2-8d82-4c0c-9280-3b5a33369ddd?signature=AYABeIJPDSCfJOt0NN7Kp8HocvQAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucB2YKVmKwjG%2BFGpQxjcz6mVgAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDAzeP9pzST5r7mm%2FRgIBEIA7l1WgmN%2FoOgtV%2BLOYt7aAVippcrcRPO23rYMQddyI3fOLi%2Fv4dQZAaVi0wSVHiytxOzhfcAUDwUMahXYAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgH1iZg5t7qtk7ILwF3nZCz2AAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMa9RduWvOxY%2BKJEifAgEQgDviaZhYicx2TXfI6%2FY%2FObM9a6QqW4NGK6RzOcU704nXwiIIlWRSwIgcA%2F444iMbDBi4L5%2FXfM3wDfuSbAAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAbZ8zGERrBG8fAELUwd1s0EAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAy0OsxFSI4IL2qEzjUCARCAOwsqHNO81HLAJU9kCCXoTiIWyLj56PybTj5%2FhP9v77nVg2jHtmpAcUsCHDYlCh%2FygKOVUiwdYtMOu4tiAgAAAAAMAAAQAAAAAAAAAAAAAAAAAMiGsh%2FhrWGXe%2FIzmnRkSNj%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADKsD5srj%2FIVkkRK%2BdTOnuWLfGuOjW4wjGaONFgw5lwXmq59alIilCU8naFxAt9v62gF%2B11o3%2FAr1X9ibi3EmlV4Fm0%3D&product=jira
