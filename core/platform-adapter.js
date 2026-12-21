/**
 * Platform Adapter
 * Provides provider-specific request formats over a shared HTTP transport.
 */

const http = require('http');
const https = require('https');
const { URL } = require('url');

class PlatformAdapter {
  constructor(config = {}) {
    const anthropicConfig = config.anthropic || config.claude || {};
    this.platforms = {
      openai: this.normalizeProviderConfig(config.openai, 'https://api.openai.com/v1'),
      claude: this.normalizeProviderConfig(anthropicConfig, 'https://api.anthropic.com/v1'),
      antigravity: this.normalizeProviderConfig(config.antigravity, null),
      custom: this.normalizeProviderConfig(config.custom, null)
    };
  }

  normalizeProviderConfig(config = {}, baseUrl) {
    const availableModels = Array.isArray(config.availableModels)
      ? [...new Set(config.availableModels.filter(model => typeof model === 'string' && model.trim()))]
      : Array.isArray(config.models)
        ? [...new Set(config.models.filter(model => typeof model === 'string' && model.trim()))]
        : [];
    const defaultModel = typeof config.defaultModel === 'string' && config.defaultModel.trim()
      ? config.defaultModel.trim()
      : null;
    if (defaultModel && !availableModels.includes(defaultModel)) availableModels.push(defaultModel);
    for (const modelOrModels of Object.values(config.modelTiers || config.modelsByTier || {})) {
      const models = Array.isArray(modelOrModels) ? modelOrModels : [modelOrModels];
      for (const model of models) {
        if (typeof model === 'string' && model.trim() && !availableModels.includes(model.trim())) {
          availableModels.push(model.trim());
        }
      }
    }

    return {
      enabled: config.enabled === true,
      apiKey: config.apiKey || null,
      baseUrl: config.baseUrl || baseUrl,
      defaultModel,
      availableModels,
      modelTiers: { ...(config.modelTiers || config.modelsByTier || {}) },
      requestTimeoutMs: Number.isFinite(config.requestTimeoutMs)
        ? Math.max(1000, Math.min(config.requestTimeoutMs, 300000))
        : 60000,
      maxResponseBytes: Number.isFinite(config.maxResponseBytes)
        ? Math.max(1024, Math.min(config.maxResponseBytes, 104857600))
        : 10485760
    };
  }

  normalizePlatform(platform) {
    const value = String(platform || '').toLowerCase();
    if (value === 'anthropic' || value === 'claude') return 'claude';
    if (value === 'openai-compatible' || value === 'openai_compatible') return 'custom';
    return value;
  }

  buildEndpoint(baseUrl, method) {
    if (typeof baseUrl !== 'string' || !baseUrl.trim()) {
      throw new Error('Provider base URL must be configured before making a request');
    }
    const route = String(method || '').replace(/^\/+/, '');
    if (!route || route.split('/').some(part => part === '..') || /^[a-z]+:\/\//i.test(route)) {
      throw new Error('Provider method must be a relative endpoint path');
    }
    return `${baseUrl.replace(/\/+$/, '')}/${route}`;
  }

  async call(platform, method, params = {}) {
    platform = this.normalizePlatform(platform);
    if (!this.platforms[platform]?.enabled) {
      throw new Error(`Platform ${platform} is not enabled`);
    }

    const platformConfig = this.platforms[platform];

    switch (platform) {
      case 'openai':
        return await this.callOpenAI(method, params, platformConfig, 'openai');
      case 'custom':
        return await this.callOpenAI(method, params, platformConfig, 'custom');
      case 'claude':
        return await this.callClaude(method, params, platformConfig, 'anthropic');
      case 'antigravity':
        return await this.callAntigravity(method, params, platformConfig, 'antigravity');
      default:
        throw new Error(`Unsupported platform: ${platform}`);
    }
  }

  async callOpenAI(method, params, config, provider = 'openai') {
    const headers = {
      'Content-Type': 'application/json'
    };
    if (config.apiKey) headers.Authorization = `Bearer ${config.apiKey}`;

    const body = {
      model: params.model || config.defaultModel,
      messages: params.messages || [],
      temperature: params.temperature ?? 0.7,
      max_tokens: params.maxTokens ?? 2000,
      ...params.options
    };

    return await this.makeRequest(
      this.buildEndpoint(config.baseUrl, method),
      'POST',
      headers,
      body,
      provider,
      config
    );
  }

  async callClaude(method, params, config, provider = 'anthropic') {
    const headers = {
      'Content-Type': 'application/json',
      'x-api-key': config.apiKey,
      'anthropic-version': '2023-06-01'
    };

    const body = {
      model: params.model || config.defaultModel,
      messages: (params.messages || []).filter(message => message.role !== 'system'),
      max_tokens: params.maxTokens || 4096,
      temperature: params.temperature ?? 1.0,
      ...params.options
    };
    const systemText = params.system || (params.messages || [])
      .filter(message => message.role === 'system')
      .map(message => message.content)
      .join('\n');
    if (systemText) body.system = systemText;

    return await this.makeRequest(
      this.buildEndpoint(config.baseUrl, method),
      'POST',
      headers,
      body,
      provider,
      config
    );
  }

