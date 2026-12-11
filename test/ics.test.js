import assert from 'node:assert/strict';
import test from 'node:test';
import { buildICS, parseEvents } from '../ics.js';

const parseOne = (data) => {
  const [event] = parseEvents(
    { data, url: 'event.ics', etag: 'test' },
    '2026-09-30',
    '2026-09-30',
  );
  return event;
};

test('round-trips multiple people and escaped category names', () => {
  const data = buildICS({
    uid: 'multi-person',
    title: 'Stan and Pat event',
    date: '2026-09-30',
    time: '18:00',
    members: ['Stan', 'Pat, Jr.'],
    personIds: ['stan', 'pat-jr'],
  });

  const event = parseOne(data);
  assert.deepEqual(event.personIds, ['stan', 'pat-jr']);
  assert.deepEqual(event.members, ['Stan', 'Pat, Jr.']);
  assert.equal(event.m, 'Stan');
});

test('continues to parse existing single-person iCalendar events', () => {
  const data = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'BEGIN:VEVENT',
    'UID:legacy',
    'DTSTAMP:20260930T120000Z',
    'SUMMARY:Stan swim',
    'CATEGORIES:Stan',
    'X-COVEY-PERSON-ID:stan',
    'DTSTART;VALUE=DATE:20260930',
    'DTEND;VALUE=DATE:20261001',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n');

  const event = parseOne(data);
  assert.deepEqual(event.personIds, ['stan']);
  assert.deepEqual(event.members, ['Stan']);
});

test('exposes event descriptions as notes for person matching', () => {
  const data = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'BEGIN:VEVENT',
    'UID:notes',
    'DTSTAMP:20260930T120000Z',
    'SUMMARY:School pickup',
    "DESCRIPTION:Ask Stan's sister about pickup",
    'LOCATION:School parking lot',
    'DTSTART;VALUE=DATE:20260930',
    'DTEND;VALUE=DATE:20261001',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n');

  const event = parseOne(data);
  assert.equal(event.notes, "Ask Stan's sister about pickup");
  assert.equal(event.location, 'School parking lot');
});

test('replaces a recurring occurrence moved to another day', () => {
  const data = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'BEGIN:VEVENT',
    'UID:luca-karate',
    'DTSTAMP:20261201T120000Z',
    'SUMMARY:Luca Karate',
    'DTSTART:20261202T170000',
    'DTEND:20261202T180000',
    'RRULE:FREQ=WEEKLY;COUNT=3',
    'END:VEVENT',
    'BEGIN:VEVENT',
    'UID:luca-karate',
    'DTSTAMP:20261201T120000Z',
    'RECURRENCE-ID:20261209T170000',
    'SUMMARY:Luca Karate',
    'DTSTART:20261211T170000',
    'DTEND:20261211T180000',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n');
  const events = parseEvents({ data, url: 'karate.ics', etag: 'test' }, '2026-12-01', '2026-12-31');
  assert.deepEqual(events.map((event) => event.d).sort(), ['2026-12-02', '2026-12-11', '2026-12-16']);
  assert.equal(events.find((event) => event.d === '2026-12-11').tm, '17:00');
});
