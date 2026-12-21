# Automatic request routing

PowerSkills uses `skills/powerskills-orchestrator/SKILL.md` as the automatic entry point. The plugin routes enquiries by task intent and available capability, then selects an agent when specialist work is useful.

## Memory behavior

The memory agent is available for explicit memory work and relevant continuity lookups. It does not record every user message or response in the background. A memory write should be scoped, useful later, and free of secrets or unnecessary personal information.

## Catalog behavior

PowerSkills checks its bundled catalog first. If no suitable capability is available, it can inspect metadata from host-installed skill and agent catalogs. Full host instructions are read only after a matching entry is selected.

## Provider behavior

Agent definitions specify a capability tier. The runtime maps that tier to a configured model available through the active provider. When availability cannot be determined, it inherits the host-selected model.

Supported provider modes include OpenAI, Anthropic, Antigravity, OpenAI-compatible custom endpoints, and host-managed inference. Provider-specific model identifiers are not shared across providers.
