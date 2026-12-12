import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { createHomeAssistantConnection, normalizeHomeAssistantConfig } from '../home-assistant.js';

test('keeps Home Assistant credentials private and validates local connections', () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'covey-home-'));
  try {
    const file = path.join(directory, 'home-assistant.json');
    const connection = createHomeAssistantConnection(file);
    const visible = connection.save({ url: 'http://192.168.1.15:8123', token: 'secret', enabled: true, entityIds: ['sensor.temperature'] });
    assert.equal(visible.configured, true);
    assert.equal(visible.enabled, true);
    assert.equal('token' in visible, false);
    assert.equal(createHomeAssistantConnection(file).publicConfig().entityIds[0], 'sensor.temperature');
    connection.save({ ...visible, enabled: false });
    assert.equal(connection.publicConfig().enabled, false);
    assert.throws(() => normalizeHomeAssistantConfig({ url: 'https://example.com', token: 'secret' }), /local Home Assistant address/);
    assert.throws(() => normalizeHomeAssistantConfig({ url: 'http://192.168.1.15:8123/admin', token: 'secret' }), /local Home Assistant address/);
    if (process.platform !== 'win32') assert.equal(fs.statSync(file).mode & 0o777, 0o600);
  } finally { fs.rmSync(directory, { recursive: true, force: true }); }
});
