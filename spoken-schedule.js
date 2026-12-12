import * as chrono from "chrono-node";

const numberWords = new Map([
    ["one", 1], ["two", 2], ["three", 3], ["four", 4],
    ["five", 5], ["six", 6], ["seven", 7], ["eight", 8],
    ["nine", 9], ["ten", 10], ["eleven", 11], ["twelve", 12],
]);

const pad = (value) => String(value).padStart(2, "0");
const dateKey = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const timeKey = (hour, minute) => `${pad(hour)}:${pad(minute)}`;

function normalizeSpokenHours(text) {
    return text.replace(/\b(at|from|to)\s+(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b/gi,
        (_match, lead, word) => `${lead} ${numberWords.get(word.toLowerCase())}`);
}

function mentionedPeople(text, people) {
    const normalized = text.toLocaleLowerCase().replace(/’/g, "'");
    return (people || []).filter((person) => {
        const name = String(person.name || "").toLocaleLowerCase().replace(/’/g, "'");
        if (!name) return false;
        let position = -1;
        while ((position = normalized.indexOf(name, position + 1)) >= 0) {
            const before = normalized[position - 1] || "";
            const after = normalized[position + name.length] || "";
            if (!/[\p{L}\p{N}]/u.test(before) && !/[\p{L}\p{N}]/u.test(after)) return true;
        }
        return false;
    }).map((person) => person.id);
}

export function parseSpokenSchedule(transcript, { now = new Date(), people = [] } = {}) {
    const spoken = String(transcript || "").trim();
    const normalized = normalizeSpokenHours(spoken);
    const result = chrono.parse(normalized, now, { forwardDate: true })[0];
    const parsed = { title: spoken, date: "", time: "", endTime: "", personIds: mentionedPeople(spoken, people), assumedTime: false };
    if (!result) return parsed;

    const start = result.start;
    const hasDate = ["day", "weekday", "month", "year"].some((part) => start.isCertain(part));
    const hasTime = start.isCertain("hour");
    if (!hasDate && !hasTime) return parsed;

    if (hasDate) parsed.date = dateKey(start.date());
    if (hasTime) {
        let hour = start.get("hour");
        const minute = start.get("minute") || 0;
        const hasPeriod = /\b(?:am|pm|a\.m\.|p\.m\.|morning|afternoon|evening|tonight|noon|midnight)\b/i.test(result.text);
        if (!hasPeriod && hour >= 1 && hour <= 7) {
            hour += 12;
            parsed.assumedTime = true;
        }
        parsed.time = timeKey(hour, minute);
        if (result.end?.isCertain("hour")) {
            let endHour = result.end.get("hour");
            if (!hasPeriod && endHour >= 1 && endHour <= 7) endHour += 12;
            parsed.endTime = timeKey(endHour, result.end.get("minute") || 0);
        }
    }

    const before = normalized.slice(0, result.index);
    const after = normalized.slice(result.index + result.text.length);
    const cleaned = `${before}${after}`
        .replace(/\b(?:on|at|due|by|for)\s*$/i, "")
        .replace(/\s+/g, " ")
        .replace(/^[\s,.:;-]+|[\s,.:;-]+$/g, "")
        .trim();
    parsed.title = cleaned;
    return parsed;
}
