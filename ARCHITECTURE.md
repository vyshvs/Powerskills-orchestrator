# PowerSkills architecture

## Request flow

`PowerSkillsPlugin.processRequest` handles a slash command through `CommandDispatcher`. Other enquiries pass through `OrchestrationGates`. Gate 0 prepares available memory and budget state. Gate 1 classifies the task and ranks runtime capabilities. Gate 2 aligns a role and rubric. Gate 3 uses the selected bundled skill or general fallback to prepare a plan.

The host orchestrator skill supplies the same policy for direct host chat. It is intended to activate for every enquiry. Simple requests can be answered directly by the host without unnecessary agent delegation. Plans that use host-installed skills or agents retain the source and selected capability metadata.

## Capability catalogs

### PowerSkills capabilities

`core/powerskills/skill-registry.js` loads executable skill modules. Each skill can declare a name, description, category, triggers, priority, and model tier. `core/powerskills/agent-template-manager.js` loads local agents, trading agents, and the vendored specialist definitions.

The upstream catalog is stored under `third_party/awesome-claude-code-subagents`, with its original MIT license intact. PowerSkills adds an execution contract at template instantiation. It does not erase upstream notices or attribution.

### Host-installed capabilities

`core/powerskills/host-capability-catalog.js` discovers metadata in common project and user-level `skills` and `agents` directories for Claude, Codex, Gemini or Antigravity, and compatible hosts. Additional roots can be passed using `hostCatalogRoots` and `agentCatalogRoots`.

The host catalog keeps installed capabilities separate from PowerSkills-owned capabilities. It reads only metadata to rank candidates. Full skill instructions are read after a host skill is selected.

## Task routing

`core/powerskills/task-router.js` classifies enquiries across memory, debugging, security, architecture, research, frontend, presentations, documents, data, engineering, writing, scheduling, and general work.

Candidate scoring uses exact trigger phrases, capability names, descriptions, categories, and task-specific matches. Weak matches are discarded. The router chooses up to three skill or agent recommendations and identifies their source. Gate 3 executes one local primary skill. Host skill instructions are carried in plan routing metadata for host execution.

## Provider model resolution

Model preferences are the provider-neutral tiers `fast`, `balanced`, and `reasoning`. `core/platform-adapter.js` accepts OpenAI, Anthropic or the `claude` alias, Antigravity, and OpenAI-compatible custom endpoints. It resolves a tier only from configured model mappings or a configured default.

If no provider model is configured, templates use `inherit` so the active host model can be used. The catalog's `haiku`, `sonnet`, and `opus` aliases are converted to capability tiers. They are not transmitted as cross-provider model identifiers.

## Execution and memory

`SubAgentOrchestrator` manages agent lifecycle, task records, bounded concurrency, and platform-specific result envelopes. `AgentTemplateManager` attaches a provider-neutral execution contract when it instantiates an agent.

The memory agent is on demand. It does not capture every conversation. Memory operations remain available through the plugin API and are used when relevant to the current request.

## Verification boundary

`VerificationLoop` and the orchestration gates provide workflow-level checks. The JavaScript unit and routing suites verify catalog loading, provider resolution, HTTP transport, and orchestration behavior.

`PlatformAdapter` sends explicit provider requests through Node's HTTP or HTTPS transport. Discovery and routing do not make paid model calls. Host integrations may also invoke a selected capability through the host's own provider connection.
