import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { groupTasks, isTaskOverdue, mergeTaskResponse, overdueTaskMessage, scheduledTaskEvents, selectGlanceTasks, selectOverdueReminder } from "../tasks.js";

const task = (id, values = {}) => ({
    id,
    title: id,
    status: "open",
    dueDate: null,
    dueTime: null,
    position: 0,
    revision: 1,
    ...values,
});

test("groups open household tasks by urgency and sorts due time before position", () => {
    const grouped = groupTasks([
        task("anytime"),
        task("later", { dueDate: "2026-10-13" }),
        task("today-late", { dueDate: "2026-10-12", dueTime: "17:00", position: 1 }),
        task("today-early", { dueDate: "2026-10-12", dueTime: "08:00", position: 99 }),
        task("overdue", { dueDate: "2026-10-11" }),
        task("done", { status: "completed" }),
    ], "2026-10-12");
    assert.deepEqual(grouped.overdue.map(({ id }) => id), ["overdue"]);
    assert.deepEqual(grouped.today.map(({ id }) => id), ["today-early", "today-late"]);
    assert.deepEqual(grouped.upcoming.map(({ id }) => id), ["later"]);
    assert.deepEqual(grouped.anytime.map(({ id }) => id), ["anytime"]);
    assert.deepEqual(grouped.completed.map(({ id }) => id), ["done"]);
});

test("dated tasks become timed or all-day calendar entries", () => {
    const scheduled = task("karate", { title: "Pack karate bag", dueDate: "2026-10-12", dueTime: "16:30" });
    const allDay = task("date-only", { dueDate: "2026-10-12" });
    assert.deepEqual(scheduledTaskEvents([
        scheduled,
        allDay,
        task("anytime"),
        task("done", { status: "completed", dueDate: "2026-10-12", dueTime: "17:00" }),
    ]), [
        { id: "task:karate", task: scheduled, kind: "task", d: "2026-10-12", tm: "16:30", te: "", t: "Pack karate bag" },
        { id: "task:date-only", task: allDay, kind: "task", d: "2026-10-12", tm: "", te: "", t: "date-only" },
    ]);
});

test("marks past dates and elapsed times overdue without flagging completed tasks", () => {
    const now = new Date(2026, 11, 12, 14, 30);
    assert.equal(isTaskOverdue(task("yesterday", { dueDate: "2026-12-11" }), now), true);
    assert.equal(isTaskOverdue(task("earlier", { dueDate: "2026-12-12", dueTime: "14:00" }), now), true);
    assert.equal(isTaskOverdue(task("later", { dueDate: "2026-12-12", dueTime: "15:00" }), now), false);
    assert.equal(isTaskOverdue(task("all-day", { dueDate: "2026-12-12" }), now), false);
    assert.equal(isTaskOverdue(task("done", { status: "completed", dueDate: "2026-12-11" }), now), false);
});

test("chooses the oldest unseen overdue task after the reminder gap", () => {
    const now = new Date(2026, 11, 12, 14, 30);
    const tasks = [
        task("newer", { dueDate: "2026-12-12", dueTime: "14:00" }),
        task("older", { dueDate: "2026-12-11" }),
        task("done", { dueDate: "2026-12-10", status: "completed" }),
    ];
    assert.equal(selectOverdueReminder(tasks, now)?.id, "older");
    assert.equal(selectOverdueReminder(tasks, now, ["older"])?.id, "newer");
    assert.equal(selectOverdueReminder(tasks, now, ["older"], now.getTime() - 10 * 60 * 1000), null);
});

test("names one or multiple assignees in an overdue reminder", () => {
    const people = [{ id: "n", name: "Nico" }, { id: "l", name: "Luca" }];
    assert.equal(overdueTaskMessage(task("one", { assigneeIds: ["n"] }), people), "Nico's task is overdue");
    assert.equal(overdueTaskMessage(task("two", { assigneeIds: ["n", "l"] }), people), "Nico and Luca's task is overdue");
    assert.equal(overdueTaskMessage(task("none"), people), "A task is overdue");
});

