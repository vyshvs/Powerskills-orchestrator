# PowerSkills Universal Orchestrator

PowerSkills routes each enquiry to the best available bundled skill or specialist agent. If the plugin catalog has no suitable capability, it can discover a matching skill or agent already installed in the host. Model choice follows the active provider's configured availability.

## What changed in 3.6.0

- The orchestrator skill is the automatic entry point for every enquiry.
- Routing ranks real catalog entries instead of relying on task names that may not exist.
- Host-installed skills and agents can be discovered from common Claude, Codex, Gemini or Antigravity, and OpenAI-compatible catalog locations.
- Agent model preferences use `fast`, `balanced`, or `reasoning` tiers. A provider-specific model is selected only when it is configured as available.
- The VoltAgent specialist catalog is included under `third_party/awesome-claude-code-subagents`. Its original MIT license is preserved, and PowerSkills adds a provider-neutral execution contract at runtime. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
- Memory work is on demand and scoped to relevant or user-requested context.

## Automatic routing

`skills/powerskills-orchestrator/SKILL.md` is written to activate for every user enquiry. It classifies the request, looks for a PowerSkills match, then checks installed host capabilities, and otherwise answers directly. Simple questions do not require a plan or agent handoff.

The JavaScript API routes every non-command request through the same catalog logic:

```js
const PowerSkillsPlugin = require('./index');

const plugin = new PowerSkillsPlugin();
await plugin.initPromise;

const route = await plugin.getSkillRecommendations('Design an API pagination strategy');
console.log(route);

const result = await plugin.processRequest('Design an API pagination strategy');
console.log(result.status, result.gates.gate1.skills, result.plan.routing);
```

`getSkillRecommendations` returns the task type, selected skill names, skill source, recommended agents, model tier, and the provider/model resolution. `processRequest` runs the routing and planning gates. Complex plans can be continued with `executeApprovedPlan`.

## Provider and model configuration

Supported provider names are `openai`, `anthropic` or its `claude` alias, `antigravity`, `custom` for OpenAI-compatible endpoints, and `host` for the active host-managed provider.

Configure model availability when using the adapter:

```js
const plugin = new PowerSkillsPlugin({
  provider: 'openai',
  platforms: {
    openai: {
      enabled: true,
      apiKey: process.env.OPENAI_API_KEY,
      availableModels: ['fast-model-id', 'balanced-model-id', 'reasoning-model-id'],
      modelTiers: {
        fast: 'fast-model-id',
        balanced: 'balanced-model-id',
        reasoning: 'reasoning-model-id'
      },
      defaultModel: 'balanced-model-id'
    }
  }
});
```

Use actual model identifiers available to your account. PowerSkills does not ship a stale provider-wide model list. Without a configured model inventory, it inherits the host's active model.

## Installed capability discovery

The host catalog reads metadata from common project and user-level `skills` and `agents` locations. It retains names, descriptions, trigger phrases, model tiers, and source paths. Full host instructions are read only when a matching host capability is selected.

Custom locations can be provided through `hostCatalogRoots` for skill discovery and `agentCatalogRoots` for agent definitions. The catalog accepts Markdown files with a YAML frontmatter block. Skills usually use a `SKILL.md` file inside a named directory.

## Agent catalog

The vendored VoltAgent catalog contains 172 agent definitions across ten categories at the pinned upstream revision. Agent definitions retain the source catalog's license. PowerSkills resolves their `haiku`, `sonnet`, or `opus` preferences to provider-neutral tiers rather than sending those aliases to another provider.

Each loaded agent also receives a PowerSkills operating contract that requires available host tools, evidence-based reporting, privacy, and verification. Local and host-installed catalogs remain separate so attribution and ownership are visible.

## API surface

```js
const plugin = new PowerSkillsPlugin({ platforms: {} });
await plugin.initPromise;

const recommendations = await plugin.getSkillRecommendations('Review this API schema');
const availableSkills = plugin.listAvailableSkills();
const agentTemplates = plugin.listAgentTemplates();
const platformStatus = plugin.getPlatformStatus();
```

The plugin also exposes memory, workflow, agent, trading, backtesting, and market-data APIs through `plugin.getAPI()`.

## Development checks

```powershell
npm test
```

The test command validates plugin metadata and runs the repository's Node-based behavior checks.

## Provider transport

Explicit `plugin.callPlatform(...)` requests use the built-in HTTP transport. Provider URL, API key, default model, available models, tier mapping, and request timeout are configured per provider. The plugin does not make model requests during skill discovery or ordinary routing. Hosts may continue to invoke selected skills through their own provider integration.
