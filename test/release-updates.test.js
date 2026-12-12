import assert from 'node:assert/strict';
import test from 'node:test';
import { compareVersions, createReleaseUpdateService, ReleaseUpdateError } from '../release-updates.js';

const releaseResponse = (overrides = {}) => ({
  ok: true,
  async json() {
    return {
      tag_name: 'v0.14.0',
      body: 'A calmer update flow.',
      html_url: 'https://github.com/monster-party/Covey/releases/tag/v0.14.0',
      published_at: '2026-12-10T12:00:00Z',
      draft: false,
      prerelease: false,
      ...overrides,
    };
  },
});

test('compares release versions numerically', () => {
  assert.equal(compareVersions('0.14.0', '0.13.9'), 1);
  assert.equal(compareVersions('v1.0.0', '1.0.0'), 0);
  assert.equal(compareVersions('0.12.0', '0.13.0'), -1);
  assert.equal(compareVersions('0.15.0-beta.2', '0.15.0-beta.1'), 1);
  assert.equal(compareVersions('0.15.0-beta.1', '0.15.0'), -1);
  assert.equal(compareVersions('0.15.0', '0.15.0-beta.9'), 1);
});

test('stable installs ignore betas while beta installs find the newest eligible release', async () => {
  const releases = [
    { ...(await releaseResponse({ tag_name: '0.15.0-beta.1', prerelease: true }).json()) },
    { ...(await releaseResponse({ tag_name: '0.14.1' }).json()) },
    { ...(await releaseResponse({ tag_name: '0.15.0-beta.2', prerelease: true }).json()) },
  ];
  const beta = createReleaseUpdateService({
    currentVersion: '0.14.1', channel: 'beta',
    fetchImpl: async (url) => {
      assert.match(url, /releases\?per_page=30$/);
      return { ok: true, json: async () => releases };
    },
  });
  assert.equal((await beta.check()).latestVersion, '0.15.0-beta.2');
  assert.equal((await beta.check()).channel, 'beta');
  const stable = createReleaseUpdateService({
    currentVersion: '0.14.1',
    fetchImpl: async (url) => {
      assert.match(url, /releases\/latest$/);
      return releaseResponse({ tag_name: '0.14.1' });
    },
  });
  assert.equal((await stable.check()).updateAvailable, false);
});

test('switching update channels persists the choice and clears the previous release cache', async () => {
  const requests = [];
  const saved = [];
  const service = createReleaseUpdateService({
    currentVersion: '0.14.3',
    saveChannel: (channel) => saved.push(channel),
    fetchImpl: async (url) => {
      requests.push(url);
      return url.endsWith('/latest')
        ? releaseResponse({ tag_name: '0.14.3' })
        : { ok: true, json: async () => [await releaseResponse({ tag_name: '0.15.0-beta.1', prerelease: true }).json()] };
    },
  });
  assert.equal((await service.check()).updateAvailable, false);
  service.setChannel('beta');
  assert.equal((await service.check()).latestVersion, '0.15.0-beta.1');
  assert.deepEqual(saved, ['beta']);
  assert.equal(requests.length, 2);
  assert.throws(() => service.setChannel('preview'), /Choose Stable or Beta/);
});

test('reports published GitHub releases and caches checks', async () => {
  let requests = 0;
  const service = createReleaseUpdateService({
    currentVersion: '0.13.0',
    fetchImpl: async () => {
      requests += 1;
      return releaseResponse();
    },
    logger: { warn() {} },
  });
  const first = await service.check();
  const second = await service.check();
  assert.equal(first.updateAvailable, true);
  assert.equal(first.latestVersion, '0.14.0');
  assert.equal(first.releaseTag, 'v0.14.0');
  assert.equal(first.releaseNotes, 'A calmer update flow.');
  assert.equal(first.updateMode, 'manual');
  assert.deepEqual(second, first);
  assert.equal(requests, 1);
});

test('starts only an administrator-configured update command', async () => {
  let executed = null;
  const service = createReleaseUpdateService({
    currentVersion: '0.13.0',
    updateCommand: '/opt/covey/update',
    fetchImpl: async () => releaseResponse(),
    execImpl(command, options, callback) {
      executed = { command, options };
      callback(null, 'updated', '');
    },
  });
  const result = await service.apply('0.14.0');
  assert.equal(result.accepted, true);
  assert.equal(executed.command, '/opt/covey/update');
  assert.equal(executed.options.env.COVEY_TARGET_VERSION, '0.14.0');
  assert.equal(executed.options.env.COVEY_RELEASE_TAG, 'v0.14.0');
});

test('rejects in-app installation for unmanaged deployments', async () => {
  const service = createReleaseUpdateService({
    currentVersion: '0.13.0',
    fetchImpl: async () => releaseResponse(),
  });
  await assert.rejects(() => service.apply('0.14.0'), (error) =>
    error instanceof ReleaseUpdateError && error.status === 409,
  );
});

test('requires the version reviewed by the user before applying', async () => {
  const service = createReleaseUpdateService({
    currentVersion: '0.13.0',
    updateCommand: '/opt/covey/update',
    fetchImpl: async () => releaseResponse(),
  });
  await assert.rejects(() => service.apply('0.13.0'), (error) =>
    error instanceof ReleaseUpdateError && error.status === 409,
  );
});