test("reconciles an optimistic task with the authoritative response", () => {
    const original = task("one");
    const server = task("one", { status: "completed", revision: 2 });
    assert.deepEqual(mergeTaskResponse([original], server), [server]);
});

test("adds a newly created authoritative task to the local collection", () => {
    const existing = task("one");
    const created = task("two");
    assert.deepEqual(mergeTaskResponse([existing], created), [existing, created]);
});

test("keeps Today quiet at zero tasks and surfaces every open task type by urgency", () => {
    assert.deepEqual(selectGlanceTasks([], "2026-10-12"), []);
    assert.deepEqual(
        selectGlanceTasks([task("one", { dueDate: "2026-10-12" })], "2026-10-12").map(({ id }) => id),
        ["one"],
    );
    const many = [
        task("future", { dueDate: "2026-10-13" }),
        task("today-c", { dueDate: "2026-10-12", dueTime: "12:00" }),
        task("late", { dueDate: "2026-10-10" }),
        task("today-a", { dueDate: "2026-10-12", dueTime: "08:00" }),
        task("today-b", { dueDate: "2026-10-12", dueTime: "10:00" }),
    ];
    assert.deepEqual(selectGlanceTasks(many, "2026-10-12").map(({ id }) => id), ["late", "today-a", "today-b"]);
    assert.deepEqual(selectGlanceTasks(many, "2026-10-12", 2).map(({ id }) => id), ["late", "today-a"]);
    assert.deepEqual(
        selectGlanceTasks([
            task("future", { dueDate: "2026-10-13" }),
            task("anytime"),
            task("done", { status: "completed" }),
        ], "2026-10-12").map(({ id }) => id),
        ["anytime", "future"],
    );
});

test("task UI includes rollback, conflict adoption, completion, and empty states", () => {
    const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
    assert.match(app, /householdTasks = mergeTaskResponse\(householdTasks, optimistic\)/);
    assert.match(app, /householdTasks = mergeTaskResponse\(householdTasks, previous\)/);
    assert.match(app, /response\.status === 409[\s\S]*?result\.current[\s\S]*?fetchTasks\(\)/);
    assert.match(app, /Everything’s taken care of/);
    assert.match(app, /"complete" : "reopen"/);
    assert.match(app, /ambient-task-module/);
});

test("task UI creates and edits tasks from the shared composer", () => {
    const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
    assert.match(app, /editing[\s\S]*?`\/api\/tasks\/\$\{encodeURIComponent\(editing\.id\)\}`[\s\S]*?: "\/api\/tasks"/);
    assert.match(app, /householdTasks = mergeTaskResponse\(householdTasks, result\.task\)/);
    assert.match(app, /task-composer-form["']\)\.onsubmit = saveTask/);
    assert.match(app, /assigneeIds: \[\.\.\.taskAssigneeIds\]/);
    assert.match(app, /function renderTaskAssigneeOptions\(\)/);
    assert.match(app, /activePage === "tasks"\) setTaskComposerOpen\(true, \$\("addbtn"\)\)/);
    assert.match(app, /taskBeingEdited = task/);
    assert.match(app, /method: editing \? "PUT" : "POST"/);
    assert.match(app, /revision: editing\.revision/);
    assert.match(app, /response\.status === 409[\s\S]*?taskBeingEdited = result\.current/);
    assert.match(app, /aria-label`, `Edit \$\{task\.title\}`|`Edit \$\{task\.title\}`/);
    assert.match(app, /ic\("pencil", 18\)/);
    assert.match(app, /task-add-time["']\)\.onclick/);
    assert.match(app, /task-add-date["']\)\.onclick/);
    assert.match(app, /function setTaskScheduleFields/);
    assert.match(app, /task-complete\.mp3/);
    assert.match(app, /classList\.add\("is-completing"\)/);
    assert.match(app, /playTaskCompleteSound\(\)/);
});
