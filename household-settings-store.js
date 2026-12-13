import fs from 'node:fs';
import path from 'node:path';
import { normalizeTodayLeftCount, normalizeTodayWidgets } from './today-widgets.js';

const STORE_VERSION = 1;

function normalizeSettings(settings) {
  if (!settings || typeof settings !== 'object' || Array.isArray(settings)) {
    throw new Error('Household settings must be an object.');
  }
  const weatherLocation = typeof settings.weatherLocation === 'string'
    ? settings.weatherLocation.trim()
    : '';
  if (weatherLocation.length > 100) {
    throw new Error('Weather location must be 100 characters or fewer.');
  }
  const todayWidgets = normalizeTodayWidgets(settings.todayWidgets);
  return { weatherLocation, todayWidgets, todayLeftCount: normalizeTodayLeftCount(settings.todayLeftCount, todayWidgets) };
}

export function saveHouseholdSettings(filePath, settings) {
  const normalized = normalizeSettings(settings);
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const temporaryPath = `${filePath}.${process.pid}.tmp`;
  const contents = `${JSON.stringify({ version: STORE_VERSION, ...normalized }, null, 2)}\n`;
  try {
    fs.writeFileSync(temporaryPath, contents, { mode: 0o600 });
    fs.renameSync(temporaryPath, filePath);
  } catch (error) {
    try { fs.rmSync(temporaryPath, { force: true }); } catch {}
    throw error;
  }
  return normalized;
}

export function loadHouseholdSettings(filePath) {
  if (!fs.existsSync(filePath)) return saveHouseholdSettings(filePath, {});
  let stored;
  try {
    stored = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch (error) {
    throw new Error(`Could not read household settings at ${filePath}: ${error.message}`);
  }
  if (!stored || stored.version !== STORE_VERSION) {
    throw new Error(`Unsupported household settings version in ${filePath}.`);
  }
  return normalizeSettings(stored);
}
