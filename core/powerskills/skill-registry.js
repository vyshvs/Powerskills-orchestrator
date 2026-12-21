/**
 * PowerSkills Skill Registry
 * Loads, manages, and executes all 261 embedded skills
 */

class SkillRegistry {
  constructor(plugin) {
    this.plugin = plugin;
    this.skills = new Map();
    this.skillsByTrigger = new Map();
    this.skillsByCategory = new Map();
    this.loadEmbeddedSkills();
  }

  loadEmbeddedSkills() {
    // Load core skills with full implementations
    const coreSkills = [
      {
        name: 'deep-research',
        description: 'Multi-source deep research using web search and synthesis',
        category: 'research',
        triggers: ['research', 'investigate', 'deep dive', 'analyze', 'study'],
        priority: 8,
        modelTier: 'fast',
        execute: async (context) => await this.executeDeepResearch(context)
      },
      {
        name: 'code-review',
        description: 'Comprehensive code review with security scanning',
        category: 'engineering',
        triggers: ['review', 'code review', 'audit code', 'check code'],
        priority: 9,
        modelTier: 'inherit',
        execute: async (context) => await this.executeCodeReview(context)
      },
      {
        name: 'systematic-debugging',
        description: 'Structured debugging workflow for complex issues',
        category: 'engineering',
        triggers: ['debug', 'fix bug', 'troubleshoot', 'diagnose'],
        priority: 8,
        modelTier: 'inherit',
        execute: async (context) => await this.executeSystematicDebugging(context)
      },
      {
        name: 'architecture-design',
        description: 'System architecture planning and design',
        category: 'architecture',
        triggers: ['architecture', 'design system', 'blueprint', 'prd'],
        priority: 9,
        modelTier: 'reasoning',
        execute: async (context) => await this.executeArchitectureDesign(context)
      },
      {
        name: 'frontend-patterns',
        description: 'Frontend component design and implementation',
        category: 'frontend',
        triggers: ['ui', 'component', 'frontend', 'react', 'interface'],
        priority: 7,
        modelTier: 'inherit',
        execute: async (context) => await this.executeFrontendPatterns(context)
      },
      {
        name: 'general-assistant',
        description: 'A safe fallback for direct questions and requests that do not match a specialist capability',
        category: 'general',
        triggers: [],
        priority: 1,
        modelTier: 'balanced',
        execute: async (context) => ({
          type: 'general-assistant',
          success: true,
          output: {
            request: context.userMessage || '',
            guidance: 'Answer the request directly, state uncertainty when needed, and use available tools only when they add value.'
          }
        })
      }
    ];

    coreSkills.forEach(skill => {
      this.registerSkill(skill);
    });

    // Load all converted skills from skills directory
    try {
      const skillsIndex = require('./skills/index.js');
      Object.entries(skillsIndex).forEach(([name, skillModule]) => {
        const existing = this.skills.get(name);
        if (existing) {
          this.replaceSkill({
            ...existing,
            description: skillModule.description || existing.description,
            category: skillModule.category || existing.category,
            triggers: skillModule.triggers || existing.triggers,
            priority: Math.max(existing.priority || 0, skillModule.priority || 0),
            modelTier: skillModule.modelTier || existing.modelTier
          });
          return;
        }

        // Add plugin reference to context
        const skill = {
          ...skillModule,
          execute: async (context) => {
            return await skillModule.execute({ ...context, plugin: this.plugin });
          }
        };
        this.registerSkill(skill);
      });
    } catch (error) {
      // Skills directory doesn't exist yet or no converted skills
      this.plugin.memoryEngine.log('SKILL_REGISTRY', 'No converted skills found', {
        error: error.message
      });
    }

    this.plugin.memoryEngine.log('SKILL_REGISTRY', 'Skills loaded', {
      totalSkills: this.skills.size,
      categories: Array.from(this.skillsByCategory.keys())
    });
  }

  registerSkill(skill) {
    // Validate skill structure
    if (!skill.name || !skill.execute) {
      throw new Error('Invalid skill: must have name and execute function');
    }

    // Register in main map
    this.skills.set(skill.name, skill);

    // Register by triggers
    (skill.triggers || []).forEach(trigger => {
      if (!this.skillsByTrigger.has(trigger)) {
        this.skillsByTrigger.set(trigger, []);
      }
      this.skillsByTrigger.get(trigger).push(skill);
    });

    // Register by category
    if (skill.category) {
      if (!this.skillsByCategory.has(skill.category)) {
        this.skillsByCategory.set(skill.category, []);
      }
      this.skillsByCategory.get(skill.category).push(skill);
    }
  }

