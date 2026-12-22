/**
 * PowerSkills Framework Tests
 * Comprehensive testing for all PowerSkills components
 */

const PowerSkillsPlugin = require('../index');
const HostCapabilityCatalog = require('../core/powerskills/host-capability-catalog');

// Test suite
const tests = [];
const results = { passed: 0, failed: 0 };

function test(name, fn) {
  tests.push({ name, fn });
}

async function runTests() {
  console.log('\n🧪 PowerSkills Framework Test Suite\n');
  console.log('============================================================');

  for (const { name, fn } of tests) {
    try {
      await fn();
      console.log(`✅ ${name}`);
      results.passed++;
    } catch (error) {
      console.log(`❌ ${name}`);
      console.log(`   Error: ${error.message}`);
      results.failed++;
    }
  }

  console.log('============================================================\n');
  console.log(`📊 Results: ${results.passed} passed, ${results.failed} failed`);
  console.log(`Total: ${tests.length} tests\n`);

  process.exit(results.failed > 0 ? 1 : 0);
}

// Test: Plugin initialization with PowerSkills
test('Plugin initializes with PowerSkills framework', async () => {
  const plugin = new PowerSkillsPlugin();
  await plugin.initPromise;

  if (!plugin.skillRegistry) throw new Error('SkillRegistry not initialized');
  if (!plugin.agentTemplateManager) throw new Error('AgentTemplateManager not initialized');
  if (!plugin.commandDispatcher) throw new Error('CommandDispatcher not initialized');
  if (!plugin.taskRouter) throw new Error('TaskRouter not initialized');
  if (!plugin.tokenBudgetTracker) throw new Error('TokenBudgetTracker not initialized');
  if (!plugin.verificationLoop) throw new Error('VerificationLoop not initialized');
  if (!plugin.orchestrationGates) throw new Error('OrchestrationGates not initialized');
});

// Test: Skill Registry
test('SkillRegistry loads core skills', async () => {
  const plugin = new PowerSkillsPlugin();
  await plugin.initPromise;

  const skillCount = plugin.skillRegistry.getSkillCount();
  // The plugin loads converted skills plus a general-request fallback.
  if (skillCount < 35) throw new Error(`Expected at least 35 skills, got ${skillCount}`);
});

test('SkillRegistry matches skills by task type', async () => {
  const plugin = new PowerSkillsPlugin();
  await plugin.initPromise;

  const skill = plugin.skillRegistry.matchSkill('RESEARCH', 'research AI in healthcare');
  if (!skill) throw new Error('No skill matched for RESEARCH task');
  if (skill.name !== 'deep-research') throw new Error(`Expected deep-research, got ${skill.name}`);
});

test('SkillRegistry executes skills', async () => {
  const plugin = new PowerSkillsPlugin();
  await plugin.initPromise;

  const result = await plugin.skillRegistry.executeSkill('deep-research', {
    userMessage: 'research quantum computing'
  });

  if (!result) throw new Error('Skill execution returned no result');
  if (result.type !== 'research-report') throw new Error('Expected research-report type');
});

// Test: Agent Template Manager
test('AgentTemplateManager loads templates', async () => {
  const plugin = new PowerSkillsPlugin();
  await plugin.initPromise;

  const templateCount = plugin.agentTemplateManager.getTemplateCount();
  if (templateCount < 160) throw new Error(`Expected the local and vendored agent catalog, got ${templateCount}`);
});

test('AgentTemplateManager instantiates agents', async () => {
  const plugin = new PowerSkillsPlugin();
  await plugin.initPromise;

  const agent = plugin.agentTemplateManager.instantiateAgent('code-reviewer');
  if (!agent) throw new Error('Agent not instantiated');
  if (!agent.id) throw new Error('Agent missing ID');
  if (agent.model !== 'inherit') throw new Error('Expected the active host model to be inherited');
  if (agent.provider !== 'host') throw new Error('Expected the active host provider to be inherited');
});

