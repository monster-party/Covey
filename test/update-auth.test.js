import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { ensureUpdateToken } from '../update-auth.js';

const rootDirectory = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

test('generates one private update key and reuses it across starts', () => {
  const dataDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'covey-update-key-'));
  try {
    const first = ensureUpdateToken(dataDirectory);
    const second = ensureUpdateToken(dataDirectory);
    assert.match(first, /^[a-f0-9]{64}$/);
    assert.equal(second, first);
    if (process.platform !== 'win32') {
      assert.equal(fs.statSync(path.join(dataDirectory, '.update-key')).mode & 0o077, 0);
    }
  } finally {
    fs.rmSync(dataDirectory, { recursive: true, force: true });
  }
});

test('rejects a symlink in place of the stored update key', { skip: process.platform === 'win32' }, () => {
  const dataDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'covey-update-key-'));
  try {
    fs.symlinkSync(path.join(dataDirectory, 'elsewhere'), path.join(dataDirectory, '.update-key'));
    assert.throws(() => ensureUpdateToken(dataDirectory), /regular file/);
  } finally {
    fs.rmSync(dataDirectory, { recursive: true, force: true });
  }
});

test('keeps an existing environment key when switching to automatic storage', () => {
  const dataDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'covey-update-key-'));
  try {
    const configured = 'b'.repeat(64);
    assert.equal(ensureUpdateToken(dataDirectory, configured), configured);
    assert.equal(ensureUpdateToken(dataDirectory), configured);
  } finally {
    fs.rmSync(dataDirectory, { recursive: true, force: true });
  }
});

test('shows the key locally without requiring iCloud credentials', () => {
  const dataDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'covey-update-key-'));
  try {
    const run = () => spawnSync(process.execPath, ['server-entry.js', '--show-update-key'], {
      cwd: rootDirectory,
      env: { ...process.env, COVEY_DATA_DIR: dataDirectory, ICLOUD_EMAIL: '', ICLOUD_APP_PASSWORD: '' },
      encoding: 'utf8',
    });
    const first = run();
    const second = run();
    assert.equal(first.status, 0, first.stderr);
    assert.equal(second.status, 0, second.stderr);
    assert.match(first.stdout.trim(), /^[a-f0-9]{64}$/);
    assert.equal(second.stdout, first.stdout);
  } finally {
    fs.rmSync(dataDirectory, { recursive: true, force: true });
  }
});
