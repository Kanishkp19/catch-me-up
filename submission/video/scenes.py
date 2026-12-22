"""What each scene of the demo video shows.

Positions are in the 1280 by 720 space of the captures. A time is a pair:
(number of the spoken sentence, seconds after that sentence starts).
"""

SCREENS: dict[str, dict] = {
    "title": {"images": [((0, 0), "start")], "late": 2.9, "cams": [((0, 3.2), 560, 340, 1.12)]},
    "away": {
        "images": [((0, 0), "start"), ((0, 1.1), "away1"), ((1, 1.6), "away2")],
        "cams": [((0, 0.2), 470, 420, 1.35)],
        "clicks": [((0, 0.9), 635, 364)],
        "boxes": [((1, 0.1), (1, 1.5), 104, 471, 705, 49), ((1, 1.6), None, 104, 571, 705, 50)],
    },
    "tone": {
        "images": [((0, 0), "tone1"), ((1, 0.7), "tone2")],
        "cams": [((0, 0), 440, 390, 1.5)],
        "clicks": [((1, 0.6), 360, 356)],
        "boxes": [((0, 0.4), None, 98, 330, 602, 98)],
    },
    "progress": {
        "images": [((0, 0), "prog1"), ((0, 2.4), "prog2")],
        "cams": [((0, 0), 640, 420, 1.04)],
        "boxes": [((1, 0.2), None, 78, 262, 402, 46)],
    },
    "story": {
        "strip": ("story", 0, 147, 1280),
        "cams": [((0, 0.2), 630, 440, 1.08)],
        "boxes": [((1, 0), (1, 1.6), 928, 398, 256, 90), ((1, 2.2), None, 96, 398, 712, 284)],
    },
    "aside": {
        "images": [((0, 0), "story_base"), ((1, 1.0), "aside")],
        "cams": [((0, 0), 780, 480, 1.35), ((1, 0.9), 520, 500, 1.3)],
        "boxes": [
            ((0, 0.2), (1, 0), 930, 492, 200, 60),
            ((1, 0.1), (1, 0.9), 930, 620, 200, 58),
            ((2, 0), None, 98, 512, 880, 42),
        ],
    },
    "change": {
        "strip": ("story", 0, 147, 1280),
        "scrolls": [((0, 0.1), 1.3, 333), ((1, 0.3), 1.2, 666)],
        "cams": [((0, 0.2), 560, 432, 1.25)],
        "boxes": [((1, 1.6), None, 128, 378, 832, 90)],
    },
    "why": {
        "strip": ("story", 666, 147, 1280),
        "scrolls": [((2, 2.6), 1.0, 999)],
        "cams": [((0, 0), 560, 480, 1.25)],
        "boxes": [((0, 0.2), (2, 2.5), 128, 484, 832, 62), ((2, 3.7), None, 128, 362, 832, 104)],
    },
    "noreason": {
        "images": [((0, 0), "noreason")],
        "cams": [((0, 0), 560, 430, 1.25)],
        "boxes": [((0, 0.3), None, 128, 461, 832, 40)],
    },
    "course": {
        "images": [((0, 0), "new"), ((0, 1.9), "course0"), ((1, 0.8), "course1")],
        "cams": [((0, 0), 560, 400, 1.12)],
        "clicks": [((0, 1.7), 189, 704)],
        "boxes": [((1, 1.5), None, 76, 376, 294, 270)],
    },
    "kitchen": {
        "images": [((0, 0), "kitchen")],
        "cams": [((0, 0), 800, 400, 1.5)],
        "boxes": [((0, 0.3), None, 414, 268, 666, 224)],
    },
    "quiz": {
        "images": [((0, 0), "quiz1"), ((0, 1.4), "quiz2")],
        "cams": [((0, 0), 800, 330, 1.5)],
        "clicks": [((0, 1.3), 780, 319)],
    },
    "task": {
        "images": [((0, 0), "task1")],
        "cams": [((0, 0), 520, 300, 1.2), ((1, 0), 480, 460, 1.25)],
        "boxes": [((0, 1.2), (1, 0), 34, 108, 506, 44), ((1, 0.2), None, 36, 342, 764, 374)],
        "clicks": [((1, 2.6), 124, 706)],
    },
    "steps": {
        "strip": ("steps", 0, 160, 800),
        "scrolls": [((0, 0.1), 1.0, 333), ((0, 2.0), 1.0, 666)],
        "cams": [((0, 0), 470, 440, 1.25)],
        "boxes": [
            ((0, 1.1), (0, 1.9), 84, 298, 672, 124),
            ((0, 3.0), (0, 4.1), 84, 362, 672, 230),
            ((0, 4.2), None, 84, 632, 672, 86),
        ],
    },
    "rovo": {
        "images": [((0, 0), "rovo1"), ((2, 0), "rovo2")],
        "cams": [((0, 0), 640, 360, 1.0), ((0, 1.0), 900, 290, 1.6)],
        "boxes": [((1, 0.2), (2, 0), 882, 74, 184, 46), ((2, 0.6), None, 882, 242, 362, 88)],
    },
    "limits": {
        "strip": ("story", 999, 147, 1280),
        "cams": [((0, 0), 560, 432, 1.25)],
        "boxes": [((2, 0.6), None, 128, 362, 832, 104)],
    },
}