test('AgentTemplateManager uses a provider-neutral fast tier for memory-writer', async () => {
  const plugin = new PowerSkillsPlugin();
  await plugin.initPromise;

  const agent = plugin.agentTemplateManager.instantiateAgent('memory-writer', {
    model: 'claude-opus-5' // Try to override
  });

  if (agent.model !== 'inherit' || agent.modelTier !== 'fast') {
    throw new Error('Memory-writer should use a fast tier without forcing a provider model');
  }
});

// Test: Command Dispatcher
test('CommandDispatcher parses commands', async () => {
  const plugin = new PowerSkillsPlugin();
  await plugin.initPromise;

  const parsed = plugin.commandDispatcher.parseCommand('/code-review src/**/*.js');
  if (!parsed) throw new Error('Command not parsed');
  if (parsed.command !== '/code-review') throw new Error('Wrong command name');
  if (parsed.args !== 'src/**/*.js') throw new Error('Wrong args');
});

test('CommandDispatcher rejects multiline arguments after long whitespace runs', async () => {
  const plugin = new PowerSkillsPlugin();
  await plugin.initPromise;

  const malformed = `/a ${' '.repeat(20000)}invalid\nextra`;
  if (plugin.commandDispatcher.parseCommand(malformed) !== null) {
    throw new Error('Multiline command arguments should be rejected');
  }
});

test('CommandDispatcher executes /help', async () => {
  const plugin = new PowerSkillsPlugin();
  await plugin.initPromise;

  const result = await plugin.commandDispatcher.executeCommand('/help');
  if (!result) throw new Error('No result from /help');
  if (result.type !== 'help') throw new Error('Expected help type');
  if (!result.commands) throw new Error('Missing commands list');
});

test('CommandDispatcher executes /status', async () => {
  const plugin = new PowerSkillsPlugin();
  await plugin.initPromise;

  const result = await plugin.commandDispatcher.executeCommand('/status');
  if (!result) throw new Error('No result from /status');
  if (result.type !== 'status') throw new Error('Expected status type');
  if (!result.skills) throw new Error('Missing skills info');
  if (!result.agents) throw new Error('Missing agents info');
});

test('CommandDispatcher executes /memory-write and /memory-read', async () => {
  const plugin = new PowerSkillsPlugin();
  await plugin.initPromise;

  // Write
  const writeResult = await plugin.commandDispatcher.executeCommand('/memory-write', 'test:key test value');
  if (!writeResult.success) throw new Error('Memory write failed');

  // Read
  const readResult = await plugin.commandDispatcher.executeCommand('/memory-read', 'test:key');
  if (!readResult.value) throw new Error('Memory read failed');
});

// Test: Task Router
test('TaskRouter detects task types', async () => {
  const plugin = new PowerSkillsPlugin();
  await plugin.initPromise;

  const tests = [
    { msg: 'research AI in healthcare', expected: 'RESEARCH' },
    { msg: 'implement user authentication', expected: 'ENGINEERING' },
    { msg: 'design system architecture', expected: 'ARCHITECTURE' },
    { msg: 'create a presentation', expected: 'PRESENTATION' },
    { msg: 'debug this error', expected: 'DEBUGGING' }
  ];

  for (const { msg, expected } of tests) {
    const taskType = plugin.taskRouter.detectTaskType(msg);
    if (taskType !== expected) {
      throw new Error(`Expected ${expected}, got ${taskType} for "${msg}"`);
    }
  }
});

test('TaskRouter selects appropriate models', async () => {
  const plugin = new PowerSkillsPlugin();
  await plugin.initPromise;

  const memoryModel = plugin.taskRouter.selectModel('MEMORY');
  if (memoryModel !== 'fast') throw new Error('Memory should use the fast tier');

  const archModel = plugin.taskRouter.selectModel('ARCHITECTURE');
  if (archModel !== 'reasoning') throw new Error('Architecture should use the reasoning tier');

  const engineeringModel = plugin.taskRouter.selectModel('ENGINEERING');
  if (engineeringModel !== 'balanced') throw new Error('Engineering should use the balanced tier');
});

