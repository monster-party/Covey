import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export class MilestoneError extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}

function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T12:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function normalize(entry, id = crypto.randomUUID()) {
  const title = typeof entry?.title === 'string' ? entry.title.trim() : '';
  if (!title || title.length > 80) throw new MilestoneError('Milestone name must be 1–80 characters.');
  if (!validDate(entry.date)) throw new MilestoneError('Choose a valid milestone date.');
  return { id, title, date: entry.date, featured: true };
}

export function createMilestoneRepository(filePath) {
  let milestones = [];
  let preferredMilestoneId = null;
  if (fs.existsSync(filePath)) {
    const stored = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    if (stored?.version !== 1 || !Array.isArray(stored.milestones)) throw new Error('Unsupported milestones file.');
    preferredMilestoneId = stored.milestones.find((item) => item.featured)?.id || null;
    milestones = stored.milestones.map((item) => normalize(item, item.id));
  }
  const persist = (next) => {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    const temporary = `${filePath}.${process.pid}.tmp`;
    try {
      fs.writeFileSync(temporary, `${JSON.stringify({ version: 1, milestones: next }, null, 2)}\n`, { mode: 0o600 });
      fs.renameSync(temporary, filePath);
      milestones = next;
    } finally { fs.rmSync(temporary, { force: true }); }
  };
  if (milestones.length > 1) {
    const backupPath = `${filePath}.multiple-backup`;
    if (!fs.existsSync(backupPath)) fs.copyFileSync(filePath, backupPath, fs.constants.COPYFILE_EXCL);
    persist([milestones.find((item) => item.id === preferredMilestoneId) || milestones[0]]);
  }
  return {
    list: () => milestones.map((item) => ({ ...item })),
    create(entry) {
      if (milestones.length) throw new MilestoneError('Only one milestone can be added right now.', 409);
      const item = normalize(entry);
      persist([item]);
      return item;
    },
    update(id, entry) {
      const current = milestones.find((item) => item.id === id);
      if (!current) throw new MilestoneError('Milestone not found.', 404);
      const updated = normalize({ ...current, ...entry }, id);
      persist(milestones.map((item) => item.id === id ? updated : item));
      return updated;
    },
    delete(id) {
      if (!milestones.some((item) => item.id === id)) throw new MilestoneError('Milestone not found.', 404);
      persist(milestones.filter((item) => item.id !== id));
    },
  };
}
