# Documentation

Start with the [README](../README.md) for what `fluid-design` does and how to install it. The
runtime method lives in the skill itself: [`SKILL.md`](../skills/fluid-design/SKILL.md) and its
[`references/`](../skills/fluid-design/references/). The documents here are for people.

## For users

| Document | Purpose |
|---|---|
| [Installation](installation.md) | The three channels (agent skill, npm, standalone binary), prerequisites, pinning, upgrading (including from 2.x), uninstall |
| [Usage](usage.md) | The by-hand guide: `fluid init`, entering the design's sizes, using the tokens per styling, one-screen sections, `explain`, changing the setup, `check`, `audit` and `verify`, browser support |
| [Recipes](recipes.md) | Common tasks with a prompt and the commands: a Figma frame, a one-screen hero, a pinned scene that fits, Figma variables, growth to full HD, a tablet frame, old iPads, browser zoom, a component system, a site without Node, CI, a stale stylesheet, upgrading from 2.x |

## For maintainers

| Document | Purpose |
|---|---|
| [CLI internals](cli-internals.md) | How the `fluid` CLI's source, the dev scripts and the test suites fit together |
| [CONTRIBUTING](../CONTRIBUTING.md) | Validation commands and the release flow |
| [AGENTS](../AGENTS.md) | Repository layout, ownership boundary and invariants |

### Design records (`designs/`)

| Document | Purpose |
|---|---|
| [fluid-design 3](designs/v3.md) | The 3.0 redesign: what v2 got wrong, the measurements, each decision and its reason, what was kept and removed |
| [Distribution](designs/DISTRIBUTION.md) | Why the CLI ships as a skill folder, an npm package and standalone binaries, and how each is built |
| [Fix plan, Sep 2026](designs/FIX-PLAN-2026-09.md) | The v2 fix and refactor plan and its outcomes (historical) |
| [Review, Sep 2026](designs/REVIEW-2026-09.md) | The review of the fluid system that led to v2 (historical) |
| [Review evidence](designs/review-2026-09/) | The review's raw material: [prior art](designs/review-2026-09/prior-art.md), [browser support and performance](designs/review-2026-09/support-perf.md), and the zoom and performance probe scripts |

### Research (`research/`)

| Document | Purpose |
|---|---|
| [Zoom measurements](research/zoom-measurements.md) | The real-browser zoom measurements behind the zoom runtime's detection (still current in v3) |

Design records keep their historical paths and wording: the 2026-09 records and Distribution
describe v2 (its units, settings and commands); the current layout is in [AGENTS.md](../AGENTS.md)
and the current model in [designs/v3.md](designs/v3.md).

Add a document here only when the README and the runtime router are not enough, and link to one
source of truth rather than restating it. Write a design record for a decision future contributors
need to understand; routine fixes do not need one.