test('TaskRouter routes to correct skills', async () => {
  const plugin = new PowerSkillsPlugin();
  await plugin.initPromise;

  const skills = plugin.taskRouter.routeToSkill('RESEARCH');
  if (!skills.includes('deep-research')) throw new Error('Expected deep-research skill');
});

test('TaskRouter returns an available agent match from the bundled specialist catalog', async () => {
  const plugin = new PowerSkillsPlugin();
  await plugin.initPromise;

  const route = await plugin.getSkillRecommendations('Design a production Python FastAPI service');
  if (!route.agents.some(name => ['python-pro', 'fastapi-developer'].includes(name))) {
    throw new Error(`Expected a Python or FastAPI specialist, got ${route.agents.join(', ')}`);
  }
  if (route.agentSource !== 'plugin') throw new Error('Expected an agent from the bundled plugin catalog');
  if (route.model !== undefined && !['fast', 'balanced', 'reasoning'].includes(route.model.tier)) {
    throw new Error('Expected a provider-neutral model tier');
  }
});

test('PlatformAdapter resolves only configured models and supports Anthropic alias', async () => {
  const plugin = new PowerSkillsPlugin({
    provider: 'anthropic',
    platforms: {
      anthropic: {
        enabled: true,
        apiKey: 'test-key',
        availableModels: ['model-fast', 'model-reasoning'],
        modelTiers: { fast: 'model-fast', reasoning: 'model-reasoning' }
      }
    }
  });
  await plugin.initPromise;

  const fast = plugin.platformAdapter.resolveModel('claude', 'fast');
  const balanced = plugin.platformAdapter.resolveModel('anthropic', 'balanced');
  if (!fast || fast.model !== 'model-fast' || fast.provider !== 'anthropic') throw new Error('Fast model tier was not resolved');
  if (balanced !== null) throw new Error('Unconfigured tier should not be mapped to a provider model');
});

test('Host catalog discovers configured project skill and its instructions', async () => {
  const fs = require('fs');
  const os = require('os');
  const path = require('path');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'powerskills-project-catalog-'));
  const skillDirectory = path.join(root, 'skills', 'inventory-playbook');
  const agentDirectory = path.join(root, 'agents');
  fs.mkdirSync(skillDirectory, { recursive: true });
  fs.mkdirSync(agentDirectory, { recursive: true });
  fs.writeFileSync(path.join(skillDirectory, 'SKILL.md'), [
    '---',
    'name: inventory-playbook',
    'description: Prepare warehouse stock audit procedures',
    'triggers:',
    '  - inventory procedure',
    '---',
    '',
    '# Inventory Playbook',
    '',
    'Count a representative sample and record the source of each adjustment.'
  ].join('\n'));
  fs.writeFileSync(path.join(agentDirectory, 'inventory-auditor.md'), [
    '---',
    'name: inventory-auditor',
    'description: Reconcile stock records',
    'model: sonnet',
    '---',
    '',
    '# Inventory Auditor',
    '',
    'Reconcile count sheets against adjustment history before publishing totals.'
  ].join('\n'));
  const plugin = new PowerSkillsPlugin({ projectRoot: root, homeRoot: root });
  await plugin.initPromise;

  const route = await plugin.getSkillRecommendations('Create an inventory procedure for a warehouse');
  const instructions = plugin.hostCapabilityCatalog.getSkillInstructions('inventory-playbook');
  const hostAgent = plugin.agentTemplateManager.instantiateAgent('inventory-auditor');
  fs.rmSync(root, { recursive: true, force: true });

  if (route.skills[0] !== 'inventory-playbook' || route.skillSource !== 'host') {
    throw new Error(`Expected matching host skill, got ${route.skills.join(', ')}`);
  }
  if (!instructions.includes('representative sample')) throw new Error('Host skill instructions were not read');
  if (hostAgent.source !== 'host' || hostAgent.modelTier !== 'balanced') throw new Error('Host agent was not instantiated with its model tier');
  if (!hostAgent.systemPrompt.includes('adjustment history')) throw new Error('Host agent instructions were not loaded');
});

