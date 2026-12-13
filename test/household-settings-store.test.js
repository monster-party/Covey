import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { loadHouseholdSettings, saveHouseholdSettings } from '../household-settings-store.js';
import { DEFAULT_TODAY_WIDGETS, moveTodayWidget } from '../today-widgets.js';

test('persists a normalized household weather location', () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'covey-settings-'));
  const filePath = path.join(directory, 'settings.json');
  try {
    assert.deepEqual(loadHouseholdSettings(filePath), { weatherLocation: '', todayWidgets: DEFAULT_TODAY_WIDGETS, todayLeftCount: 1 });
    assert.deepEqual(
      saveHouseholdSettings(filePath, { weatherLocation: '  Dundas, Ontario, Canada  ' }),
      { weatherLocation: 'Dundas, Ontario, Canada', todayWidgets: DEFAULT_TODAY_WIDGETS, todayLeftCount: 1 },
    );
    assert.deepEqual(loadHouseholdSettings(filePath), {
      weatherLocation: 'Dundas, Ontario, Canada',
      todayWidgets: DEFAULT_TODAY_WIDGETS,
      todayLeftCount: 1,
    });
    if (process.platform !== 'win32') assert.equal(fs.statSync(filePath).mode & 0o777, 0o600);
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
});

test('saves widget order and requires Up Next', () => {
  assert.equal(DEFAULT_TODAY_WIDGETS.includes('home'), false);
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'covey-widgets-'));
  const filePath = path.join(directory, 'settings.json');
  try {
    const order = ['milestone', 'up-next', 'tasks'];
    assert.deepEqual(saveHouseholdSettings(filePath, { todayWidgets: order, todayLeftCount: 2 }).todayWidgets, order);
    assert.deepEqual(loadHouseholdSettings(filePath).todayWidgets, order);
    assert.equal(loadHouseholdSettings(filePath).todayLeftCount, 2);
    assert.throws(() => saveHouseholdSettings(filePath, { todayWidgets: order, todayLeftCount: 3 }), /one or two/);
    assert.throws(() => saveHouseholdSettings(filePath, { todayWidgets: ['tasks'] }), /Up Next/);
    assert.throws(() => saveHouseholdSettings(filePath, { todayWidgets: ['up-next', 'up-next'] }), /unique/);
  } finally { fs.rmSync(directory, { recursive: true, force: true }); }
});

test('moves cards between one and two left slots without losing widgets', () => {
  const order = ['up-next', 'schedule', 'milestone', 'tasks'];
  assert.deepEqual(moveTodayWidget(order, 1, 'milestone', 'up-next', 'left'), {
    widgets: ['up-next', 'milestone', 'schedule', 'tasks'], leftCount: 2,
  });
  assert.deepEqual(moveTodayWidget(order, 2, 'milestone', 'up-next', 'left'), {
    widgets: ['milestone', 'schedule', 'up-next', 'tasks'], leftCount: 2,
  });
  assert.deepEqual(moveTodayWidget(order, 2, 'schedule', 'tasks', 'right'), {
    widgets: ['up-next', 'milestone', 'tasks', 'schedule'], leftCount: 1,
  });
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
