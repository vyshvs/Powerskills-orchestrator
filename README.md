# PowerSkills Universal Orchestrator

> The right skill or specialist agent for every enquiry, using the models your environment actually has available.

PowerSkills automatically routes work across its bundled skills and agent catalog. When it cannot find a suitable match, it checks capabilities already installed in the host. Straightforward questions can go directly to an answer without unnecessary planning or delegation.

[Quick start](QUICKSTART.md) · [Architecture](ARCHITECTURE.md) · [Third-party notices](THIRD_PARTY_NOTICES.md)

## ✨ What you get

- **Automatic routing** across the bundled skill and specialist catalog.
- **Host-aware fallback** to matching skills and agents already installed in Claude Code, Codex, Gemini or Antigravity, and compatible environments.
- **Availability-aware model selection** with `fast`, `balanced`, and `reasoning` tiers mapped only to configured models.
- **A broad specialist catalog** with 172 agent definitions across ten categories, included under its original MIT license.
- **Useful safeguards** for verification, privacy, memory scope, and available host tools.

## 🧭 How routing works

1. PowerSkills classifies the enquiry and checks its own capability catalog.
2. If there is no suitable match, it checks the configured host skill and agent catalogs.
3. It selects a model tier using task complexity and the provider's configured model inventory.
4. It uses a general response path when a specialist is unnecessary.

The automatic entry skill is [`skills/powerskills-orchestrator/SKILL.md`](skills/powerskills-orchestrator/SKILL.md). Enable it through your host's supported plugin or skill installation process. See the [Quick start](QUICKSTART.md) for setup details.

## 🚀 Use the JavaScript API

```js
const PowerSkillsPlugin = require('./index');

const plugin = new PowerSkillsPlugin();
await plugin.initPromise;

const route = await plugin.getSkillRecommendations(
  'Design an API pagination strategy'
);
console.log(route.skills, route.agents, route.model);

const result = await plugin.processRequest(
  'Design an API pagination strategy'
);
console.log(result.status, result.gates.gate1.skills, result.plan.routing);
```

`getSkillRecommendations` returns the task type, selected skills, capability source, recommended agents, and model resolution. `processRequest` runs the routing and planning gates. Complex plans can continue through `executeApprovedPlan`.

## 🔌 Providers and model tiers

PowerSkills supports provider modes for OpenAI, Anthropic (including the `claude` alias), Antigravity, custom OpenAI-compatible endpoints, and a host-managed provider. Model preferences are translated to concrete identifiers only when they appear in that provider's configured inventory.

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

Use model identifiers available to your account. PowerSkills does not assume that a provider offers a particular model. If no inventory is configured, it inherits the host's active model.

## 🧩 Discover host capabilities

The host catalog reads skill and agent metadata from common project and user-level locations. You can add custom catalog roots when your environment stores capabilities elsewhere.

```js
const plugin = new PowerSkillsPlugin({
  hostCatalogRoots: ['D:/my-project/skills'],
  agentCatalogRoots: ['D:/shared/agent-catalog']
});
```

Skills usually live in a named directory with a `SKILL.md` file. Agent definitions can be Markdown files with YAML frontmatter. PowerSkills uses metadata for discovery and reads a matching host skill's full instructions only when that skill is selected.

## 🤝 Agent catalog and licensing

The [VoltAgent specialist catalog](third_party/awesome-claude-code-subagents) is included at a pinned upstream revision. Its original MIT license is preserved, and attribution details are in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

Agent model preferences are converted to provider-neutral tiers before runtime selection. The catalog stays separate from PowerSkills-owned and host-installed definitions so source and ownership remain clear.

## 🛠️ Explore the API

```js
const plugin = new PowerSkillsPlugin({ platforms: {} });
await plugin.initPromise;

const recommendations = await plugin.getSkillRecommendations('Review this API schema');
console.log(plugin.listAvailableSkills());
console.log(plugin.listAgentTemplates());
console.log(plugin.getPlatformStatus());
```

The plugin also exposes memory, workflow, agent, trading, backtesting, and market-data APIs through `plugin.getAPI()`.

## ✅ Run the checks

```powershell
npm test
```

The test command validates plugin metadata and runs the repository's Node-based behavior checks.

## Provider transport

Explicit `plugin.callPlatform(...)` requests use the built-in HTTP transport. Configure the provider endpoint, credentials, model availability, and timeout before sending requests. Skill discovery and ordinary routing do not make model API calls. Hosts can continue to run selected skills through their own provider integration.
