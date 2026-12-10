import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { loadHouseholdSettings, saveHouseholdSettings } from '../household-settings-store.js';

test('persists a normalized household weather location', () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'covey-settings-'));
  const filePath = path.join(directory, 'settings.json');
  try {
    assert.deepEqual(loadHouseholdSettings(filePath), { weatherLocation: '' });
    assert.deepEqual(
      saveHouseholdSettings(filePath, { weatherLocation: '  Dundas, Ontario, Canada  ' }),
      { weatherLocation: 'Dundas, Ontario, Canada' },
    );
    assert.deepEqual(loadHouseholdSettings(filePath), {
      weatherLocation: 'Dundas, Ontario, Canada',
    });
    if (process.platform !== 'win32') assert.equal(fs.statSync(filePath).mode & 0o777, 0o600);
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
});

test('rejects an oversized household weather location', () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'covey-settings-'));
  try {
    assert.throws(
      () => saveHouseholdSettings(path.join(directory, 'settings.json'), {
        weatherLocation: 'x'.repeat(101),
      }),
      /100 characters or fewer/,
    );
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
});