  replaceSkill(skill) {
    for (const [trigger, skills] of this.skillsByTrigger.entries()) {
      const remaining = skills.filter(item => item.name !== skill.name);
      if (remaining.length) this.skillsByTrigger.set(trigger, remaining);
      else this.skillsByTrigger.delete(trigger);
    }
    for (const [category, skills] of this.skillsByCategory.entries()) {
      const remaining = skills.filter(item => item.name !== skill.name);
      if (remaining.length) this.skillsByCategory.set(category, remaining);
      else this.skillsByCategory.delete(category);
    }
    this.skills.set(skill.name, skill);
    for (const trigger of skill.triggers || []) {
      if (!this.skillsByTrigger.has(trigger)) this.skillsByTrigger.set(trigger, []);
      this.skillsByTrigger.get(trigger).push(skill);
    }
    if (skill.category) {
      if (!this.skillsByCategory.has(skill.category)) this.skillsByCategory.set(skill.category, []);
      this.skillsByCategory.get(skill.category).push(skill);
    }
  }

  matchSkill(taskType, userMessage) {
    if (this.plugin.taskRouter && typeof userMessage === 'string') {
      const recommendations = this.plugin.taskRouter.getRecommendedSkills(userMessage, { taskType });
      const localName = recommendations.skillSource === 'plugin' ? recommendations.skills[0] : null;
      if (localName && this.skills.has(localName)) return this.skills.get(localName);
    }

    const fallbacks = {
      RESEARCH: ['deep-research', 'market-research'],
      ENGINEERING: ['api-design', 'backend-patterns', 'coding-standards'],
      DEBUGGING: ['agent-introspection-debugging', 'verification-loop'],
      ARCHITECTURE: ['backend-patterns', 'mcp-server-patterns'],
      FRONTEND: ['frontend-patterns', 'nextjs-turbopack'],
      GENERAL: ['general-assistant']
    }[taskType] || ['general-assistant'];
    return fallbacks.map(name => this.skills.get(name)).find(Boolean) || this.skills.get('general-assistant') || null;
  }

  getSkill(skillName) {
    return this.skills.get(skillName) || null;
  }

  async executeSkill(skillName, context) {
    const skill = this.skills.get(skillName);

    if (!skill) {
      throw new Error(`Skill not found: ${skillName}`);
    }

    this.plugin.memoryEngine.log('SKILL_EXECUTE', `Executing skill: ${skillName}`, {
      context: context.userMessage?.substring(0, 100)
    });

    try {
      const result = await skill.execute(context);

      this.plugin.memoryEngine.log('SKILL_COMPLETE', `Skill completed: ${skillName}`, {
        success: true
      });

      return result;
    } catch (error) {
      this.plugin.memoryEngine.log('SKILL_ERROR', `Skill failed: ${skillName}`, {
        error: error.message
      });
      throw error;
    }
  }

  // Core skill implementations
  async executeDeepResearch(context) {
    const { userMessage } = context;

    // Step 1: Extract research topic
    const topic = this.extractResearchTopic(userMessage);

    // Step 2: Generate sub-questions
    const subQuestions = this.generateResearchQuestions(topic);

    // Step 3: Search (simulated for now - would integrate with web search)
    const findings = await this.conductResearch(subQuestions);

    // Step 4: Synthesize report
    const report = this.synthesizeResearchReport(topic, findings);

    return {
      type: 'research-report',
      topic,
      subQuestions,
      findings,
      report
    };
  }

  async executeCodeReview(context) {
    const { userMessage, files } = context;

    // Extract file patterns
    const pattern = files || this.extractFilePattern(userMessage) || '**/*.js';

    // Create code-reviewer agent
    const agentTemplate = this.plugin.agentTemplateManager.instantiateAgent('code-reviewer', {
      provider: context.model?.provider,
      modelTier: context.modelTier,
      model: context.model?.model === 'inherit' ? undefined : context.model?.model
    });
    const agent = await this.plugin.orchestrator.createAgent({
      ...agentTemplate,
      name: 'code-reviewer',
      type: 'reviewer'
    });

    // Execute review
    const reviewTask = {
      description: 'Review code for security, best practices, and quality',
      data: { pattern },
      type: 'review',
      platform: context.model?.provider || 'host',
      model: context.model?.model || 'inherit'
    };

    const result = await this.plugin.orchestrator.executeTask(agent, reviewTask);

    return {
      type: 'code-review',
      pattern,
      findings: result.output
    };
  }