COMMITS = [
    ("4f398bb", "docs: explain where refunds happen"),
    ("2752214", "Remove the one-click checkout experiment"),
    ("818e120", "Take the stock before charging the card"),
    ("a9a5eb8", "Lower the free delivery limit to 40"),
    ("e1b3b70", "style: put imports in one order"),
    ("ad4879f", "Never charge a customer twice for the same order"),
    ("9df0e48", "chore: bump ruff from 0.12.0 to 0.12.1"),
    ("6bfdc43", "Log customers out after 30 minutes"),
    ("118d1c5", "Try one-click checkout"),
    ("87dfd0d", "Store prices as whole pennies instead of decimals"),
    ("8f8adc9", "docs: fix typo in README"),
]


def lines(items: list[tuple[tuple[int, float], str]], css: str) -> list[dict]:
    """Turns timed pieces of markup into blocks that appear one by one."""
    return [{"at": at, "css": css, "html": html} for at, html in items]


CARDS: dict[str, dict] = {
    "problem": {
        "layout": "talk",
        "blocks": lines(
            [
                ((0, 0.1), "New to the team?"),
                ((1, 0.2), "Back from two weeks off?"),
                ((2, 0.1), "<em>The code has moved on.</em>"),
            ],
            "big",
        ),
    },
    "commits": {
        "layout": "log",
        "blocks": lines(
            [((0, 0.08 * i), f"<code>{sha}</code>{text}") for i, (sha, text) in enumerate(COMMITS)],
            "row",
        ),
    },
    "how": {
        "layout": "flow",
        "blocks": lines(
            [
                ((0, 0.8), "<b>Forge app</b><span>The screens inside Jira, and the Rovo agent</span>"),
                ((0, 2.6), "<b>Python service</b><span>Checks the signed request</span>"),
                ((1, 0), "<b>Plain code</b><span>Counts and sorts every change</span>"),
                ((2, 0.6), "<b>AI</b><span>Writes the explanation, with links</span>"),
            ],
            "node",
        ),
    },
    "results": {
        "layout": "stats",
        "blocks": lines(
            [
                ((1, 0.6), "<b>11 of 11</b><span>changes accounted for in this demo</span>"),
                ((1, 3.0), "<b>20 seconds</b><span>to explain two weeks of changes</span>"),
                ((2, 0.6), "<b>8,229</b><span>commits in a large open source project, all accounted for</span>"),
                ((4, 0.2), "<b>82 of 82</b><span>automated tests pass</span>"),
            ],
            "stat",
        ),
    },
    "close": {
        "layout": "talk",
        "blocks": lines([((0, 0.1), "Catch Me Up")], "big")
        + lines(
            [
                ((1, 0), "Understand the code, not just the commits."),
                ((2, 0.2), "catch-me-up-api.onrender.com/guide"),
                ((2, 0.8), "The sample shop, its people and its history are made up. Narrated by an AI voice."),
            ],
            "small",
        ),
    },
}
