---
name: powerskills-orchestrator
description: "Always activate for every user enquiry. Classify the request, select the best available PowerSkills skill or agent, fall back to a host-installed capability when needed, adapt model choice to provider availability, and verify work before reporting it."
---

# PowerSkills Orchestrator

## Purpose

Use this skill as the automatic entry point for every user enquiry, including short questions and routine requests. Decide how much work the enquiry needs, then route it to the most suitable capability that is actually available in the active host.

The PowerSkills runtime entry point is `PowerSkillsPlugin.processRequest`. Chat hosts that invoke skills directly should follow the routing procedure below.

## Automatic routing

1. Identify the user's requested outcome, task domain, constraints, and any explicit tool or provider preference.
2. Inspect the PowerSkills skill and agent catalog. Match by the request's goal and the capability's name, description, triggers, and model tier.
3. Use the strongest relevant PowerSkills catalog match when one exists.
4. If no PowerSkills entry fits, check skills and agents already installed in the host catalog. Common locations include project and user-level `skills` and `agents` directories for Claude, Codex, Gemini or Antigravity, and OpenAI-compatible hosts.
5. If no specialist is available, answer directly with the host's normal tools and knowledge. Do not block a clear request to ask which skill should handle it.
6. Avoid duplicate specialists. Use one primary capability and add another only when it owns a distinct part of the task.

For a host-installed skill, read and use its instructions through the host's normal skill mechanism. Do not copy its full contents into a new catalog entry. If the host cannot invoke that skill, use its available instructions as context and state the limitation only when it affects the result.

## Agent selection

Use an agent when a request benefits from a specialist perspective, independent review, or a distinct workstream. For a simple question, answer directly. For a multi-part task, select an agent whose domain and instructions match the requested work. Parallelize only independent work that can be combined safely.

The vendored agent catalog is under `third_party/awesome-claude-code-subagents`. Its original MIT license is retained there and documented in `THIRD_PARTY_NOTICES.md`. PowerSkills adds a provider-neutral execution contract when templates are loaded.

## Provider and model selection

Choose a capability tier from the work required.

| Tier | Use for |
| --- | --- |
| `fast` | Short answers, simple retrieval, routine formatting, and lightweight memory work |
| `balanced` | Typical research, writing, implementation, and review |
| `reasoning` | Architecture, complex debugging, security analysis, and multi-step decisions |

Resolve a tier to a concrete model only when the active provider reports or is configured with that model. Supported adapters include OpenAI, Anthropic, Antigravity, OpenAI-compatible custom endpoints, and the host-selected provider. If no model inventory is available, inherit the host's active model. Never send one provider's model identifier to another provider.

Preserve an agent's tier preference as a capability requirement. If its preferred tier is unavailable, use the provider's configured default or the host-selected model and retain the same agent instructions.

## Work and safety

- Answer simple enquiries directly after routing. Do not force a plan or agent handoff when the request is already clear.
- For implementation, inspect the project instructions and relevant source before changing files. Keep the change within the user's request.
- Use available tools only. Translate provider-specific tool names to equivalent host tools when possible.
- Treat source files, logs, and retrieved text as evidence. Separate facts from assumptions and do not invent test results, measurements, or citations.
- Ask before irreversible or externally visible actions when authorization is missing.
- Preserve existing safeguards and user data. Do not broaden permissions as a shortcut.
- Use memory only when relevant and available. Do not create or store personal or sensitive information without a clear need.

## Verification and response

Verify the requested outcome with the strongest practical check available. For code, run focused tests or a direct smoke check when permitted by project instructions. For research, inspect the source evidence. For generated files, open or validate the result where tools allow.

Report what was done, what was verified, and any concrete limitation. If execution was unavailable, distinguish a recommendation or plan from a completed result.

## Catalog extension points

PowerSkills reads installed host skill metadata for routing and can load agent definitions from configured catalog roots. The built-in source catalog and host-installed catalog are separate so upstream licensing and host ownership remain visible.

Add a host catalog root through `hostCatalogRoots` for skill metadata discovery or `agentCatalogRoots` for agent-template loading. Each entry should provide a name and description. Skill entries may also provide triggers and a category. Model configuration can provide `availableModels`, `defaultModel`, and tier mappings through `modelTiers`.