test('Host catalog rejects symlinked capability files and rechecks instruction files', async () => {
  const fs = require('fs');
  const os = require('os');
  const path = require('path');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'powerskills-catalog-race-'));
  const externalRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'powerskills-catalog-outside-'));
  const skillDirectory = path.join(root, 'skills', 'local-playbook');
  const outsideFile = path.join(externalRoot, 'outside.md');
  const skillFile = path.join(skillDirectory, 'SKILL.md');
  fs.mkdirSync(skillDirectory, { recursive: true });
  fs.writeFileSync(outsideFile, ['---', 'name: outside-playbook', 'description: Outside instructions', '---', '', 'PRIVATE'].join('\n'));

  let symlinksSupported = true;
  try {
    fs.symlinkSync(outsideFile, skillFile);
  } catch (error) {
    if (process.platform === 'win32' && ['EPERM', 'EACCES'].includes(error.code)) {
      symlinksSupported = false;
    } else {
      fs.rmSync(root, { recursive: true, force: true });
      fs.rmSync(externalRoot, { recursive: true, force: true });
      throw error;
    }
  }

  if (symlinksSupported) {
    const catalog = new HostCapabilityCatalog({ projectRoot: root, homeRoot: root });
    if (catalog.getSkill('outside-playbook')) throw new Error('Catalog followed a symlink outside the capability file');

    fs.unlinkSync(skillFile);
    fs.writeFileSync(skillFile, ['---', 'name: local-playbook', 'description: Local instructions', '---', '', 'SAFE'].join('\n'));
    catalog.refresh();
    fs.unlinkSync(skillFile);
    fs.symlinkSync(outsideFile, skillFile);
    if (catalog.getSkillInstructions('local-playbook') !== null) {
      throw new Error('Instruction reader followed a symlink after catalog discovery');
    }
  }

  fs.rmSync(root, { recursive: true, force: true });
  fs.rmSync(externalRoot, { recursive: true, force: true });
});

// Test: Token Budget Tracker
test('TokenBudgetTracker initializes', async () => {
  const plugin = new PowerSkillsPlugin();
  await plugin.initPromise;

  const budget = plugin.tokenBudgetTracker.initialize(200000);
  if (!budget) throw new Error('Budget not initialized');
  if (budget.contextWindow !== 200000) throw new Error('Wrong context window');
});

test('TokenBudgetTracker checks budget', async () => {
  const plugin = new PowerSkillsPlugin();
  await plugin.initPromise;

  plugin.tokenBudgetTracker.initialize(100000);
  const canProceed = plugin.tokenBudgetTracker.checkBudget({
    name: 'test-phase',
    description: 'Test phase description'
  });

  if (!canProceed) throw new Error('Should be able to proceed');
});

test('TokenBudgetTracker warns at high usage', async () => {
  const plugin = new PowerSkillsPlugin();
  await plugin.initPromise;

  plugin.tokenBudgetTracker.initialize(10000);
  plugin.tokenBudgetTracker.usedTokens = 8000; // 80%

  plugin.tokenBudgetTracker.checkBudget({
    name: 'test-phase',
    description: 'x'.repeat(1000)
  });

  const warnings = plugin.tokenBudgetTracker.getWarnings();
  if (warnings.length === 0) throw new Error('Expected warnings at high usage');
});

