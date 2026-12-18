# Evaluation fixtures

Four layers, each answering one question about `skills/fluid-design`, so a regression points at
the part that broke: the description, the routing, the method, or a compression pass.

| Layer | Question | What the cases exercise here |
|---|---|---|
| `activation/` | Should the skill trigger? | 11 should-trigger prompts, most never saying "fluid" (a 1680 Figma frame on every laptop, a hero below the fold on a short window, iOS `100vh`, headings at 16px on an old iPad, type too big on a 1400 laptop, a headline growing on 2560, DTCG variables, a pinned stage on a short laptop, text that ignores browser zoom) plus two explicit `$fluid-design` calls; 7 near misses owned by neighbours (scroll reveals and a scrubbed image sequence, which belong to scroll-animation; a dark mode; a Button component; a stacking bug; meta tags; a route handler). |
| `traversal/` | Did the skill read the smallest sufficient reference set? | 13 cases. Each names `expected_references` (paths under `skills/fluid-design/`, derived from SKILL.md's two route tables and each reference's *Read when* / *Skip when*) and `forbidden_references` whose reading would signal a routing miss: another framework's stack file, `migration.md` on a new project, `fit.md` when nothing is one screen. |
| `output/` | Did the work satisfy the contract? | Six end-to-end cases: a new Next + Tailwind site, Astro + Sass with a tablet frame and `growUntil`, CSS that collapses in old Safari, a pinned scene that must fit, a v2 project to migrate, browser-zoom compensation in Astro with CSP. Each has `assertions` for a reviewer and scripted `checks`. |
| `compression-ablation/` | Does a shorter SKILL.md keep quality relative to the current one and a no-skill baseline? | Four prompts that each hinge on one load-bearing instruction (`load_bearing_instruction`): a newer unit inside `@supports` after a plain value; `data-fluid-fit` on sections, never on the page; never hand-editing the generated folder; `min-h-fluid-screen` alone in Tailwind. |

`scripts/check-sync` (through `scripts/lint-skill`) validates every layer: each file is a
non-empty JSON array with no placeholders, activation has both trigger values, and every traversal
path exists in the pack. Update a traversal case whenever a reference is renamed or a route moves.

## Running the output layer

`output/cases.json` is the fixture: `id`, `prompt`, `expected_output`, `assertions`, `checks` and
`source`. `output/evals.json` holds the same six cases in the skill-creator format, which a
skill-creator run consumes.

The scripted grader runs every case's `checks`:

```bash
node evals/output/grade.mjs <workspace>/iteration-N
```

It expects each `eval-<n>-<id>/with_skill` run to hold `project/` (the project after the run). The
check kinds are `fluid-check` and `fluid-audit` (run with the pack's own `bin/fluid`, exit 0
required), `file-match` / `file-not-match` (a regex against the first existing path of `a|b`) and
`tree-match` / `tree-not-match` (a regex against every source file under a folder). It writes
`grading.json` next to each run. The `assertions` that need judgement, such as whether a reason was
given, stay with a reviewer.
