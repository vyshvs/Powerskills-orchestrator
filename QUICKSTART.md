# Quick start

## Install

Install the PowerSkills plugin through the host's plugin manager or clone this repository into the host's supported plugin location. The automatic entry skill is `skills/powerskills-orchestrator/SKILL.md`.

## Automatic use

The orchestrator skill activates for every enquiry. It checks the PowerSkills catalog first, then available host-installed skills and agents, and answers directly when a specialist is unnecessary.

## Use the JavaScript API

```js
const PowerSkillsPlugin = require('./index');

const plugin = new PowerSkillsPlugin();
await plugin.initPromise;

const recommendation = await plugin.getSkillRecommendations('Review this API schema');
console.log(recommendation.skills, recommendation.agents, recommendation.model);

const result = await plugin.processRequest('Review this API schema');
console.log(result.status, result.plan.routing);
```

`processRequest` routes and prepares the plan. Complex plans can be continued through `executeApprovedPlan` with the returned plan object.

## Configure model availability

Model preferences use the tiers `fast`, `balanced`, and `reasoning`. Configure actual model identifiers only when you know they are available for your provider.

```js
const plugin = new PowerSkillsPlugin({
  provider: 'anthropic',
  platforms: {
    anthropic: {
      enabled: true,
      apiKey: process.env.ANTHROPIC_API_KEY,
      availableModels: ['your-fast-model', 'your-standard-model', 'your-reasoning-model'],
      modelTiers: {
        fast: 'your-fast-model',
        balanced: 'your-standard-model',
        reasoning: 'your-reasoning-model'
      }
    }
  }
});
```

When no provider inventory is configured, the host's selected model is inherited. OpenAI, Anthropic, Antigravity, OpenAI-compatible custom endpoints, and host-managed providers use the same tier policy.

## Discover host capabilities

PowerSkills checks common project and user-level skill and agent directories. Add custom locations with `hostCatalogRoots` or `agentCatalogRoots`:

```js
const plugin = new PowerSkillsPlugin({
  hostCatalogRoots: ['D:/my-project/skills', 'D:/shared/agent-catalog'],
  agentCatalogRoots: ['D:/shared/agent-catalog']
});
```

The catalog reads skill and agent metadata for routing. It reads a matched host skill's full instructions only when that skill is selected.

## Explore capabilities

```js
console.log(plugin.listAvailableSkills());
console.log(plugin.listAgentTemplates());
console.log(plugin.getPlatformStatus());
```

The vendored specialist catalog is under `third_party/awesome-claude-code-subagents`. Its MIT license is retained. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

## Checks

```powershell
npm test
```

Explicit requests through `plugin.callPlatform(...)` use the built-in HTTP transport. Configure the provider base URL, credentials, and available models first. Skill discovery itself makes no model API call, and host plugins can execute selected skills through their own provider integration.
