/**
 * Reads capability metadata from common host skill and agent locations.
 * Only frontmatter is retained so routing can find installed capabilities without
 * copying their private instructions into the plugin's own catalog.
 */

const fs = require('fs');
const path = require('path');
const os = require('os');

class HostCapabilityCatalog {
  constructor(config = {}) {
    this.projectRoot = path.resolve(config.projectRoot || process.cwd());
    this.homeRoot = path.resolve(config.homeRoot || os.homedir());
    this.roots = Array.isArray(config.roots) ? config.roots : [];
    this.maxFiles = Number.isInteger(config.maxFiles) ? Math.max(1, config.maxFiles) : 4000;
    this.skills = [];
    this.agents = [];
    this.refresh();
  }

  getSearchRoots() {
    const locations = [this.projectRoot, this.homeRoot];
    const roots = [];
    for (const location of locations) {
      for (const folder of ['.claude', '.agents', '.codex', '.gemini', '.opencode']) {
        roots.push(path.join(location, folder));
      }
      roots.push(path.join(location, 'skills'));
      roots.push(path.join(location, 'agents'));
    }
    roots.push(path.join(this.homeRoot, '.claude', 'plugins', 'cache'));
    roots.push(path.join(this.homeRoot, '.codex', 'plugins', 'cache'));
    const configured = this.roots.filter(root => typeof root === 'string').map(root => path.resolve(root));
    return [...new Set([...configured, ...roots])];
  }

  refresh() {
    const skills = new Map();
    const agents = new Map();
    let visitedDirectories = 0;
    const maxDirectories = 6000;

    const inspectCapabilityDirectory = (directory, kind) => {
      let entries;
      try { entries = fs.readdirSync(directory, { withFileTypes: true }); } catch (_) { return; }
      for (const entry of entries) {
        if (kind === 'skills' && entry.isDirectory()) {
          const skillFile = path.join(directory, entry.name, 'SKILL.md');
          this.addRecord(skills, skillFile, 'skill');
          const markdownFile = path.join(directory, `${entry.name}.md`);
          this.addRecord(skills, markdownFile, 'skill');
        } else if (kind === 'agents' && entry.isFile() && entry.name.toLowerCase().endsWith('.md')) {
          this.addRecord(agents, path.join(directory, entry.name), 'agent');
        }
        if (skills.size + agents.size >= this.maxFiles) return;
      }
    };

    const walk = (directory, depth) => {
      if (depth > 6 || visitedDirectories >= maxDirectories || skills.size + agents.size >= this.maxFiles) return;
      let entries;
      try { entries = fs.readdirSync(directory, { withFileTypes: true }); } catch (_) { return; }
      visitedDirectories += 1;
      const baseName = path.basename(directory).toLowerCase();
      if (baseName === 'skills' || baseName === 'agents') {
        inspectCapabilityDirectory(directory, baseName);
        return;
      }

      for (const entry of entries) {
        if (!entry.isDirectory() || entry.name === '.git' || entry.name === 'node_modules' ||
            entry.name === 'cache' || entry.name === 'third_party' || entry.name === 'Ref' ||
            entry.name === '.worktrees' || entry.name === 'coverage' || entry.name === 'dist' ||
            entry.name === 'build') continue;
        walk(path.join(directory, entry.name), depth + 1);
        if (visitedDirectories >= maxDirectories || skills.size + agents.size >= this.maxFiles) return;
      }
    };

    for (const root of this.getSearchRoots()) {
      walk(root, 0);
      if (visitedDirectories >= maxDirectories || skills.size + agents.size >= this.maxFiles) break;
    }
    this.skills = [...skills.values()];
    this.agents = [...agents.values()];
    return { skillCount: this.skills.length, agentCount: this.agents.length };
  }

