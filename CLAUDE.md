# Experiments

Monorepo of independent AI experiments. See `README.md` for the list and how
each one runs. Every experiment keeps its own README next to its code.

## TypeSafe skill

The `typesafe` plugin (skill `typesafe-ai`, marketplace `typesafe-ai/skills`)
is enabled for this project via `.claude/settings.json`. Use the `typesafe-ai`
skill whenever a feature needs an AI judgment that code will consume directly:
routing, ranking, scoring, extraction, verification, or gating. Read the live
docs it points at (`https://docs.typesafe.ai/llms.txt`) before writing an
integration; do not invent SDK or API details from memory.

Manual install, if the plugin is missing from a session:

```bash
claude plugin marketplace add typesafe-ai/skills
claude plugin install typesafe@typesafe-ai
```
