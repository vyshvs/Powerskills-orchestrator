# Agent catalog

PowerSkills routes requests across the local agent templates and the licensed catalog under `third_party/awesome-claude-code-subagents`. The catalog currently contributes 172 specialist definitions across ten broad domains. The bundled definitions retain their upstream license in that directory.

## How routing works

The orchestrator ranks relevant agents by task intent, descriptions, capabilities, and installed catalog metadata. A specialist is used when it adds value. Short questions are answered directly. When the local catalog has no fit, PowerSkills can inspect host-installed agents through configured catalog roots.

## Model selection

Agent frontmatter uses `model: inherit` and a capability tier such as `fast`, `balanced`, or `reasoning`. The runtime selects a concrete model only from the active provider's configured model inventory. If no inventory is available, the host's current model is inherited.

## Memory agent

`memory-writer.md` handles requested memory work and relevant continuity lookups. It does not capture every conversation by default. `memory-writer.json` describes the same on-demand behavior for compatible hosts.

## Extending the catalog

Place an agent Markdown file in an agent catalog directory or configure `agentCatalogRoots`. A definition should provide a kebab-case `name`, a useful `description`, and a body with task-specific instructions. Optional `model` aliases are converted into a capability tier by the runtime. The active provider determines the final model.