  addRecord(target, filePath, kind) {
    if (target.size >= this.maxFiles) return;
    const content = this.readRegularFile(filePath, 524288);
    if (content === null) return;
    const fields = this.parseFrontmatter(content);
    if (!fields) return;
    const name = fields.name || path.basename(filePath, '.md');
    if (!/^[a-z0-9][a-z0-9_.-]*$/i.test(name)) return;
    const record = {
      name,
      description: fields.description || `Installed ${kind} named ${name}`,
      category: fields.category || path.basename(path.dirname(filePath)),
      triggers: fields.triggers || [],
      modelTier: this.modelTier(fields.model),
      source: 'host',
      sourcePath: filePath
    };
    const key = `${name.toLowerCase()}|${path.resolve(filePath).toLowerCase()}`;
    target.set(key, record);
  }

  parseFrontmatter(content) {
    if (!content.startsWith('---')) return null;
    const end = content.indexOf('\n---', 3);
    if (end < 0) return null;
    const fields = {};
    let currentList = null;
    for (const line of content.slice(3, end).split(/\r?\n/)) {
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
        if (inlineList && ['triggers', 'tools', 'capabilities', 'tags'].includes(key)) {
          fields[key] = inlineList[1].split(',')
            .map(item => item.trim().replace(/^['"]|['"]$/g, ''))
            .filter(Boolean);
        } else {
          fields[key] = value.replace(/^['"]|['"]$/g, '');
        }
        currentList = null;
      }
    }
    return fields;
  }

  modelTier(model) {
    const value = String(model || '').toLowerCase();
    if (value.includes('opus') || value.includes('reason')) return 'reasoning';
    if (value.includes('haiku') || value.includes('flash') || value.includes('fast')) return 'fast';
    return 'balanced';
  }

  getSkills() {
    return this.skills.map(skill => ({ ...skill, triggers: [...skill.triggers] }));
  }

  getAgents() {
    return this.agents.map(agent => ({ ...agent, triggers: [...agent.triggers] }));
  }

  getSkill(name) {
    return this.skills.find(skill => skill.name.toLowerCase() === String(name || '').toLowerCase()) || null;
  }

  getAgent(name) {
    return this.agents.find(agent => agent.name.toLowerCase() === String(name || '').toLowerCase()) || null;
  }

  readInstructions(record) {
    if (!record?.sourcePath) return null;
    const content = this.readRegularFile(record.sourcePath, 262144);
    if (content === null) return null;
    if (!content.startsWith('---')) return content.trim();
    const end = content.indexOf('\n---', 3);
    return end < 0 ? content.trim() : content.slice(end + 4).trim();
  }

  readRegularFile(filePath, maxBytes) {
    let descriptor;
    try {
      const noFollow = fs.constants.O_NOFOLLOW || 0;
      descriptor = fs.openSync(filePath, fs.constants.O_RDONLY | noFollow);
      const openedStats = fs.fstatSync(descriptor);
      if (!openedStats.isFile() || openedStats.size > maxBytes) {
        return null;
      }

      if (!noFollow) {
        const currentPathStats = fs.lstatSync(filePath);
        if (!currentPathStats.isFile() || currentPathStats.isSymbolicLink() ||
            openedStats.dev !== currentPathStats.dev || openedStats.ino !== currentPathStats.ino) {
          return null;
        }
      }

      const chunks = [];
      let totalBytes = 0;
      while (totalBytes <= maxBytes) {
        const chunk = Buffer.alloc(Math.min(8192, maxBytes + 1 - totalBytes));
        const bytesRead = fs.readSync(descriptor, chunk, 0, chunk.length, null);
        if (bytesRead === 0) break;
        totalBytes += bytesRead;
        if (totalBytes > maxBytes) return null;
        chunks.push(chunk.subarray(0, bytesRead));
      }

      return Buffer.concat(chunks, totalBytes).toString('utf8').replace(/^\uFEFF/, '');
    } catch (_) {
      return null;
    } finally {
      if (descriptor !== undefined) {
        try { fs.closeSync(descriptor); } catch (_) { /* already closed */ }
      }
    }
  }

  getSkillInstructions(name) {
    return this.readInstructions(this.getSkill(name));
  }

  getAgentInstructions(name) {
    return this.readInstructions(this.getAgent(name));
  }
}

module.exports = HostCapabilityCatalog;
