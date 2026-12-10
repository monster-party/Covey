import { exec } from 'node:child_process';

const DEFAULT_REPOSITORY = 'monster-party/Covey';
const DEFAULT_CACHE_MS = 15 * 60 * 1000;

export class ReleaseUpdateError extends Error {
  constructor(message, status = 500) {
    super(message);
    this.name = 'ReleaseUpdateError';
    this.status = status;
  }
}

const normalizeVersion = (value) => String(value || '')
  .trim()
  .replace(/^v/i, '')
  .split('-')[0]
  .split('.')
  .map((part) => Number.parseInt(part, 10));

export function compareVersions(left, right) {
  const a = normalizeVersion(left);
  const b = normalizeVersion(right);
  if (!a.length || !b.length || [...a, ...b].some(Number.isNaN)) return 0;
  for (let index = 0; index < Math.max(a.length, b.length); index += 1) {
    const difference = (a[index] || 0) - (b[index] || 0);
    if (difference) return Math.sign(difference);
  }
  return 0;
}

export function createReleaseUpdateService({
  currentVersion,
  repository = DEFAULT_REPOSITORY,
  updateCommand = '',
  fetchImpl = globalThis.fetch,
  execImpl = exec,
  cacheMs = DEFAULT_CACHE_MS,
  now = () => Date.now(),
  logger = console,
} = {}) {
  let cached = null;
  let checkedAt = 0;
  let applying = false;

  const publicStatus = (release, error = '') => ({
    currentVersion: currentVersion || null,
    latestVersion: release?.version || currentVersion || null,
    releaseTag: release?.tag || null,
    updateAvailable: !!release && compareVersions(release.version, currentVersion) > 0,
    releaseNotes: release?.notes || '',
    releaseUrl: release?.url || `https://github.com/${repository}/releases`,
    publishedAt: release?.publishedAt || null,
    updateMode: updateCommand ? 'managed' : 'manual',
    applying,
    checkedAt: checkedAt ? new Date(checkedAt).toISOString() : null,
    ...(error ? { error } : {}),
  });

  async function check({ force = false } = {}) {
    if (!force && cached && now() - checkedAt < cacheMs) return publicStatus(cached);
    try {
      const response = await fetchImpl(`https://api.github.com/repos/${repository}/releases/latest`, {
        headers: {
          accept: 'application/vnd.github+json',
          'user-agent': `Covey-Server/${currentVersion || 'development'}`,
          'x-github-api-version': '2022-11-28',
        },
        signal: AbortSignal.timeout(8_000),
      });
      if (!response.ok) throw new Error(`GitHub returned HTTP ${response.status}`);
      const release = await response.json();
      if (release.draft || release.prerelease || !release.tag_name) {
        throw new Error('The latest published release is unavailable.');
      }
      cached = {
        version: String(release.tag_name).replace(/^v/i, ''),
        tag: String(release.tag_name),
        notes: String(release.body || '').trim(),
        url: release.html_url,
        publishedAt: release.published_at || null,
      };
      checkedAt = now();
      return publicStatus(cached);
    } catch (error) {
      logger.warn?.(`Unable to check for Covey updates: ${error.message}`);
      checkedAt = now();
      return publicStatus(cached, error.message);
    }
  }

  async function apply(expectedVersion) {
    const status = await check({ force: true });
    if (!status.updateAvailable) {
      throw new ReleaseUpdateError('Covey Server is already up to date.', 409);
    }
    if (!updateCommand) {
      throw new ReleaseUpdateError('This installation is updated by its administrator.', 409);
    }
    if (!expectedVersion || expectedVersion !== status.latestVersion) {
      throw new ReleaseUpdateError('Refresh the release details before starting this update.', 409);
    }
    if (applying) throw new ReleaseUpdateError('An update is already in progress.', 409);
    applying = true;
    try {
      await new Promise((resolve, reject) => {
        execImpl(updateCommand, {
          cwd: process.cwd(),
          timeout: 5 * 60 * 1000,
          env: {
            ...process.env,
            COVEY_CURRENT_VERSION: currentVersion || '',
            COVEY_TARGET_VERSION: status.latestVersion || '',
            COVEY_RELEASE_TAG: status.releaseTag || status.latestVersion || '',
            COVEY_RELEASE_URL: status.releaseUrl || '',
          },
        }, (error, _stdout, stderr) => {
          if (error) {
            reject(new Error(String(stderr || error.message).trim()));
            return;
          }
          resolve();
        });
      });
      applying = false;
      return {
        accepted: true,
        targetVersion: status.latestVersion,
        message: 'The update is installed. Restart Covey Server to activate it.',
      };
    } catch (error) {
      applying = false;
      throw new ReleaseUpdateError(`Unable to install the update: ${error.message}`);
    }
  }

  return { check, apply };
}