  async callAntigravity(method, params, config, provider = 'antigravity') {
    const headers = {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${config.apiKey}`
    };

    const body = {
      model: params.model || config.defaultModel,
      prompt: params.prompt || '',
      context: params.context || [],
      settings: params.settings || {},
      ...params.options
    };

    return await this.makeRequest(
      this.buildEndpoint(config.baseUrl, method),
      'POST',
      headers,
      body,
      provider,
      config
    );
  }

  async makeRequest(url, method, headers, body, providerHint = null, config = {}) {
    let target;
    try {
      target = new URL(url);
    } catch (_) {
      throw new Error('Provider base URL is missing or invalid');
    }
    if (!['http:', 'https:'].includes(target.protocol)) {
      throw new Error('Provider URL must use HTTP or HTTPS');
    }
    if (target.username || target.password) {
      throw new Error('Provider URL must not contain embedded credentials');
    }

    const transport = target.protocol === 'https:' ? https : http;
    const requestBody = body === undefined ? null : Buffer.from(JSON.stringify(body));
    const safeHeaders = { ...headers };
    if (requestBody && !Object.keys(safeHeaders).some(name => name.toLowerCase() === 'content-length')) {
      safeHeaders['Content-Length'] = requestBody.length;
    }
    const timeoutMs = config.requestTimeoutMs || 60000;
    const maxResponseBytes = config.maxResponseBytes || 10485760;

    return new Promise((resolve, reject) => {
      const request = transport.request(target, {
        method,
        headers: safeHeaders
      }, response => {
        const chunks = [];
        let receivedBytes = 0;
        response.on('data', chunk => {
          receivedBytes += chunk.length;
          if (receivedBytes > maxResponseBytes) {
            request.destroy(new Error('Provider response exceeds the configured size limit'));
            return;
          }
          chunks.push(chunk);
        });
        response.on('error', error => reject(new Error(`Provider response failed: ${error.message}`)));
        response.on('end', () => {
          const responseText = Buffer.concat(chunks).toString('utf8');
          let data = responseText;
          try { data = responseText ? JSON.parse(responseText) : null; } catch (_) { /* keep text */ }
          const status = response.statusCode || 0;
          if (status < 200 || status >= 300) {
            reject(new Error(`Provider returned HTTP ${status}`));
            return;
          }
          resolve({
            success: true,
            platform: providerHint || this.detectPlatform(target.href),
            status,
            data
          });
        });
      });

      request.setTimeout(timeoutMs, () => request.destroy(new Error('Provider request timed out')));
      request.on('error', error => reject(new Error(`Provider request failed: ${error.message}`)));
      if (requestBody) request.write(requestBody);
      request.end();
    });
  }

  detectPlatform(url) {
    if (url.includes('openai')) return 'openai';
    if (url.includes('anthropic')) return 'claude';
    if (url.includes('antigravity')) return 'antigravity';
    return 'unknown';
  }

  async stream(platform, method, params = {}, callback) {
    platform = this.normalizePlatform(platform);
    if (!this.platforms[platform]?.enabled) {
      throw new Error(`Platform ${platform} is not enabled`);
    }

    // Streaming implementation placeholder
    // In production, this would handle SSE or WebSocket streams
    const chunks = this.simulateStream(params);

    for (const chunk of chunks) {
      await callback(chunk);
      await this.sleep(50);
    }

    return { complete: true, chunks: chunks.length };
  }

  simulateStream(params) {
    // Simulate streaming response
    const response = JSON.stringify(params);
    const chunkSize = 50;
    const chunks = [];

    for (let i = 0; i < response.length; i += chunkSize) {
      chunks.push({
        chunk: response.substring(i, i + chunkSize),
        index: Math.floor(i / chunkSize),
        timestamp: Date.now()
      });
    }

    return chunks;
  }

  async validateCredentials(platform) {
    platform = this.normalizePlatform(platform);
    if (!this.platforms[platform]) {
      return { valid: false, error: 'Platform not found' };
    }

    const config = this.platforms[platform];

    if (!config.enabled) {
      return { valid: false, error: 'Platform not enabled' };
    }

    if (!config.apiKey) {
      return { valid: false, error: 'API key not configured' };
    }

    // In production, make a test API call
    return { valid: true, platform, model: config.defaultModel };
  }

  async getAvailableModels(platform) {
    const normalized = this.normalizePlatform(platform);
    if (!this.platforms[normalized]?.enabled) return [];
    return [...this.platforms[normalized].availableModels];
  }

  resolveModel(platform, tier = 'balanced') {
    const normalized = this.normalizePlatform(platform);
    const config = this.platforms[normalized];
    if (!config?.enabled) return null;

    const configured = config.modelTiers[tier];
    const candidates = Array.isArray(configured) ? configured : configured ? [configured] : [];
    const selectedTierModel = candidates.find(model => config.availableModels.includes(model));
    const model = selectedTierModel || config.defaultModel;
    if (!model) return null;
    return {
      provider: normalized === 'claude' ? 'anthropic' : normalized,
      model,
      tier,
      source: selectedTierModel ? 'configured-tier' : 'configured-default'
    };
  }

  configurePlatform(platform, config) {
    const normalized = this.normalizePlatform(platform);
    if (!this.platforms[normalized]) {
      throw new Error(`Platform ${platform} not found`);
    }

    // Validate config to prevent injection
    const validatedConfig = {};

    if (config.enabled !== undefined) {
      if (typeof config.enabled !== 'boolean') {
        throw new Error('enabled must be a boolean');
      }
      validatedConfig.enabled = config.enabled;
    }

    if (config.apiKey !== undefined) {
      if (typeof config.apiKey !== 'string') {
        throw new Error('apiKey must be a string');
      }
      validatedConfig.apiKey = config.apiKey;
    }

    if (config.baseUrl !== undefined) {
      if (typeof config.baseUrl !== 'string') {
        throw new Error('baseUrl must be a string');
      }
      validatedConfig.baseUrl = config.baseUrl;
    }

    if (config.defaultModel !== undefined) {
      if (typeof config.defaultModel !== 'string') {
        throw new Error('defaultModel must be a string');
      }
      validatedConfig.defaultModel = config.defaultModel;
    }

    if (config.availableModels !== undefined || config.models !== undefined) {
      const models = config.availableModels !== undefined ? config.availableModels : config.models;
      if (!Array.isArray(models) || models.some(model => typeof model !== 'string' || !model.trim())) {
        throw new Error('availableModels must be an array of non-empty model names');
      }
      validatedConfig.availableModels = [...new Set(models.map(model => model.trim()))];
    }

    if (config.modelTiers !== undefined || config.modelsByTier !== undefined) {
      const tiers = config.modelTiers !== undefined ? config.modelTiers : config.modelsByTier;
      if (!tiers || typeof tiers !== 'object' || Array.isArray(tiers)) {
        throw new Error('modelTiers must be an object of tier names to model names');
      }
      const normalizedTiers = {};
      for (const [tier, models] of Object.entries(tiers)) {
        if (typeof models !== 'string' && !Array.isArray(models)) {
          throw new Error(`modelTiers.${tier} must be a model name or array of model names`);
        }
        const values = Array.isArray(models) ? models : [models];
        if (values.some(model => typeof model !== 'string' || !model.trim())) {
          throw new Error(`modelTiers.${tier} contains an invalid model name`);
        }
        normalizedTiers[tier] = Array.isArray(models) ? [...values] : models;
      }
      validatedConfig.modelTiers = normalizedTiers;
    }

    for (const option of ['requestTimeoutMs', 'maxResponseBytes']) {
      if (config[option] !== undefined) {
        if (!Number.isFinite(config[option]) || config[option] <= 0) {
          throw new Error(`${option} must be a positive number`);
        }
        const minimum = option === 'requestTimeoutMs' ? 1000 : 1024;
        const maximum = option === 'requestTimeoutMs' ? 300000 : 104857600;
        validatedConfig[option] = Math.max(minimum, Math.min(config[option], maximum));
      }
    }

    this.platforms[normalized] = {
      ...this.platforms[normalized],
      ...validatedConfig
    };

    const active = this.platforms[normalized];
    const declaredModels = [...active.availableModels];
    if (active.defaultModel && !declaredModels.includes(active.defaultModel)) declaredModels.push(active.defaultModel);
    for (const modelOrModels of Object.values(active.modelTiers || {})) {
      const models = Array.isArray(modelOrModels) ? modelOrModels : [modelOrModels];
      for (const model of models) {
        if (typeof model === 'string' && model.trim() && !declaredModels.includes(model.trim())) declaredModels.push(model.trim());
      }
    }
    active.availableModels = declaredModels;

    return { ...active, availableModels: [...active.availableModels] };
  }

  disablePlatform(platform) {
    platform = this.normalizePlatform(platform);
    if (this.platforms[platform]) {
      this.platforms[platform].enabled = false;
    }
  }

  enablePlatform(platform) {
    platform = this.normalizePlatform(platform);
    if (this.platforms[platform]) {
      this.platforms[platform].enabled = true;
    }
  }

  getStatus() {
    return Object.entries(this.platforms).map(([name, config]) => ({
      platform: name === 'claude' ? 'anthropic' : name,
      enabled: config.enabled,
      configured: !!config.apiKey,
      model: config.defaultModel,
      availableModels: [...config.availableModels],
      modelTiers: { ...config.modelTiers }
    }));
  }

  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

module.exports = PlatformAdapter;
