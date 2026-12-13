import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { createMilestoneRepository } from '../milestone-store.js';

test('stores a single automatically featured milestone across restarts', () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'covey-milestones-'));
  try {
    const file = path.join(directory, 'milestones.json');
    const store = createMilestoneRepository(file);
    const first = store.create({ title: ' Summer vacation ', date: '2027-07-01' });
    assert.equal(first.featured, true);
    assert.throws(() => store.create({ title: 'Birthday', date: '2027-04-20' }), /Only one milestone/);
    const edited = store.update(first.id, { title: 'Summer trip', featured: false });
    assert.equal(edited.featured, true);
    assert.equal(edited.title, 'Summer trip');
    assert.deepEqual(createMilestoneRepository(file).list(), store.list());
    store.delete(first.id);
    assert.throws(() => store.create({ title: 'Invalid', date: '2027-02-30' }), /valid milestone date/);
    assert.equal(store.list().length, 0);
  } finally { fs.rmSync(directory, { recursive: true, force: true }); }
});

test('keeps the previously featured milestone when reducing older multi-milestone data', () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'covey-milestones-legacy-'));
  try {
    const file = path.join(directory, 'milestones.json');
    const old = { version: 1, milestones: [
      { id: 'first', title: 'Trip', date: '2027-07-01', featured: false },
      { id: 'second', title: 'Birthday', date: '2027-04-20', featured: true },
    ] };
    fs.writeFileSync(file, JSON.stringify(old));
    const store = createMilestoneRepository(file);
    assert.deepEqual(store.list().map((item) => item.id), ['second']);
    assert.deepEqual(JSON.parse(fs.readFileSync(`${file}.multiple-backup`, 'utf8')), old);
  } finally { fs.rmSync(directory, { recursive: true, force: true }); }
});
