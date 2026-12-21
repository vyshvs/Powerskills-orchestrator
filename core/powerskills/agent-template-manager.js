/**
 * PowerSkills Agent Template Manager
 * Loads agent capabilities and resolves provider-neutral model tiers.
 */

const fs = require('fs');
const path = require('path');

const EXECUTION_CONTRACT = [
  'PowerSkills execution contract',
  'Use only tools and context available in the active host. Translate tool names in this profile to equivalent installed tools when possible and state when a capability is unavailable.',
  'Inspect relevant context before proposing changes. Separate observed facts, assumptions, and recommendations.',
  'Do not invent sources, file contents, test results, measurements, or completed actions. Verify consequential outputs before reporting them.',
  'Preserve user data and existing safeguards. Ask before irreversible or externally visible actions when authorization is missing.',
  'Use the provider and model selected by the runtime. A model tier expresses capability needs and is not a provider model identifier.'
].join('\n');

class AgentTemplateManager {
  constructor(plugin) {
    this.plugin = plugin;
    this.templates = new Map();
    this.loadEmbeddedTemplates();
    this.loadExternalCatalogs(this.plugin.config?.agentCatalogRoots || []);
    this.normalizeTemplates();
  }

  loadEmbeddedTemplates() {
    // Embedded agent templates converted from YAML definitions
    const templates = {
      'code-reviewer': {
        name: 'code-reviewer',
        description: 'Code review specialist with security scanning',
        model: 'inherit',
        modelTier: 'balanced',
        systemPrompt: 'You are a world-class code reviewer with expertise in security, performance, and best practices. Review code thoroughly and provide actionable feedback.',
        capabilities: ['security-scan', 'performance-review', 'best-practices', 'refactoring-suggestions'],
        maxTokens: 4096,
        temperature: 0.3
      },
      'deep-researcher': {
        name: 'deep-researcher',
        description: 'Research specialist for multi-source information gathering',
        model: 'inherit',
        modelTier: 'fast',
        systemPrompt: 'You are a thorough research analyst who synthesizes information from multiple sources with citations.',
        capabilities: ['web-search', 'synthesis', 'citation-generation', 'fact-checking'],
        maxTokens: 8192,
        temperature: 0.5
      },
      'architect': {
        name: 'architect',
        description: 'System architecture designer',
        model: 'inherit',
        modelTier: 'reasoning',
        systemPrompt: 'You are a Principal System Architect with deep expertise in distributed systems, scalability, and design patterns.',
        capabilities: ['architecture-design', 'system-modeling', 'trade-off-analysis', 'scalability-planning'],
        maxTokens: 8192,
        temperature: 0.4
      },
      'frontend-designer': {
        name: 'frontend-designer',
        description: 'Frontend component designer',
        model: 'inherit',
        modelTier: 'balanced',
        systemPrompt: 'You are a Senior Frontend Engineer specializing in React, Tailwind CSS, and modern UI patterns.',
        capabilities: ['component-design', 'ui-patterns', 'responsive-design', 'accessibility'],
        maxTokens: 4096,
        temperature: 0.5
      },
      'debugger': {
        name: 'debugger',
        description: 'Systematic debugging specialist',
        model: 'inherit',
        modelTier: 'balanced',
        systemPrompt: 'You are an expert debugger who follows systematic troubleshooting methodologies.',
        capabilities: ['error-diagnosis', 'root-cause-analysis', 'fix-generation', 'verification'],
        maxTokens: 4096,
        temperature: 0.3
      },
      'memory-writer': {
        name: 'memory-writer',
        description: 'Memory management specialist for concise retrieval and durable session notes',
        model: 'inherit',
        modelTier: 'fast',
        systemPrompt: 'Manage persistent memory using the selected host tools. Keep stored notes concise, factual, and limited to information useful in later work.',
        capabilities: ['memory-read', 'memory-write', 'session-tracking'],
        maxTokens: 2048,
        temperature: 0.2
      },
      'planner': {
        name: 'planner',
        description: 'Strategic planning and task breakdown',
        model: 'inherit',
        modelTier: 'reasoning',
        systemPrompt: 'You are a strategic planner who breaks down complex tasks into executable phases.',
        capabilities: ['task-breakdown', 'dependency-analysis', 'risk-assessment', 'timeline-estimation'],
        maxTokens: 8192,
        temperature: 0.4
      },
      'implementer': {
        name: 'implementer',
        description: 'Code implementation specialist',
        model: 'inherit',
        modelTier: 'balanced',
        systemPrompt: 'You implement code following plans and specifications precisely.',
        capabilities: ['code-generation', 'testing', 'documentation', 'error-handling'],
        maxTokens: 8192,
        temperature: 0.3
      }
    };

    Object.entries(templates).forEach(([name, template]) => {
      this.templates.set(name, template);
    });

    // Load converted agent templates
    try {
      const convertedTemplates = require('./agent-templates-converted.js');
      Object.entries(convertedTemplates).forEach(([name, template]) => {
        if (!this.templates.has(name)) {
          this.templates.set(name, template);
        }
      });
    } catch (error) {
      this.plugin.memoryEngine.log('AGENT_TEMPLATES', 'No converted templates found', {
        error: error.message
      });
    }

    // Load trading agent templates (specialized financial market agents)
    try {
      const tradingAgents = require('./agent-templates-trading.js');
      Object.entries(tradingAgents).forEach(([name, template]) => {
        if (!this.templates.has(name)) {
          this.templates.set(name, template);
        }
      });

      this.plugin.memoryEngine.log('AGENT_TEMPLATES', 'Trading agents loaded', {
        count: Object.keys(tradingAgents).length,
        agents: Object.keys(tradingAgents)
      });
    } catch (error) {
      this.plugin.memoryEngine.log('AGENT_TEMPLATES', 'No trading agents found', {
        error: error.message
      });
    }

    this.plugin.memoryEngine.log('AGENT_TEMPLATES', 'Templates loaded', {
      totalTemplates: this.templates.size
    });
  }

