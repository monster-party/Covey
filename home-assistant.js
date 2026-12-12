import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';

export function normalizeHomeAssistantConfig(input) {
  const url = String(input?.url || '').trim().replace(/\/$/, '');
  const token = String(input?.token || '').trim();
  const enabled = input?.enabled === true;
  const entityIds = Array.isArray(input?.entityIds) ? input.entityIds : [];
  if (url) {
    let parsed;
    try { parsed = new URL(url); } catch { throw new Error('Enter a valid Home Assistant address.'); }
    const host = parsed.hostname.replace(/^\[|\]$/g, '');
    const privateIp = net.isIP(host) === 4 && (/^10\./.test(host) || /^192\.168\./.test(host) || /^172\.(1[6-9]|2\d|3[01])\./.test(host) || /^127\./.test(host));
    if (!['http:', 'https:'].includes(parsed.protocol) || parsed.username || parsed.password || parsed.pathname !== '/' || parsed.search || parsed.hash || !(privateIp || host === 'localhost' || host.endsWith('.local'))) {
      throw new Error('Use a local Home Assistant address, such as http://192.168.1.20:8123.');
    }
  }
  if (token.length > 2048) throw new Error('Home Assistant token is too long.');
  if (entityIds.length > 3 || entityIds.some((id) => typeof id !== 'string' || !/^[a-z_]+\.[a-z0-9_]+$/.test(id))) {
    throw new Error('Choose up to three valid Home Assistant entities.');
  }
  return { url, token, enabled, entityIds: [...new Set(entityIds)] };
}

export function createHomeAssistantConnection(filePath) {
  let config = { url: '', token: '', enabled: false, entityIds: [] };
  if (fs.existsSync(filePath)) {
    const stored = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    if (stored?.version !== 1) throw new Error('Unsupported Home Assistant configuration.');
    config = normalizeHomeAssistantConfig(stored);
  }
  return {
    publicConfig: () => ({ url: config.url, enabled: config.enabled, configured: !!(config.url && config.token), entityIds: [...config.entityIds] }),
    save(input) {
      const next = normalizeHomeAssistantConfig({ ...input, token: input?.token || config.token });
      const temporary = `${filePath}.${process.pid}.tmp`;
      fs.mkdirSync(path.dirname(filePath), { recursive: true });
      try {
        fs.writeFileSync(temporary, `${JSON.stringify({ version: 1, ...next }, null, 2)}\n`, { mode: 0o600 });
        fs.renameSync(temporary, filePath);
        config = next;
      } finally { fs.rmSync(temporary, { force: true }); }
      return this.publicConfig();
    },
    async snapshot() {
      if (!config.enabled) return { status: 'disabled', entities: [] };
      if (!config.url || !config.token) return { status: 'unconfigured', entities: [] };
      if (!config.entityIds.length) return { status: 'empty', entities: [] };
      const entities = await Promise.all(config.entityIds.map(async (id) => {
        const response = await fetch(`${config.url}/api/states/${encodeURIComponent(id)}`, {
          headers: { Authorization: `Bearer ${config.token}` },
          signal: AbortSignal.timeout(3500),
          redirect: 'error',
        });
        if (!response.ok) throw new Error(response.status === 401 ? 'Home Assistant rejected the access token.' : `Home Assistant returned HTTP ${response.status}.`);
        const state = await response.json();
        return { id, name: String(state.attributes?.friendly_name || id).slice(0, 80), state: String(state.state || 'unknown').slice(0, 80), unit: String(state.attributes?.unit_of_measurement || '').slice(0, 16) };
      }));
      return { status: 'ready', updatedAt: new Date().toISOString(), entities };
    },
  };
}