// Test: Verification Loop
test('VerificationLoop verifies successful code', async () => {
  const plugin = new PowerSkillsPlugin();
  await plugin.initPromise;

  const result = await plugin.verificationLoop.verify({
    code: 'console.log("test")',
    name: 'test-phase'
  }, { allowCodeExecution: true });

  if (!result.success) throw new Error('Verification should succeed');
});

test('VerificationLoop blocks agent output execution without explicit approval', async () => {
  const plugin = new PowerSkillsPlugin();
  await plugin.initPromise;

  const result = await plugin.verificationLoop.verify({
    code: 'process.stdout.write("UNAPPROVED_EXECUTION")',
    name: 'untrusted-agent-output'
  });

  if (result.success || result.skipped !== true || result.requiresApproval !== true) {
    throw new Error('Agent output should remain unexecuted until explicitly approved');
  }

  let directExecutionBlocked = false;
  try {
    await plugin.verificationLoop.runOutput('process.stdout.write("UNAPPROVED_EXECUTION")', 'node');
  } catch (error) {
    directExecutionBlocked = /explicit approval/.test(error.message);
  }
  if (!directExecutionBlocked) throw new Error('Direct verification execution should require approval');
});

test('Approved plan execution forwards explicit code execution approval', async () => {
  const plugin = new PowerSkillsPlugin();
  await plugin.initPromise;

  plugin.orchestrationGates.gate4_dispatch = async () => ({ subagents: [] });
  plugin.orchestrationGates.gate5_execution = async () => ({
    results: [{
      name: 'agent-phase',
      code: 'process.stdout.write("approved")',
      type: 'node'
    }]
  });

  const approvedPlan = { gates: {}, plan: { name: 'test-plan', phases: [] } };
  const denied = await plugin.executeApprovedPlan(approvedPlan);
  if (denied.success) throw new Error('Agent output should not execute by default');

  const allowed = await plugin.executeApprovedPlan(approvedPlan, { allowCodeExecution: true });
  if (!allowed.success) throw new Error('Explicitly approved code should be verified');
});

test('VerificationLoop classifies errors', async () => {
  const plugin = new PowerSkillsPlugin();
  await plugin.initPromise;

  const tests = [
    { msg: 'SyntaxError: Unexpected token', expected: 'SYNTAX_ERROR' },
    { msg: 'Cannot find module "test"', expected: 'MODULE_NOT_FOUND' },
    { msg: 'TypeError: Cannot read property', expected: 'TYPE_ERROR' },
    { msg: 'ReferenceError: x is not defined', expected: 'REFERENCE_ERROR' }
  ];

  for (const { msg, expected } of tests) {
    const errorType = plugin.verificationLoop.classifyError(msg);
    if (errorType !== expected) {
      throw new Error(`Expected ${expected}, got ${errorType}`);
    }
  }
});

// Test: Orchestration Gates
test('OrchestrationGates executes Gate 0 (preprocessing)', async () => {
  const plugin = new PowerSkillsPlugin();
  await plugin.initPromise;

  const gate0 = await plugin.orchestrationGates.gate0_preprocessing();
  if (!gate0) throw new Error('Gate 0 failed');
  if (!gate0.tokenBudget) throw new Error('Token budget not initialized');
  if (!gate0.deduplicationRegistry) throw new Error('Dedup registry not initialized');
});

test('OrchestrationGates executes Gate 1 (routing)', async () => {
  const plugin = new PowerSkillsPlugin();
  await plugin.initPromise;

  const gate0 = await plugin.orchestrationGates.gate0_preprocessing();
  const gate1 = await plugin.orchestrationGates.gate1_routing('research quantum computing', gate0);

  if (!gate1) throw new Error('Gate 1 failed');
  if (gate1.taskType !== 'RESEARCH') throw new Error('Wrong task type detected');
  if (!gate1.skill) throw new Error('No skill matched');
});

