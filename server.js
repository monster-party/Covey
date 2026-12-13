import express from 'express';
import { createDAVClient } from 'tsdav';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildICS, parseEvents, isoDate } from './ics.js';
import {
  CALENDAR_COLORS,
  CALENDAR_ICONS,
  loadCalendarStore,
  saveCalendarStore,
} from './calendar-store.js';
import { isValidPersonImage, loadPeopleStore, savePeopleStore } from './people-store.js';
import { loadHouseholdSettings, saveHouseholdSettings } from './household-settings-store.js';
import { resolveRuntimeOptions } from './runtime-config.js';
import { createTaskRepository, TaskStoreError } from './task-store.js';
import { createReleaseUpdateService, ReleaseUpdateError } from './release-updates.js';
import { createMilestoneRepository, MilestoneError } from './milestone-store.js';
import { createHomeAssistantConnection } from './home-assistant.js';
import { PLUGIN_CATALOG } from './plugin-catalog.js';

const moduleDirectory = process.env.COVEY_RUNTIME_ROOT
  ? path.resolve(process.env.COVEY_RUNTIME_ROOT)
  : path.dirname(fileURLToPath(import.meta.url));

export function createCoveyRuntime({
  credentials,
  dataDirectory,
  assetsDirectory = moduleDirectory,
  legacyCalendars = {},
  davClientFactory = createDAVClient,
  version = null,
  releaseUpdates = null,
  logger = console,
  statusOutput = process.stdout,
} = {}) {
if (!credentials?.username || !credentials?.password) {
  throw new Error('Covey runtime requires iCloud credentials.');
}
if (!dataDirectory) throw new Error('Covey runtime requires a data directory.');

const ICLOUD_EMAIL = credentials.username;
const ICLOUD_APP_PASSWORD = credentials.password;
const here = path.resolve(assetsDirectory);
const dataDir = path.resolve(dataDirectory);
const indexPath = path.join(here, 'index.html');
if (!fs.existsSync(indexPath)) {
  throw new Error(`Covey web assets are missing index.html at ${indexPath}.`);
}
const calendarStorePath = path.join(dataDir, 'calendars.json');
const peopleStorePath = path.join(dataDir, 'people.json');
const taskStorePath = path.join(dataDir, 'tasks.json');
const householdSettingsPath = path.join(dataDir, 'settings.json');
const milestones = createMilestoneRepository(path.join(dataDir, 'milestones.json'));
const homeAssistant = createHomeAssistantConnection(path.join(dataDir, 'home-assistant.json'));
let calendars;
let people;
let tasks;
let householdSettings;

try {
  calendars = loadCalendarStore(calendarStorePath, {
    CALENDAR_NAME: legacyCalendars.CALENDAR_NAME,
    REMINDERS_CALENDAR: legacyCalendars.REMINDERS_CALENDAR,
    DINNER_CALENDAR: legacyCalendars.DINNER_CALENDAR,
  });
} catch (error) {
  throw new Error(`Unable to load calendar configuration: ${error.message}`);
}
try {
  people = loadPeopleStore(peopleStorePath);
} catch (error) {
  throw new Error(`Unable to load people configuration: ${error.message}`);
}
try {
  tasks = createTaskRepository(taskStorePath);
} catch (error) {
  throw new Error(`Unable to load task configuration: ${error.message}`);
}
try {
  householdSettings = loadHouseholdSettings(householdSettingsPath);
} catch (error) {
  throw new Error(`Unable to load household settings: ${error.message}`);
}
let KINDS = [...new Set(calendars.map((calendar) => calendar.type))];

let ctx = null; // cached iCloud connection
async function connect() {
  if (ctx) return ctx;
  const client = await davClientFactory({
    serverUrl: 'https://caldav.icloud.com',
    credentials: { username: ICLOUD_EMAIL, password: ICLOUD_APP_PASSWORD },
    authMethod: 'Basic',
    defaultAccountType: 'caldav',
  });
  const all = await client.fetchCalendars();
  const cals = Object.create(null);
  for (const configured of calendars) {
    const name = configured.name.toLowerCase();
    const calendar = all.find(c => String(c.displayName || '').toLowerCase() === name);
    if (!calendar) throw new Error(`No calendar named "${configured.name}". Found: ${all.map(c => c.displayName).join(', ')}`);
    cals[configured.id] = { ...configured, calendar };
  }
  return (ctx = { client, cals });
}

const wrap = fn => async (req, res) => {
  try { await fn(req, res); } catch (e) { ctx = null; logger.error?.(e); res.status(500).json({ error: e.message }); }
};
const taskWrap = fn => (req, res) => {
  try {
    fn(req, res);
  } catch (error) {
    if (!(error instanceof TaskStoreError)) logger.error?.(error);
    res.status(error instanceof TaskStoreError ? error.status : 500).json({
      error: error.message,
      ...(error.current ? { current: error.current } : {}),
    });
  }
};

// Live status line so a long-running server doesn't look hung in an
// interactive terminal - a static one-liner with no further output can look
// identical to a frozen process. Falls back to a single static log line when
// stdout isn't a TTY (piped to a file, process manager, etc.) so logs stay clean.
let reqCount = 0;
function startStatusLine(url) {
  if (!statusOutput?.isTTY) {
    logger.info?.(`Covey is running on ${url}`);
    return () => {};
  }
  const frames = ['\u280b', '\u2819', '\u2839', '\u2838', '\u283c', '\u2834', '\u2826', '\u2827', '\u2807', '\u280f'];
  const started = Date.now();
  let frame = 0;
  const render = () => {
    const elapsed = Math.max(0, Math.floor((Date.now() - started) / 1000));
    const mins = String(Math.floor(elapsed / 60)).padStart(2, '0');
    const secs = String(elapsed % 60).padStart(2, '0');
    const spinner = frames[frame = (frame + 1) % frames.length];
    const requests = `${reqCount} request${reqCount === 1 ? '' : 's'} served`;
    statusOutput.write(`\r\x1b[2K\x1b[36m${spinner}\x1b[0m Covey is running on \x1b[1m${url}\x1b[0m  \u00b7  up ${mins}:${secs}  \u00b7  ${requests}`);
  };
  render();
  const timer = setInterval(render, 120);
  timer.unref();
  return () => {
    clearInterval(timer);
    statusOutput.write('\r\x1b[2K');
  };
}

const app = express();
const startedAt = new Date();
app.use((_req, _res, next) => { reqCount++; next(); });
app.use(express.json({ limit: '1mb' }));
app.get('/api/health', (_req, res) => res.json({
  status: 'ok',
  service: 'covey-server',
  version,
  startedAt: startedAt.toISOString(),
  uptimeSeconds: Math.floor((Date.now() - startedAt.getTime()) / 1000),
}));
app.get('/api/status', (_req, res) => res.json({
  status: ctx ? 'connected' : 'ready',
  service: 'covey-server',
  version,
  calendars: calendars.length,
  people: people.length,
  tasks: tasks.list().tasks.length,
  iCloudConnected: !!ctx,
}));
app.get('/api/updates', async (req, res) => {
  if (!releaseUpdates) return res.status(503).json({ error: 'Software updates are unavailable.' });
  res.json(await releaseUpdates.check({ force: req.query.refresh === '1' }));
});
app.post('/api/updates/channel', async (req, res) => {
  if (!releaseUpdates?.setChannel) return res.status(503).json({ error: 'Update channels are unavailable.' });
  const origin = req.get('origin');
  let sameOrigin = true;
  try { if (origin) sameOrigin = new URL(origin).host === req.get('host'); } catch { sameOrigin = false; }
  if (!sameOrigin || req.get('x-covey-update-action') !== 'channel') {
    return res.status(403).json({ error: 'Open Covey to change the update channel.' });
  }
  try {
    releaseUpdates.setChannel(req.body?.channel);
    res.json(await releaseUpdates.check({ force: true }));
  } catch (error) {
    res.status(error instanceof ReleaseUpdateError ? error.status : 500).json({ error: error.message });
  }
});
app.post('/api/updates/apply', async (req, res) => {
  if (!releaseUpdates) return res.status(503).json({ error: 'Software updates are unavailable.' });
  const origin = req.get('origin');
  let sameOrigin = true;
  try { if (origin) sameOrigin = new URL(origin).host === req.get('host'); } catch { sameOrigin = false; }
  // A cross-site form cannot set this header. Browsers also reject a
  // cross-origin fetch with this header without an allowed CORS preflight.
  if (!sameOrigin || req.get('x-covey-update-action') !== 'apply') {
    return res.status(403).json({ error: 'Open Covey to start an update.' });
  }
  try {
    res.status(202).json(await releaseUpdates.apply(req.body?.version));
  } catch (error) {
    logger.error?.(error);
    res.status(error instanceof ReleaseUpdateError ? error.status : 500).json({ error: error.message });
  }
});
app.get('/', (_req, res) => {
  const page = fs.readFileSync(indexPath, 'utf8');
  res.type('html').send(page.replace('<!--SERVER-->', '<script>window.GAGGLE_SERVER = true</script>'));
});

app.use(express.static(here, { index: false }));

const publicCalendars = () => calendars.map(({ id, name, type, color, icon }) => ({
  id,
  name,
  type,
  ...(color ? { color } : {}),
  ...(icon ? { icon } : {}),
}));
const publicPeople = () => people;
const validPersonCalendarIds = (calendarIds) =>
  Array.isArray(calendarIds) &&
  calendarIds.length <= calendars.length &&
  new Set(calendarIds).size === calendarIds.length &&
  calendarIds.every((id) =>
    typeof id === 'string' && calendars.some((calendar) => calendar.id === id && calendar.type === 'event'),
  );
const validTaskAssigneeIds = (assigneeIds) =>
  assigneeIds === undefined || (
    Array.isArray(assigneeIds) &&
    assigneeIds.every((id) => people.some((person) => person.id === id))
  );

app.get('/api/tasks', taskWrap((req, res) => {
  const rawSince = req.query.since;
  const since = rawSince === undefined ? null : Number(rawSince);
  if (rawSince !== undefined && (!/^\d+$/.test(String(rawSince)) || !Number.isSafeInteger(since))) {
    throw new TaskStoreError('Task revision must be a non-negative integer.');
  }
  res.json(tasks.list(since));
}));

app.post('/api/tasks', taskWrap((req, res) => {
  if (!validTaskAssigneeIds(req.body?.assigneeIds)) {
    throw new TaskStoreError('Choose valid people for this task.');
  }
  res.status(201).json({ task: tasks.create(req.body) });
}));

app.put('/api/tasks/:id', taskWrap((req, res) => {
  if (!validTaskAssigneeIds(req.body?.assigneeIds)) {
    throw new TaskStoreError('Choose valid people for this task.');
  }
  res.json({ task: tasks.update(req.params.id, req.body || {}) });
}));

app.post('/api/tasks/:id/complete', taskWrap((req, res) => {
  res.json({ task: tasks.setCompleted(req.params.id, req.body?.revision, true) });
}));

app.post('/api/tasks/:id/reopen', taskWrap((req, res) => {
  res.json({ task: tasks.setCompleted(req.params.id, req.body?.revision, false) });
}));

app.delete('/api/tasks/:id', taskWrap((req, res) => {
  const revision = Number(req.query.revision);
  if (!/^\d+$/.test(String(req.query.revision ?? '')) || !Number.isSafeInteger(revision)) {
    throw new TaskStoreError('Task revision is required.');
  }
  res.json({ deleted: tasks.delete(req.params.id, revision) });
}));

app.get('/api/config', (_req, res) => res.json({
  kinds: KINDS,
  calendars: publicCalendars(),
  people: publicPeople(),
  weatherLocation: householdSettings.weatherLocation,
  todayWidgets: householdSettings.todayWidgets,
  todayLeftCount: householdSettings.todayLeftCount,
  milestones: milestones.list(),
  homeAssistant: homeAssistant.publicConfig(),
}));
const milestoneRoute = (fn) => (req, res) => {
  try { fn(req, res); } catch (error) {
    res.status(error instanceof MilestoneError ? error.status : 500).json({ error: error.message });
  }
};
app.get('/api/milestones', (_req, res) => res.json({ milestones: milestones.list() }));
app.post('/api/milestones', milestoneRoute((req, res) => {
  res.status(201).json({ milestone: milestones.create(req.body) });
}));
app.put('/api/milestones/:id', milestoneRoute((req, res) => {
  res.json({ milestone: milestones.update(req.params.id, req.body) });
}));
app.delete('/api/milestones/:id', milestoneRoute((req, res) => {
  milestones.delete(req.params.id);
  res.json({ deleted: true });
}));
app.get('/api/integrations/home-assistant', (_req, res) => res.json(homeAssistant.publicConfig()));
app.get('/api/integrations', (_req, res) => res.json({ integrations: PLUGIN_CATALOG.map((plugin) => ({
  ...plugin,
  enabled: homeAssistant.publicConfig().enabled,
  configured: homeAssistant.publicConfig().configured,
})) }));
app.put('/api/integrations/home-assistant', (req, res) => {
  try { res.json(homeAssistant.save(req.body)); }
  catch (error) { res.status(400).json({ error: error.message }); }
});
app.get('/api/integrations/home-assistant/status', async (_req, res) => {
  try { res.json(await homeAssistant.snapshot()); }
  catch (error) { res.status(502).json({ status: 'unavailable', error: error.message, entities: [] }); }
});
app.put('/api/config/weather', (req, res) => {
  try {
    const location = typeof req.body?.location === 'string' ? req.body.location.trim() : '';
    if (!location) return res.status(400).json({ error: 'Enter a weather location.' });
    householdSettings = saveHouseholdSettings(householdSettingsPath, {
      ...householdSettings,
      weatherLocation: location,
    });
    res.json({ weatherLocation: householdSettings.weatherLocation });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});
app.put('/api/config/today-widgets', (req, res) => {
  try {
    if (req.body?.todayWidgets?.includes('home') && !householdSettings.todayWidgets.includes('home') &&
        !(homeAssistant.publicConfig().configured && homeAssistant.publicConfig().enabled)) {
      return res.status(400).json({ error: 'Set up and turn on Home Assistant before adding its widget.' });
    }
    householdSettings = saveHouseholdSettings(householdSettingsPath, {
      ...householdSettings,
      todayWidgets: req.body?.todayWidgets,
      todayLeftCount: req.body?.todayLeftCount,
    });
    res.json({ todayWidgets: householdSettings.todayWidgets, todayLeftCount: householdSettings.todayLeftCount });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});
app.get('/api/config/people', (_req, res) => res.json({ people: publicPeople() }));

app.post('/api/config/people', (req, res) => {
  const { name, avatar = 'person', image = null, calendarIds = [] } = req.body || {};
  const trimmedName = typeof name === 'string' ? name.trim() : '';
  if (!trimmedName || trimmedName.length > 60) {
    return res.status(400).json({ error: 'Person name must be 1-60 characters.' });
  }
  if (trimmedName.toLocaleLowerCase() === 'family') {
    return res.status(400).json({ error: '“Family” is reserved for shared family events.' });
  }
  if (people.some((person) => person.name.toLocaleLowerCase() === trimmedName.toLocaleLowerCase())) {
    return res.status(409).json({ error: `A person named “${trimmedName}” already exists.` });
  }
  if (!['person', 'child', 'baby', 'bird'].includes(avatar)) {
    return res.status(400).json({ error: 'Choose one of the available basic avatars.' });
  }
  if (!isValidPersonImage(image)) {
    return res.status(400).json({ error: 'Choose a valid PNG, JPEG, WebP, or built-in bird avatar image.' });
  }
  if (!validPersonCalendarIds(calendarIds)) {
    return res.status(400).json({ error: 'Choose valid event calendars for this person.' });
  }

  const baseId = trimmedName
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 50) || 'person';
  let id = baseId;
  let suffix = 2;
  while (people.some((person) => person.id === id)) {
    id = `${baseId}-${suffix++}`;
  }
  try {
    people = savePeopleStore(peopleStorePath, [...people, { id, name: trimmedName, avatar, image, calendarIds }]);
    res.status(201).json({ people: publicPeople(), person: people.find((person) => person.id === id) });
  } catch (error) {
    logger.error?.('Unable to save person:', error);
    res.status(500).json({ error: `Could not save person: ${error.message}` });
  }
});

app.put('/api/config/people/:id', (req, res) => {
  const person = people.find((entry) => entry.id === req.params.id);
  if (!person) {
    return res.status(404).json({ error: 'Person not found.' });
  }

  const {
    name,
    avatar = person.avatar,
    image = person.image,
    calendarIds = person.calendarIds,
  } = req.body || {};
  const trimmedName = typeof name === 'string' ? name.trim() : '';
  if (!trimmedName || trimmedName.length > 60) {
    return res.status(400).json({ error: 'Person name must be 1-60 characters.' });
  }
  if (trimmedName.toLocaleLowerCase() === 'family') {
    return res.status(400).json({ error: '“Family” is reserved for shared family events.' });
  }
  if (people.some((entry) => entry.id !== person.id && entry.name.toLocaleLowerCase() === trimmedName.toLocaleLowerCase())) {
    return res.status(409).json({ error: `A person named “${trimmedName}” already exists.` });
  }
  if (!['person', 'child', 'baby', 'bird'].includes(avatar)) {
    return res.status(400).json({ error: 'Choose one of the available basic avatars.' });
  }
  if (!isValidPersonImage(image)) {
    return res.status(400).json({ error: 'Choose a valid PNG, JPEG, WebP, or built-in bird avatar image.' });
  }
  if (!validPersonCalendarIds(calendarIds)) {
    return res.status(400).json({ error: 'Choose valid event calendars for this person.' });
  }

  try {
    people = savePeopleStore(peopleStorePath, people.map((entry) =>
      entry.id === person.id ? { ...entry, name: trimmedName, avatar, image, calendarIds } : entry,
    ));
    res.json({ people: publicPeople(), person: people.find((entry) => entry.id === person.id) });
  } catch (error) {
    logger.error?.('Unable to update person:', error);
    res.status(500).json({ error: `Could not update person: ${error.message}` });
  }
});

app.delete('/api/config/people/:id', (req, res) => {
  const { id } = req.params;
  if (!people.some((person) => person.id === id)) {
    return res.status(404).json({ error: 'Person not found.' });
  }
  try {
    people = savePeopleStore(peopleStorePath, people.filter((person) => person.id !== id));
    res.json({ people: publicPeople() });
  } catch (error) {
    res.status(500).json({ error: `Could not remove person: ${error.message}` });
  }
});

app.post('/api/config/calendars', async (req, res) => {
  const { name, color, icon, confirmedExisting } = req.body || {};
  const trimmedName = typeof name === 'string' ? name.trim() : '';
  if (confirmedExisting !== true) {
    return res.status(400).json({ error: 'Confirm that this calendar already exists in iCloud.' });
  }
  if (!trimmedName || trimmedName.length > 100) {
    return res.status(400).json({ error: 'Calendar name must be 1-100 characters.' });
  }
  if (!CALENDAR_COLORS.has(color)) {
    return res.status(400).json({ error: 'Choose one of the available calendar colors.' });
  }
  if (!CALENDAR_ICONS.has(icon)) {
    return res.status(400).json({ error: 'Choose one of the available calendar icons.' });
  }
  if (calendars.some((calendar) => calendar.name.toLowerCase() === trimmedName.toLowerCase())) {
    return res.status(409).json({ error: `A calendar named "${trimmedName}" is already configured.` });
  }

  try {
    const client = ctx?.client || await davClientFactory({
      serverUrl: 'https://caldav.icloud.com',
      credentials: { username: ICLOUD_EMAIL, password: ICLOUD_APP_PASSWORD },
      authMethod: 'Basic',
      defaultAccountType: 'caldav',
    });
    const available = await client.fetchCalendars();
    const remote = available.find((calendar) =>
      String(calendar.displayName || '').toLowerCase() === trimmedName.toLowerCase(),
    );
    if (!remote) {
      return res.status(400).json({
        error: `No iCloud calendar named "${trimmedName}" was found. Add it to iCloud first, then try again.`,
      });
    }

    const baseId = trimmedName
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 50) || 'calendar';
    let id = baseId;
    let suffix = 2;
    while (calendars.some((calendar) => calendar.id === id)) {
      id = `${baseId}-${suffix++}`;
    }
    const created = { id, name: remote.displayName, type: 'event', color, icon };
    calendars = saveCalendarStore(calendarStorePath, [...calendars, created]);
    KINDS = [...new Set(calendars.map((calendar) => calendar.type))];
    ctx = null;
    res.status(201).json({ kinds: KINDS, calendars: publicCalendars(), calendar: created });
  } catch (error) {
    logger.error?.('Unable to add iCloud calendar:', error);
    res.status(502).json({ error: `Could not verify this calendar with iCloud: ${error.message}` });
  }
});

app.delete('/api/config/calendars/:id', (req, res) => {
  const { id } = req.params;
  if (['event', 'reminder', 'dinner'].includes(id)) {
    return res.status(400).json({ error: 'Built-in calendars cannot be removed here.' });
  }
  if (!calendars.some((calendar) => calendar.id === id)) {
    return res.status(404).json({ error: 'Calendar not found.' });
  }

  try {
    const previousPeople = people;
    const previousCalendars = calendars;
    try {
      people = savePeopleStore(
        peopleStorePath,
        people.map((person) => ({
          ...person,
          calendarIds: person.calendarIds.filter((calendarId) => calendarId !== id),
        })),
      );
      calendars = saveCalendarStore(
        calendarStorePath,
        calendars.filter((calendar) => calendar.id !== id),
      );
    } catch (error) {
      if (people !== previousPeople) {
        try {
          people = savePeopleStore(peopleStorePath, previousPeople);
        } catch (rollbackError) {
          logger.error?.('Unable to restore people after calendar removal failed:', rollbackError);
        }
      }
      if (calendars !== previousCalendars) {
        try {
          calendars = saveCalendarStore(calendarStorePath, previousCalendars);
        } catch (rollbackError) {
          logger.error?.('Unable to restore calendars after removal failed:', rollbackError);
        }
      }
      throw error;
    }
    KINDS = [...new Set(calendars.map((calendar) => calendar.type))];
    ctx = null;
    res.json({ kinds: KINDS, calendars: publicCalendars(), people: publicPeople() });
  } catch (error) {
    logger.error?.('Unable to remove calendar:', error);
    res.status(500).json({ error: `Could not remove calendar: ${error.message}` });
  }
});

app.put('/api/config/calendars', (req, res) => {
  try {
    calendars = saveCalendarStore(calendarStorePath, req.body?.calendars);
    KINDS = [...new Set(calendars.map((calendar) => calendar.type))];
    ctx = null;
    res.json({ kinds: KINDS, calendars: publicCalendars() });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.get('/api/events', wrap(async (req, res) => {
  const m = /^(\d{4})-(\d{2})$/.exec(req.query.month || '');
  if (!m) return res.status(400).json({ error: 'month=YYYY-MM required' });
  const y = +m[1], mo = +m[2];
  const from = isoDate(new Date(y, mo - 1, 1)), to = isoDate(new Date(y, mo, 0));
  const timeRange = { start: new Date(y, mo - 1, -1).toISOString(), end: new Date(y, mo, 2).toISOString() }; // padded for timezone edges
  const { client, cals } = await connect();
  const lists = await Promise.all(Object.values(cals).map(async ({ id, name, type, calendar }) => {
    const objs = await client.fetchCalendarObjects({ calendar, timeRange });
    return objs.flatMap(o => parseEvents(o, from, to)).map(e => ({
      ...e,
      kind: type,
      calendarId: id,
      calendarName: name,
      calendarColor: cals[id].color || null,
      calendarIcon: cals[id].icon || null,
    }));
  }));
  res.json(lists.flat());
}));

app.post('/api/events', wrap(async (req, res) => {
  const { t, d, tm = '', te = '', m = 'Family', kind = 'event', calendarId, personId, personIds } = req.body || {};
  const validTime = value => /^(\d{2}:\d{2})?$/.test(value);
  if (typeof t !== 'string' || !t.trim() || t.length > 80 || !/^\d{4}-\d{2}-\d{2}$/.test(d) ||
      !validTime(tm) || !validTime(te) || (te && (!tm || te <= tm)) ||
      typeof m !== 'string' || m.length > 60 || typeof kind !== 'string' ||
      (calendarId !== undefined && typeof calendarId !== 'string') ||
      (personId !== undefined && typeof personId !== 'string') ||
      (personIds !== undefined && (!Array.isArray(personIds) || personIds.length > 100 || personIds.some((id) => typeof id !== 'string')))) {
    return res.status(400).json({ error: 'Invalid event' });
  }
  const requestedPersonIds = personIds ?? (personId ? [personId] : []);
  if (new Set(requestedPersonIds).size !== requestedPersonIds.length) {
    return res.status(400).json({ error: 'Choose each person only once.' });
  }
  const assignedPeople = requestedPersonIds.map((id) => people.find((candidate) => candidate.id === id));
  if (assignedPeople.some((person) => !person) || (assignedPeople.length && kind !== 'event')) {
    return res.status(400).json({ error: 'Choose valid people for this event.' });
  }
  const { client, cals } = await connect();
  const target = calendarId
    ? cals[calendarId]
    : Object.values(cals).find((configured) => configured.type === kind);
  if (!target || target.type !== kind) return res.status(400).json({ error: `No ${kind} calendar is configured` });
  const uid = crypto.randomUUID();
  const r = await client.createCalendarObject({
    calendar: target.calendar,
    filename: `${uid}.ics`,
    iCalString: buildICS({
      uid, title: t.trim(), date: d,
      time: kind === 'event' ? tm : '',        // reminders and dinner are all-day entries
      endTime: kind === 'event' ? te : '',     // optional; defaults to one hour after start
      member: kind === 'event' ? (assignedPeople[0]?.name || m) : '',
      members: kind === 'event'
        ? (assignedPeople.length ? assignedPeople.map((person) => person.name) : [m])
        : [],
      personId: kind === 'event' ? assignedPeople[0]?.id : '',
      personIds: kind === 'event' ? assignedPeople.map((person) => person.id) : [],
      alarm: kind === 'reminder',               // reminders alert on the phone
    }),
  });
  if (!r.ok) throw new Error(`iCloud rejected the event (HTTP ${r.status})`);
  res.status(201).json({ ok: true });
}));

app.delete('/api/events', wrap(async (req, res) => {
  const { url, etag } = req.query;
  const { client, cals } = await connect();
  if (typeof url !== 'string' || !Object.values(cals).some(c => url.startsWith(c.calendar.url))) return res.status(400).json({ error: 'Bad event url' });
  const r = await client.deleteCalendarObject({ calendarObject: { url, etag: etag || undefined } });
  if (!r.ok) throw new Error(`iCloud could not delete the event (HTTP ${r.status})`);
  res.json({ ok: true });
}));

let httpServer = null;
let stopStatusLine = null;
return {
  app,
  get address() { return httpServer?.address() || null; },
  async start({ port = 3000, host } = {}) {
    if (httpServer) throw new Error('Covey server is already running.');
    await new Promise((resolve, reject) => {
      const server = app.listen(port, host, (error) => {
        if (error) {
          reject(error);
          return;
        }
        httpServer = server;
        const address = server.address();
        if (!address) {
          reject(new Error('Covey server did not receive a listening address.'));
          return;
        }
        const displayHost = !host || host === '0.0.0.0' || host === '::' ? 'localhost' : host;
        stopStatusLine = startStatusLine(`http://${displayHost}:${address.port}`);
        resolve();
      });
    });
    return this.address;
  },
  async stop() {
    if (!httpServer) return;
    const server = httpServer;
    httpServer = null;
    stopStatusLine?.();
    stopStatusLine = null;
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  },
};
}

export async function startCoveyFromEnvironment(env = process.env, runtimeOverrides = {}) {
  const options = resolveRuntimeOptions({ env, rootDirectory: moduleDirectory });
  const metadataPath = ['package.json', 'manifest.json']
    .map((name) => path.join(moduleDirectory, name))
    .find((candidate) => fs.existsSync(candidate));
  const packageVersion = env.COVEY_VERSION || (metadataPath
    ? JSON.parse(fs.readFileSync(metadataPath, 'utf8')).version
    : null);
  const updateChannelPath = path.join(options.dataDirectory, 'update-channel.json');
  const savedUpdateChannel = fs.existsSync(updateChannelPath)
    ? JSON.parse(fs.readFileSync(updateChannelPath, 'utf8')).channel
    : null;
  const releaseUpdates = runtimeOverrides.releaseUpdates || createReleaseUpdateService({
    currentVersion: packageVersion,
    channel: savedUpdateChannel || env.COVEY_UPDATE_CHANNEL || 'stable',
    saveChannel(nextChannel) {
      fs.mkdirSync(path.dirname(updateChannelPath), { recursive: true });
      const temporaryPath = `${updateChannelPath}.${process.pid}.tmp`;
      fs.writeFileSync(temporaryPath, `${JSON.stringify({ channel: nextChannel })}\n`, { mode: 0o600 });
      fs.renameSync(temporaryPath, updateChannelPath);
    },
    repository: env.COVEY_RELEASE_REPOSITORY || 'monster-party/Covey',
    updateCommand: env.COVEY_UPDATE_COMMAND || '',
  });
  const runtime = createCoveyRuntime({
    ...options,
    version: packageVersion,
    releaseUpdates,
    ...runtimeOverrides,
  });
  await runtime.start({ port: options.port, host: options.host });
  return runtime;
}
