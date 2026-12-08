# Vendored pstack

Cursor cloud agents load project skills from `.cursor/skills/**/SKILL.md` and project subagents from `.cursor/agents/*.md`. This tree is committed so every cloud agent on this repo gets pstack without an account plugin.

| | |
| --- | --- |
| Source | pstack plugin from the Cursor plugin cache (`cursor-public/pstack`), upstream https://github.com/backnotprop/pstack |
| Version | 0.15.51 (`plugin.json` of the cached plugin) |
| Vendored | 2026-12-08 |
| License | MIT, `.cursor/LICENSE` |

Layout matches the vendored copy in 13Smat/trenchnet:

| Path | Upstream path | Why it is here |
| --- | --- | --- |
| `.cursor/skills/<name>/` | `skills/<name>/` | Every skill, including `poteto-mode`, `how`, `architect`, `tdd`, `interrogate`, and all `principle-*` skills. |
| `.cursor/agents/` | `agents/` | `poteto-agent` and `comment-sicko`, the subagent types the skills spawn. |
| `.cursor/docs/` | `docs/` | Guide and harness notes. |
| `.cursor/README.md` | `README.md` | pstack README. |
| `.cursor/LICENSE` | `LICENSE` | MIT notice for this copy. |

The plugin's `automations/`, `assets/` and `plugin.json` are not vendored. `VENDOR.md` is the only file here that is not from upstream.

## Refresh

Copy `skills/`, `agents/`, `docs/`, `README.md` and `LICENSE` from a newer pstack release over these paths, then update the version above.