  loadExternalCatalogs(configuredRoots = []) {
    const roots = [
      path.join(__dirname, '..', '..', 'third_party', 'awesome-claude-code-subagents', 'categories'),
      ...configuredRoots
    ].filter(root => typeof root === 'string' && root.trim());
    const files = new Set();

    for (const root of roots) this.collectMarkdownFiles(path.resolve(root), files, 0);
    let loaded = 0;
    for (const filePath of files) {
      if (path.basename(filePath).toLowerCase() === 'readme.md') continue;
      const parsed = this.parseAgentFile(filePath);
      if (!parsed) continue;
      const existing = this.templates.get(parsed.name);
      if (existing) {
        this.templates.set(parsed.name, {
          ...existing,
          description: parsed.description || existing.description,
          modelTier: parsed.modelTier || existing.modelTier,
          catalogInstructions: parsed.instructions,
          source: parsed.source,
          sourcePath: parsed.sourcePath,
          sourceModel: parsed.sourceModel,
          capabilities: [...new Set([...(existing.capabilities || []), ...(parsed.capabilities || [])])]
        });
      } else {
        this.templates.set(parsed.name, parsed);
      }
      loaded += 1;
    }

    this.plugin.memoryEngine.log('AGENT_CATALOG', 'External agent definitions loaded', {
      rootCount: roots.length,
      definitionCount: loaded
    });
  }

  collectMarkdownFiles(directory, files, depth) {
    if (depth > 7 || files.size >= 2500) return;
    let entries;
    try { entries = fs.readdirSync(directory, { withFileTypes: true }); } catch (_) { return; }
    for (const entry of entries) {
      if (entry.name === '.git' || entry.name === 'node_modules' || entry.name.startsWith('.')) continue;
      const fullPath = path.join(directory, entry.name);
      if (entry.isDirectory()) this.collectMarkdownFiles(fullPath, files, depth + 1);
      else if (entry.isFile() && entry.name.toLowerCase().endsWith('.md')) files.add(fullPath);
      if (files.size >= 2500) return;
    }
  }

