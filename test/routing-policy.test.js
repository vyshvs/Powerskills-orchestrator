const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const TaskRouter = require('../core/powerskills/task-router');
const AgentTemplateManager = require('../core/powerskills/agent-template-manager');
const HostCapabilityCatalog = require('../core/powerskills/host-capability-catalog');
const PlatformAdapter = require('../core/platform-adapter');
const SubAgentOrchestrator = require('../core/sub-agent-orchestrator');

function createPlugin(options = {}) {
  const skills = options.skills || [];
  return {
    config: options.config || {},
    memoryEngine: { log() {} },
    skillRegistry: { getAllSkills: () => skills },
    agentTemplateManager: {
      listTemplates: () => options.agents || [],
      getTemplate: (name) => (options.agentDetails || {})[name]
    },
    platformAdapter: options.platformAdapter || {
      getStatus: () => [],
      resolveModel: () => null
    }
  };
}

const tests = [
  {
    name: 'routes to the best matching skill from the available plugin catalog',
    run() {
      const router = new TaskRouter(createPlugin({ skills: [
        { name: 'api-design', description: 'Design APIs and pagination', category: 'engineering', triggers: ['api design', 'pagination'], priority: 8 },
        { name: 'article-writing', description: 'Write articles', category: 'writing', triggers: ['article'], priority: 5 }
      ] }));
      const result = router.getRecommendedSkills('Design an API pagination strategy');

      assert.strictEqual(result.skills[0], 'api-design');
      assert.strictEqual(result.skillSource, 'plugin');
      assert.strictEqual(result.activation, 'automatic');
    }
  },
  {
    name: 'falls back to a matching host-installed skill when the plugin has no match',
    run() {
      const router = new TaskRouter(createPlugin({
        skills: [{ name: 'general-assistant', description: 'General response fallback', triggers: [], priority: 1 }],
        config: { availableSkills: [{ name: 'warehouse-playbook', description: 'Warehouse rollout playbooks', triggers: ['warehouse rollout'], source: 'host' }] }
      }));
      const result = router.getRecommendedSkills('Create a warehouse rollout playbook');

      assert.strictEqual(result.skills[0], 'warehouse-playbook');
      assert.strictEqual(result.skillSource, 'host');
    }
  },
  {
    name: 'routes a simple enquiry through a safe general fallback',
    run() {
      const router = new TaskRouter(createPlugin({
        skills: [{ name: 'general-assistant', description: 'General response fallback', triggers: [], priority: 1 }]
      }));
      const result = router.getRecommendedSkills('What is the difference between a comet and an asteroid?');

      assert.deepStrictEqual(result.skills, ['general-assistant']);
      assert.strictEqual(result.skillSource, 'plugin');
      assert.strictEqual(result.taskType, 'GENERAL');
    }
  },
  {
    name: 'selects a configured model for the chosen provider tier',
    run() {
      const adapter = {
        getStatus: () => [{ platform: 'openai', enabled: true, configured: true }],
        resolveModel: (platform, tier) => ({ provider: platform, model: tier === 'reasoning' ? 'o4-mini' : 'gpt-4o-mini', tier, source: 'configured' })
      };
      const router = new TaskRouter(createPlugin({
        config: { provider: 'openai' },
        skills: [{ name: 'architecture-design', description: 'Architecture', triggers: ['architecture'], priority: 8 }],
        platformAdapter: adapter
      }));
      const result = router.getRecommendedSkills('Design a complete system architecture');

      assert.strictEqual(result.model.provider, 'openai');
      assert.strictEqual(result.model.model, 'o4-mini');
      assert.strictEqual(result.model.tier, 'reasoning');
    }
  },
  {
    name: 'resolves fast, balanced, and reasoning tiers only within each provider inventory',
    run() {
      const adapter = new PlatformAdapter({
        openai: { enabled: true, modelTiers: { fast: 'oa-fast', balanced: 'oa-standard', reasoning: 'oa-reason' } },
        anthropic: { enabled: true, modelTiers: { fast: 'an-fast', balanced: 'an-standard', reasoning: 'an-reason' } },
        antigravity: { enabled: true, modelTiers: { fast: 'ag-fast', balanced: 'ag-standard', reasoning: 'ag-reason' } },
        custom: { enabled: true, modelTiers: { fast: 'custom-fast', balanced: 'custom-standard', reasoning: 'custom-reason' } }
      });
      const providers = {
        openai: ['oa-fast', 'oa-standard', 'oa-reason'],
        anthropic: ['an-fast', 'an-standard', 'an-reason'],
        antigravity: ['ag-fast', 'ag-standard', 'ag-reason'],
        'openai-compatible': ['custom-fast', 'custom-standard', 'custom-reason']
      };

      for (const [provider, expected] of Object.entries(providers)) {
        const actual = ['fast', 'balanced', 'reasoning'].map(tier => adapter.resolveModel(provider, tier)?.model);
        assert.deepStrictEqual(actual, expected);
      }
    }
  },
  {
    name: 'loads specialized agent definitions from an external catalog with provider-neutral model tiers',
    run() {
      const catalogRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'powerskills-agent-catalog-'));
      const agentDirectory = path.join(catalogRoot, 'agents');
      fs.mkdirSync(agentDirectory);
      fs.writeFileSync(path.join(agentDirectory, 'queue-specialist.md'), [
        '---',
        'name: queue-specialist',
        'description: Design resilient message queues',
        'model: opus',
        '---',
        '',
        '# Queue Specialist',
        '',
        'Inspect delivery semantics, retries, and ordering requirements before recommending a design.'
      ].join('\n'));

      const plugin = createPlugin({
        config: { agentCatalogRoots: [catalogRoot] },
        agents: [],
        platformAdapter: {
          getStatus: () => [],
          resolveModel: () => null
        }
      });
      const manager = new AgentTemplateManager(plugin);
      const agent = manager.instantiateAgent('queue-specialist');

      assert.strictEqual(agent.modelTier, 'reasoning');
      assert.strictEqual(agent.model, 'inherit');
      assert.match(agent.systemPrompt, /delivery semantics/);
      assert.strictEqual(agent.source, 'external-catalog');
      fs.rmSync(catalogRoot, { recursive: true, force: true });
    }
  },
  {
    name: 'discovers skills and agents from configured host catalog roots',
    run() {
      const catalogRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'powerskills-host-catalog-'));
      const skillDirectory = path.join(catalogRoot, 'skills', 'local-inventory');
      const agentDirectory = path.join(catalogRoot, 'agents');
      fs.mkdirSync(skillDirectory, { recursive: true });
      fs.mkdirSync(agentDirectory, { recursive: true });
      fs.writeFileSync(path.join(skillDirectory, 'SKILL.md'), [
        '---',
        'name: local-inventory',
        'description: Update and audit warehouse inventory',
        'triggers:',
        '  - stock count',
        'category: operations',
        '---',
        '',
        '# Local inventory'
      ].join('\n'));
      fs.writeFileSync(path.join(agentDirectory, 'inventory-auditor.md'), [
        '---',
        'name: inventory-auditor',
        'description: Reconcile stock records',
        'model: sonnet',
        '---',
        '',
        '# Inventory auditor'
      ].join('\n'));

      const catalog = new HostCapabilityCatalog({ roots: [catalogRoot] });
      const inventorySkill = catalog.getSkills().find(skill => skill.name === 'local-inventory');
      const inventoryAgent = catalog.getAgents().find(agent => agent.name === 'inventory-auditor');
      assert.ok(inventorySkill, 'configured host skill should be discoverable');
      assert.deepStrictEqual(inventorySkill.triggers, ['stock count']);
      assert.ok(inventoryAgent, 'configured host agent should be discoverable');
      assert.strictEqual(inventoryAgent.modelTier, 'balanced');
      fs.rmSync(catalogRoot, { recursive: true, force: true });
    }
  },
  {
    name: 'sends an OpenAI-compatible provider request through the real HTTP transport',
    async run() {
      const receivedBodies = [];
      const server = http.createServer((request, response) => {
        const chunks = [];
        request.on('data', chunk => chunks.push(chunk));
        request.on('end', () => {
          receivedBodies.push(JSON.parse(Buffer.concat(chunks).toString('utf8')));
          response.writeHead(200, { 'Content-Type': 'application/json' });
          response.end(JSON.stringify({ id: `local-response-${receivedBodies.length}`, choices: [{ message: { content: 'ok' } }] }));
        });
      });
      await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
      const address = server.address();
      const adapter = new PlatformAdapter({
        custom: {
          enabled: true,
          apiKey: 'local-test-key',
          baseUrl: `http://127.0.0.1:${address.port}/v1`,
          defaultModel: 'local-test-model'
        }
      });

      try {
        const result = await adapter.call('openai-compatible', 'chat/completions', {
          model: 'local-test-model',
          messages: [{ role: 'user', content: 'ping' }],
          temperature: 0
        });
        assert.strictEqual(result.platform, 'custom');
        assert.strictEqual(result.status, 200);
        assert.strictEqual(result.data.id, 'local-response-1');
        assert.strictEqual(receivedBodies[0].temperature, 0);
        assert.strictEqual(receivedBodies[0].model, 'local-test-model');

        const memory = { async write() {}, log() {} };
        const orchestrator = new SubAgentOrchestrator(memory, { platformAdapter: adapter });
        const agentId = await orchestrator.createAgent({
          name: 'local-api-agent',
          type: 'test',
          model: 'local-test-model',
          systemPrompt: 'Use the configured API model.'
        });
        const agentResult = await orchestrator.executeTask(agentId, {
          description: 'Return the acknowledgement',
          platform: 'openai-compatible',
          model: 'local-test-model'
        });
        assert.strictEqual(agentResult.output, 'ok');
        assert.strictEqual(receivedBodies[1].messages[0].content, 'Use the configured API model.');
      } finally {
        await new Promise(resolve => server.close(resolve));
      }
    }
  }
];

async function run() {
  let failures = 0;
  for (const test of tests) {
    try {
      await test.run();
      process.stdout.write(`PASS ${test.name}\n`);
    } catch (error) {
      failures += 1;
      process.stderr.write(`FAIL ${test.name}\n${error.stack}\n`);
    }
  }
  process.stdout.write(`${tests.length - failures}/${tests.length} routing policy checks passed\n`);
  return failures === 0;
}

if (require.main === module) {
  run().then(success => { process.exitCode = success ? 0 : 1; });
}

module.exports = { run };
