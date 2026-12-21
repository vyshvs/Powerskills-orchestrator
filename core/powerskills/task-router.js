/**
 * Provider-neutral task and capability router.
 * Matches requests against the capabilities that are actually available at runtime.
 */

const TIER_ORDER = ['fast', 'balanced', 'reasoning'];

const TASK_TYPES = {
  MEMORY: {
    patterns: [/\b(?:remember|recall|save|store|retrieve)\b/i],
    keywords: ['memory', 'previous session'],
    modelTier: 'fast',
    skills: ['unified-memory', 'memory-manager']
  },
  DEBUGGING: {
    patterns: [/\b(?:debug|troubleshoot|diagnose|root cause|fix (?:this )?(?:bug|error))\b/i],
    keywords: ['stack trace', 'regression', 'exception'],
    modelTier: 'balanced',
    skills: ['agent-introspection-debugging', 'verification-loop']
  },
  SECURITY: {
    patterns: [/\b(?:security audit|threat model|vulnerabilit(?:y|ies)|penetration test)\b/i],
    keywords: ['security', 'exploit', 'hardening'],
    modelTier: 'reasoning',
    skills: ['security-review']
  },
  ARCHITECTURE: {
    patterns: [/\b(?:system architecture|architecture design|technical design|system design|blueprint)\b/i],
    keywords: ['architecture', 'scalability', 'component boundaries'],
    modelTier: 'reasoning',
    skills: ['backend-patterns', 'mcp-server-patterns', 'product-capability']
  },
  RESEARCH: {
    patterns: [/\b(?:research|investigate|compare|find evidence|deep dive)\b/i],
    keywords: ['sources', 'literature', 'market research'],
    modelTier: 'balanced',
    skills: ['deep-research', 'market-research', 'competitive-platform-analysis']
  },
  FRONTEND: {
    patterns: [/\b(?:frontend|front-end|user interface|web app|component|landing page)\b/i],
    keywords: ['react', 'vue', 'angular', 'css', 'accessibility', 'design system'],
    modelTier: 'balanced',
    skills: ['frontend-patterns', 'nextjs-turbopack']
  },
  PRESENTATION: {
    patterns: [/\b(?:presentation|slide deck|powerpoint|keynote)\b/i],
    keywords: ['slides', 'speaker notes'],
    modelTier: 'balanced',
    skills: ['frontend-slides', 'article-writing']
  },
  DOCUMENT: {
    patterns: [/\b(?:write|draft|revise|edit)\b.*\b(?:report|document|memo|guide|article)\b/i],
    keywords: ['documentation', 'technical writing', 'article', 'report', 'memo'],
    modelTier: 'balanced',
    skills: ['structured-docs', 'article-writing', 'competitive-report-structure']
  },
  DATA: {
    patterns: [/\b(?:analy[sz]e|model|visuali[sz]e)\b.*\b(?:data|dataset|metric|cohort)\b/i],
    keywords: ['statistics', 'experiment', 'forecast', 'benchmark'],
    modelTier: 'reasoning',
    skills: ['python-ds', 'benchmark-methodology', 'eval-harness']
  },
  ENGINEERING: {
    patterns: [/\b(?:implement|build|code|refactor|develop|create an api|design an api)\b/i],
    keywords: ['bug fix', 'backend', 'api', 'test suite', 'runtime'],
    modelTier: 'balanced',
    skills: ['coding-standards', 'backend-patterns', 'api-design', 'tdd-workflow']
  },
  WRITING: {
    patterns: [/\b(?:write|draft|rewrite|edit|polish)\b/i],
    keywords: ['copy', 'newsletter', 'blog post', 'social post'],
    modelTier: 'balanced',
    skills: ['article-writing', 'content-engine', 'brand-voice']
  },
  SCHEDULE: {
    patterns: [/\b(?:schedule|remind|automate|run every|cron)\b/i],
    keywords: ['recurring', 'daily reminder', 'weekly reminder'],
    modelTier: 'fast',
    skills: ['dmux-workflows']
  },
  GENERAL: {
    patterns: [],
    keywords: [],
    modelTier: 'balanced',
    skills: ['general-assistant']
  }
};

const GENERAL_FALLBACKS = new Set(['general-assistant', 'unified-memory']);

class TaskRouter {
  constructor(plugin) {
    this.plugin = plugin;
    this.taskPatterns = TASK_TYPES;
  }