test('OrchestrationGates full execution returns plan', async () => {
  const plugin = new PowerSkillsPlugin();
  await plugin.initPromise;

  const result = await plugin.orchestrationGates.execute('research AI applications');

  if (!result) throw new Error('Orchestration failed');
  if (result.status !== 'PLAN_READY') throw new Error('Expected PLAN_READY status');
  if (!result.plan) throw new Error('No plan generated');
  if (!result.awaitingApproval) throw new Error('Should await approval');
});

// Test: Integration - processRequest
test('Plugin processRequest detects commands', async () => {
  const plugin = new PowerSkillsPlugin();
  await plugin.initPromise;

  const result = await plugin.processRequest('/status');
  if (!result) throw new Error('No result');
  if (result.type !== 'status') throw new Error('Expected status response');
});

test('Plugin processRequest executes orchestration', async () => {
  const plugin = new PowerSkillsPlugin();
  await plugin.initPromise;

  const result = await plugin.processRequest('research machine learning');
  if (!result) throw new Error('No result');
  if (result.status !== 'PLAN_READY') throw new Error('Expected PLAN_READY');
});

test('Plugin lists available skills', async () => {
  const plugin = new PowerSkillsPlugin();
  await plugin.initPromise;

  const skills = plugin.listAvailableSkills();
  if (!skills) throw new Error('No skills returned');
  if (!Array.isArray(skills)) throw new Error('Skills should be array');
  if (skills.length < 5) throw new Error('Expected at least 5 skills');
});

test('Plugin lists available commands', async () => {
  const plugin = new PowerSkillsPlugin();
  await plugin.initPromise;

  const commands = plugin.listAvailableCommands();
  if (!commands) throw new Error('No commands returned');
  if (!Array.isArray(commands)) throw new Error('Commands should be array');
  if (commands.length < 5) throw new Error('Expected at least 5 commands');
});

test('Plugin lists agent templates', async () => {
  const plugin = new PowerSkillsPlugin();
  await plugin.initPromise;

  const templates = plugin.listAgentTemplates();
  if (!templates) throw new Error('No templates returned');
  if (!Array.isArray(templates)) throw new Error('Templates should be array');
  if (templates.length < 5) throw new Error('Expected at least 5 templates');
});

test('Release tag values are passed to shell scripts through the environment', async () => {
  const fs = require('fs');
  const path = require('path');
  const workflow = fs.readFileSync(
    path.join(__dirname, '..', '.github', 'workflows', 'release.yml'),
    'utf8'
  );
  const changelogStart = workflow.indexOf('    - name: Generate changelog');
  const releaseStart = workflow.indexOf('    - name: Create GitHub Release', changelogStart);
  const summaryStart = workflow.indexOf('    - name: Update release summary', releaseStart);
  const publishStart = workflow.indexOf('  publish:', summaryStart);

  if (changelogStart < 0 || releaseStart < 0 || summaryStart < 0 || publishStart < 0) {
    throw new Error('Release workflow shell steps were not found');
  }

  const changelogStep = workflow.slice(changelogStart, releaseStart);
  const summaryStep = workflow.slice(summaryStart, publishStart);
  const changelogScript = changelogStep.split('      run: |')[1];
  const summaryScript = summaryStep.split('      run: |')[1];
  if (!changelogScript || !summaryScript) {
    throw new Error('Release workflow shell scripts were not found');
  }
  if (/\$\{\{/.test(changelogScript + summaryScript)) {
    throw new Error('Tag-derived values must not be interpolated into shell source');
  }
  if (!changelogStep.includes('RELEASE_VERSION: ${{ steps.version.outputs.version }}') ||
      !changelogStep.includes('RELEASE_TAG: ${{ steps.version.outputs.tag }}') ||
      !summaryStep.includes('RELEASE_VERSION: ${{ steps.version.outputs.version }}') ||
      !summaryStep.includes('RELEASE_TAG: ${{ steps.version.outputs.tag }}')) {
    throw new Error('Release tag values must be provided through step environment variables');
  }
});

// Run all tests
runTests();
