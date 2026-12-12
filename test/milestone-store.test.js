import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { createMilestoneRepository } from '../milestone-store.js';

test('stores milestones and keeps one featured milestone across restarts', () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'covey-milestones-'));
  try {
    const file = path.join(directory, 'milestones.json');
    const store = createMilestoneRepository(file);
    const first = store.create({ title: ' Summer vacation ', date: '2027-07-01', featured: true });
    const second = store.create({ title: 'Birthday', date: '2027-04-20', featured: true });
    assert.equal(store.list().find((item) => item.id === first.id).featured, false);
    assert.equal(store.list().find((item) => item.id === second.id).featured, true);
    assert.deepEqual(createMilestoneRepository(file).list(), store.list());
    assert.throws(() => store.create({ title: 'Invalid', date: '2027-02-30' }), /valid milestone date/);
    store.delete(second.id);
    assert.equal(store.list().length, 1);
  } finally { fs.rmSync(directory, { recursive: true, force: true }); }
});