  normalizeText(value) {
    return String(value || '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .trim()
      .replace(/\s+/g, ' ');
  }

  detectTaskType(userMessage) {
    if (typeof userMessage !== 'string' || !userMessage.trim()) return 'GENERAL';

    const scored = Object.entries(this.taskPatterns)
      .filter(([type]) => type !== 'GENERAL')
      .map(([type, rule]) => {
        const phraseMatches = rule.patterns.reduce((sum, pattern) => sum + Number(pattern.test(userMessage)), 0);
        const normalized = ` ${this.normalizeText(userMessage)} `;
        const keywordMatches = rule.keywords.reduce((sum, keyword) => {
          const phrase = ` ${this.normalizeText(keyword)} `;
          return sum + Number(phrase.length > 2 && normalized.includes(phrase));
        }, 0);
        return { type, score: phraseMatches * 3 + keywordMatches };
      })
      .filter(match => match.score > 0)
      .sort((a, b) => b.score - a.score || a.type.localeCompare(b.type));

    const taskType = scored[0]?.type || 'GENERAL';
    this.log('TASK_ROUTER', `Detected task type: ${taskType}`, {
      score: scored[0]?.score || 0,
      alternatives: scored.slice(1, 3).map(match => match.type)
    });
    return taskType;
  }

  estimateComplexity(userMessage, taskType) {
    const message = String(userMessage || '');
    const rule = this.taskPatterns[taskType] || this.taskPatterns.GENERAL;
    const words = message.trim() ? message.trim().split(/\s+/).length : 0;
    const explicitComplexity = /\b(?:comprehensive|end to end|multi[- ]step|full system|large scale|production ready)\b/i.test(message);
    const explicitSimplicity = /\b(?:quick|brief|simple|one sentence|just tell me)\b/i.test(message);

    if (explicitComplexity || words > 70) return 'complex';
    if (explicitSimplicity && words < 25) return 'simple';
    if (taskType === 'ARCHITECTURE' || taskType === 'SECURITY' || taskType === 'DATA') return 'complex';
    if (words > 35) return 'complex';
    if (words < 12) return 'simple';
    return 'medium';
  }

  selectModel(taskType, complexity = 'medium') {
    const ruleTier = (this.taskPatterns[taskType] || this.taskPatterns.GENERAL).modelTier;
    if (taskType === 'MEMORY') return 'fast';
    if (complexity === 'complex') return 'reasoning';
    if (complexity === 'simple') return 'fast';
    return TIER_ORDER.includes(ruleTier) ? ruleTier : 'balanced';
  }

  resolveModel(tier, preferredProvider) {
    const requestedProvider = preferredProvider || this.plugin.config?.provider ||
      this.plugin.config?.platform || this.plugin.config?.modelProvider;
    const status = this.plugin.platformAdapter?.getStatus?.() || [];
    const firstEnabled = status.find(item => item.enabled && item.configured);
    const provider = requestedProvider || firstEnabled?.platform;

    if (provider && this.plugin.platformAdapter?.resolveModel) {
      const resolved = this.plugin.platformAdapter.resolveModel(provider, tier);
      if (resolved) return resolved;
    }

    return {
      provider: provider || 'host',
      model: this.plugin.config?.model || 'inherit',
      tier,
      source: 'host'
    };
  }

  getLocalCatalog() {
    return this.plugin.skillRegistry?.getAllSkills?.() || [];
  }

  getHostCatalog(kind) {
    const plural = kind === 'agent' ? 'availableAgents' : 'availableSkills';
    const legacyPlural = kind === 'agent' ? 'installedAgents' : 'installedSkills';
    const configured = this.plugin.config?.[plural] || this.plugin.config?.[legacyPlural] || [];
    const discovered = kind === 'agent'
      ? (this.plugin.hostCapabilityCatalog?.getAgents?.() || [])
      : (this.plugin.hostCapabilityCatalog?.getSkills?.() || []);
    const entries = [...configured, ...discovered];
    return entries.map(entry => {
      if (typeof entry === 'string') return { name: entry, source: 'host' };
      return { ...entry, source: entry.source || 'host' };
    }).filter(entry => entry.name);
  }

  scoreCapability(capability, userMessage, taskType) {
    const text = this.normalizeText(userMessage);
    const paddedText = ` ${text} `;
    let score = 0;
    const triggers = Array.isArray(capability.triggers) ? capability.triggers : [];

    for (const trigger of triggers) {
      const normalized = this.normalizeText(trigger);
      if (!normalized) continue;
      if (paddedText.includes(` ${normalized} `)) {
        score += normalized.includes(' ') ? 14 : 9;
      }
    }

    const nameWords = this.normalizeText(capability.name).split(' ').filter(word => word.length > 3);
    for (const word of nameWords) {
      if (paddedText.includes(` ${word} `)) score += 3;
    }

    const descriptionWords = this.normalizeText(capability.description)
      .split(' ')
      .filter(word => word.length > 5 && !['skill', 'agent', 'using', 'through', 'provide'].includes(word));
    for (const word of new Set(descriptionWords)) {
      if (paddedText.includes(` ${word} `)) score += 1;
    }

    const fallbackNames = this.taskPatterns[taskType]?.skills || [];
    if (fallbackNames.includes(capability.name)) score += 4;
    if (capability.category && taskType.toLowerCase() === String(capability.category).toLowerCase()) score += 2;
    return score;
  }

  rankCapabilities(catalog, userMessage, taskType) {
    return catalog
      .map(capability => ({
        capability,
        score: this.scoreCapability(capability, userMessage, taskType)
      }))
      .filter(item => item.score >= 2 && !GENERAL_FALLBACKS.has(item.capability.name))
      .sort((a, b) => b.score - a.score || (b.capability.priority || 0) - (a.capability.priority || 0) || a.capability.name.localeCompare(b.capability.name));
  }

  routeToSkill(taskType, userMessage) {
    const catalog = this.getLocalCatalog();
    if (userMessage) {
      const ranked = this.rankCapabilities(catalog, userMessage, taskType);
      if (ranked.length) return ranked.slice(0, 3).map(item => item.capability.name);
    }

    const names = new Set(catalog.map(skill => skill.name));
    const configured = (this.taskPatterns[taskType] || this.taskPatterns.GENERAL).skills;
    return configured.filter(name => names.has(name));
  }

  getRecommendedAgents(userMessage, taskType, complexity) {
    const manager = this.plugin.agentTemplateManager;
    const names = manager?.listTemplates?.() || [];
    const templates = names.map(name => {
      try { return manager.getTemplate(name); } catch (_) { return { name }; }
    });
    const localRanked = this.rankCapabilities(templates, userMessage, taskType);
    const hostRanked = this.rankCapabilities(this.getHostCatalog('agent'), userMessage, taskType);
    const fallback = {
      ARCHITECTURE: ['architect', 'planner'],
      SECURITY: ['security-review'],
      DEBUGGING: ['debugger'],
      RESEARCH: ['deep-researcher'],
      ENGINEERING: ['implementer'],
      MEMORY: ['memory-writer']
    }[taskType] || [];
    const available = new Set(names);
    let selected = localRanked.map(item => item.capability.name);
    let source = selected.length ? 'plugin' : null;
    if (!selected.length && hostRanked.length) {
      selected = hostRanked.map(item => item.capability.name);
      source = 'host';
    }
    if (!selected.length) {
      selected = fallback.filter(name => available.has(name));
      if (selected.length) source = 'plugin';
    }
    const selectedName = selected[0];
    const hostAgent = source === 'host'
      ? this.getHostCatalog('agent').find(agent => agent.name === selectedName)
      : null;
    let localAgent = null;
    if (source === 'plugin' && selectedName) {
      try { localAgent = manager.getTemplate(selectedName); } catch (_) { localAgent = null; }
    }
    return {
      names: complexity === 'simple' ? selected.slice(0, 1) : selected.slice(0, 3),
      source: source || 'host',
      sourcePath: hostAgent?.sourcePath || localAgent?.sourcePath || null
    };
  }

  shouldUseSubagent(taskType, complexity) {
    return complexity !== 'simple' && ['ENGINEERING', 'ARCHITECTURE', 'RESEARCH', 'DEBUGGING', 'SECURITY', 'DATA'].includes(taskType);
  }

  getRecommendedSkills(userMessage, options = {}) {
    const taskType = options.taskType || this.detectTaskType(userMessage);
    const complexity = options.complexity || this.estimateComplexity(userMessage, taskType);
    const modelTier = options.modelTier || this.selectModel(taskType, complexity);
    const localCatalog = this.getLocalCatalog();
    const hostCatalog = this.getHostCatalog('skill');
    const localMatches = this.rankCapabilities(localCatalog, userMessage, taskType);
    const hostMatches = this.rankCapabilities(hostCatalog, userMessage, taskType);

    let selected = localMatches.slice(0, 3).map(item => item.capability.name);
    let skillSource = selected.length ? 'plugin' : null;
    if (!selected.length && hostMatches.length) {
      selected = hostMatches.slice(0, 3).map(item => item.capability.name);
      skillSource = 'host';
    }

    if (!selected.length) {
      selected = this.routeToSkill(taskType);
      if (selected.length) skillSource = 'plugin';
    }
    if (!selected.length && localCatalog.some(skill => skill.name === 'general-assistant')) {
      selected = ['general-assistant'];
      skillSource = 'plugin';
    }
    if (!selected.length && hostCatalog.some(skill => skill.name === 'general-assistant')) {
      selected = ['general-assistant'];
      skillSource = 'host';
    }

    const agentRoute = this.getRecommendedAgents(userMessage, taskType, complexity);
    const selectedSkillRecord = skillSource === 'host'
      ? hostCatalog.find(skill => skill.name === selected[0])
      : null;
    const result = {
      activation: 'automatic',
      taskType,
      complexity,
      modelTier,
      model: this.resolveModel(modelTier, options.provider),
      skills: selected,
      skillSource: skillSource || 'host',
      skillPath: selectedSkillRecord?.sourcePath || null,
      agents: agentRoute.names,
      agentSource: agentRoute.source,
      agentPath: agentRoute.sourcePath,
      useSubagent: this.shouldUseSubagent(taskType, complexity)
    };
    this.log('TASK_ROUTE', 'Request routed against available capability catalogs', {
      taskType,
      complexity,
      skillSource: result.skillSource,
      skills: result.skills,
      agents: result.agents,
      agentSource: result.agentSource,
      modelTier,
      provider: result.model.provider
    });
    return result;
  }

  log(type, message, details) {
    this.plugin.memoryEngine?.log?.(type, message, details);
  }
}

module.exports = TaskRouter;
