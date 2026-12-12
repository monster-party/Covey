import assert from "node:assert/strict";
import test from "node:test";
import { parseSpokenSchedule } from "../spoken-schedule.js";

const now = new Date(2026, 11, 12, 9);
const people = [
    { id: "luca", name: "Luca" },
    { id: "nico", name: "Nico" },
    { id: "lauren", name: "Lauren" },
];
const parse = (text) => parseSpokenSchedule(text, { now, people });

test("extracts a coming weekday, spoken hour, and household person", () => {
    assert.deepEqual(parse("Luca has karate Friday at five"), {
        title: "Luca has karate",
        date: "2026-12-18",
        time: "17:00",
        endTime: "",
        personIds: ["luca"],
        assumedTime: true,
    });
});

test("extracts an explicit time range without retaining schedule words in the title", () => {
    const result = parse("Soccer on December 20 from 4 to 5 PM");
    assert.equal(result.title, "Soccer");
    assert.equal(result.date, "2026-12-20");
    assert.equal(result.time, "16:00");
    assert.equal(result.endTime, "17:00");
    assert.equal(result.assumedTime, false);
});

test("keeps date-only speech free of an implied morning time", () => {
    const result = parse("Pick up groceries tomorrow morning");
    assert.equal(result.title, "Pick up groceries");
    assert.equal(result.date, "2026-12-13");
    assert.equal(result.time, "");
});

test("allows a scheduling-only utterance and preserves standalone names", () => {
    const schedule = parse("tomorrow at 7 PM");
    assert.equal(schedule.title, "");
    assert.equal(schedule.date, "2026-12-13");
    assert.equal(schedule.time, "19:00");
    assert.deepEqual(parse("Nico and Luca need a ride").personIds, ["luca", "nico"]);
    assert.deepEqual(parse("Nicolas needs a ride").personIds, []);
});