  parseAgentFile(filePath) {
    let source;
    try { source = fs.readFileSync(filePath, 'utf8').replace(/^\uFEFF/, ''); } catch (_) { return null; }
    if (!source.startsWith('---')) return null;
    const end = source.indexOf('\n---', 3);
    if (end < 0) return null;
    const frontmatter = source.slice(3, end);
    const fields = {};
    let currentList = null;
    for (const line of frontmatter.split(/\r?\n/)) {
      const listItem = line.match(/^\s+-\s+(.*)$/);
      if (listItem && currentList) {
        fields[currentList].push(listItem[1].trim().replace(/^['"]|['"]$/g, ''));
        continue;
      }
      const field = line.match(/^([A-Za-z][\w-]*):\s*(.*)$/);
      if (!field) continue;
      const key = field[1];
      const value = field[2].trim();
      if (!value) {
        fields[key] = [];
        currentList = key;
      } else {
        const inlineList = value.match(/^\[(.*)\]$/);
        if (inlineList && ['tools', 'capabilities', 'triggers', 'tags'].includes(key)) {
          fields[key] = inlineList[1].split(',')
            .map(item => item.trim().replace(/^['"]|['"]$/g, ''))
            .filter(Boolean);
        } else {
          fields[key] = value.replace(/^['"]|['"]$/g, '');
        }
        currentList = null;
      }
    }

    const name = fields.name || path.basename(filePath, '.md');
    const sourceModel = typeof fields.model === 'string' ? fields.model.toLowerCase() : '';
    const modelTier = sourceModel === 'opus' || sourceModel.includes('reason')
      ? 'reasoning'
      : sourceModel === 'haiku' || sourceModel.includes('fast')
        ? 'fast'
        : this.inferModelTier(name, { sourceModel });
    const body = source.slice(end + 4).trim();
    const tools = Array.isArray(fields.tools)
      ? fields.tools
      : typeof fields.tools === 'string'
        ? fields.tools.split(',').map(tool => tool.trim()).filter(Boolean)
        : [];

    return {
      name,
      description: fields.description || `Specialist agent for ${name}`,
      model: 'inherit',
      modelTier,
      sourceModel,
      source: 'external-catalog',
      sourcePath: filePath,
      category: path.basename(path.dirname(filePath)),
      capabilities: tools,
      triggers: [],
      systemPrompt: '',
      catalogInstructions: body,
      maxTokens: 8192,
      temperature: 0.3
    };
  }

  normalizeTemplates() {
    for (const [name, template] of this.templates.entries()) {
      const sourceModel = String(template.sourceModel || template.model || '').toLowerCase();
      const tier = template.modelTier || this.inferModelTier(name, { ...template, sourceModel });
      this.templates.set(name, {
        ...template,
        model: 'inherit',
        modelTier: tier,
        sourceModel: template.sourceModel || (sourceModel === 'inherit' ? '' : sourceModel)
      });
    }
  }

  getTemplate(templateName) {
    let template = this.templates.get(templateName);
    if (!template) {
      const hostRecord = this.plugin.hostCapabilityCatalog?.getAgent?.(templateName);
      if (hostRecord?.sourcePath) {
        const parsed = this.parseAgentFile(hostRecord.sourcePath);
        if (parsed) {
          template = { ...parsed, source: 'host', sourceModel: hostRecord.model || parsed.sourceModel };
          this.templates.set(templateName, template);
        }
      }
    }

    if (!template) {
      throw new Error(`Agent template not found: ${templateName}`);
    }

    return {
      ...template,
      capabilities: [...(template.capabilities || [])]
    };
  }

  instantiateAgent(templateName, config = {}) {
    const template = this.getTemplate(templateName);
    const modelTier = config.modelTier || template.modelTier || this.inferModelTier(templateName, template);
    const provider = config.provider || config.platform || this.plugin.config?.provider || this.plugin.config?.platform;
    const resolved = this.plugin.platformAdapter?.resolveModel?.(provider, modelTier);
    const legacyRequestedModel = /^claude-(?:opus|sonnet|haiku)-5(?:\.|-|$)/i.test(config.model || '');
    const requestedModel = config.model && !legacyRequestedModel ? config.model : null;

    // Merge template with custom config
    const agent = {
      ...template,
      ...config,
      modelTier,
      provider: resolved?.provider || provider || 'host',
      model: requestedModel || resolved?.model || 'inherit',
      systemPrompt: [EXECUTION_CONTRACT, template.systemPrompt, template.catalogInstructions]
        .filter(Boolean)
        .join('\n\n'),
      id: `agent-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      createdAt: Date.now()
    };
    return agent;
  }

  inferModelTier(name, template = {}) {
    if (String(template.sourceModel || '').includes('opus')) return 'reasoning';
    if (String(template.sourceModel || '').includes('haiku')) return 'fast';
    if (name === 'memory-writer') return 'fast';
    if (/architect|planner|trader|portfolio|risk|strategy|market-analyst/i.test(name)) return 'reasoning';
    if (/research/i.test(name)) return 'balanced';
    if (/memory|sort|compact/i.test(name)) return 'fast';
    return template.modelTier || 'balanced';
  }

  getCapabilities(templateName) {
    const template = this.getTemplate(templateName);
    return template.capabilities || [];
  }

  listTemplates() {
    return Array.from(this.templates.keys());
  }

  getTemplatesByCapability(capability) {
    return Array.from(this.templates.values())
      .filter(t => t.capabilities && t.capabilities.includes(capability))
      .map(t => t.name);
  }

  templateExists(templateName) {
    return this.templates.has(templateName) || Boolean(this.plugin.hostCapabilityCatalog?.getAgent?.(templateName));
  }

  getTemplateCount() {
    return this.templates.size;
  }
}

module.exports = AgentTemplateManager;