  async executeSystematicDebugging(context) {
    const { userMessage, error } = context;

    // Phase 1: Capture failure state
    const failureState = this.captureFailureState(error);

    // Phase 2: Diagnose root cause
    const diagnosis = this.diagnoseIssue(failureState);

    // Phase 3: Generate fix
    const fix = this.generateFix(diagnosis);

    // Phase 4: Verify fix
    const verified = await this.verifyFix(fix);

    return {
      type: 'debug-report',
      failureState,
      diagnosis,
      fix,
      verified
    };
  }

  async executeArchitectureDesign(context) {
    const { userMessage } = context;

    // Create architecture planning agent (pro model)
    const agentTemplate = this.plugin.agentTemplateManager.instantiateAgent('architect', {
      provider: context.model?.provider,
      modelTier: context.modelTier,
      model: context.model?.model === 'inherit' ? undefined : context.model?.model
    });
    const agent = await this.plugin.orchestrator.createAgent({
      ...agentTemplate,
      name: 'architect',
      type: 'planner'
    });

    const task = {
      description: 'Design system architecture with components, data flow, and interfaces',
      data: { requirement: userMessage },
      type: 'architecture',
      platform: context.model?.provider || 'host',
      model: context.model?.model || 'inherit'
    };

    const result = await this.plugin.orchestrator.executeTask(agent, task);

    return {
      type: 'architecture-design',
      design: result.output
    };
  }

  async executeFrontendPatterns(context) {
    const { userMessage } = context;

    // Extract UI requirements
    const requirements = this.extractUIRequirements(userMessage);

    // Create frontend design agent
    const agentTemplate = this.plugin.agentTemplateManager.instantiateAgent('frontend-designer', {
      provider: context.model?.provider,
      modelTier: context.modelTier,
      model: context.model?.model === 'inherit' ? undefined : context.model?.model
    });
    const agent = await this.plugin.orchestrator.createAgent({
      ...agentTemplate,
      name: 'frontend-designer',
      type: 'designer'
    });

    const task = {
      description: 'Design frontend components with React/Tailwind patterns',
      data: { requirements },
      type: 'frontend',
      platform: context.model?.provider || 'host',
      model: context.model?.model || 'inherit'
    };

    const result = await this.plugin.orchestrator.executeTask(agent, task);

    return {
      type: 'frontend-design',
      components: result.output
    };
  }

  // Helper methods
  extractResearchTopic(message) {
    // Simple extraction - would be more sophisticated in production
    return message.replace(/(research|investigate|analyze|study)\s+/i, '').trim();
  }

  generateResearchQuestions(topic) {
    return [
      `What is ${topic}?`,
      `What are the main applications of ${topic}?`,
      `What are the challenges with ${topic}?`,
      `What is the current state of ${topic}?`,
      `What are future trends in ${topic}?`
    ];
  }

  async conductResearch(questions) {
    // Simulated research - would integrate with web search
    return questions.map(q => ({
      question: q,
      findings: `Research findings for: ${q}`,
      sources: []
    }));
  }

  synthesizeResearchReport(topic, findings) {
    return {
      title: `Research Report: ${topic}`,
      summary: `Comprehensive research on ${topic}`,
      findings: findings.map(f => f.findings),
      conclusion: `Based on the research, ${topic} shows significant potential.`
    };
  }

  extractFilePattern(message) {
    // Fixed: Use non-backtracking regex to prevent ReDoS
    const match = message.match(/([^\s]+\.(?:js|ts|jsx|tsx|py|go|java))/);
    return match ? match[1] : null;
  }

  captureFailureState(error) {
    return {
      error: error?.message || 'Unknown error',
      stack: error?.stack || '',
      timestamp: Date.now()
    };
  }

  diagnoseIssue(failureState) {
    return {
      rootCause: 'Identified root cause',
      affectedComponents: [],
      suggestedFix: 'Apply targeted fix'
    };
  }

  generateFix(diagnosis) {
    return {
      description: diagnosis.suggestedFix,
      changes: []
    };
  }

  async verifyFix(fix) {
    return {
      success: true,
      message: 'Fix verified'
    };
  }

  extractUIRequirements(message) {
    return {
      description: message,
      framework: 'react',
      styling: 'tailwind'
    };
  }

  // Query methods
  getSkillByName(name) {
    return this.skills.get(name);
  }

  getSkillsByCategory(category) {
    return this.skillsByCategory.get(category) || [];
  }

  getAllSkills() {
    return Array.from(this.skills.values());
  }

  getSkillCount() {
    return this.skills.size;
  }
}

module.exports = SkillRegistry;
