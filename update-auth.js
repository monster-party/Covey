import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const KEY_FILE = '.update-key';

export function ensureUpdateToken(dataDirectory, configuredToken = '') {
  if (configuredToken && configuredToken.length < 32) {
    throw new Error('COVEY_UPDATE_TOKEN must contain at least 32 characters.');
  }
  fs.mkdirSync(dataDirectory, { recursive: true, mode: 0o700 });
  const filePath = path.join(dataDirectory, KEY_FILE);
  if (configuredToken) {
    const temporaryPath = `${filePath}.${process.pid}.${crypto.randomBytes(6).toString('hex')}.tmp`;
    try {
      fs.writeFileSync(temporaryPath, `${configuredToken}\n`, { flag: 'wx', mode: 0o600 });
      fs.renameSync(temporaryPath, filePath);
    } finally {
      fs.rmSync(temporaryPath, { force: true });
    }
    return configuredToken;
  }
  try {
    const descriptor = fs.openSync(filePath, 'wx', 0o600);
    try {
      fs.writeSync(descriptor, `${crypto.randomBytes(32).toString('hex')}\n`);
    } finally {
      fs.closeSync(descriptor);
    }
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
  }

  const info = fs.lstatSync(filePath);
  if (!info.isFile() || info.isSymbolicLink()) throw new Error('The server update key path must be a regular file.');
  if (process.platform !== 'win32' && (info.mode & 0o077)) fs.chmodSync(filePath, 0o600);
  const token = fs.readFileSync(filePath, 'utf8').trim();
  if (token.length < 32) throw new Error('The stored server update key is invalid.');
  return token;
}
