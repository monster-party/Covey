export function taskDateKey(date = new Date()) {
    const pad = (value) => String(value).padStart(2, "0");
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function compareTasks(a, b) {
    const dateA = a.dueDate || "9999-12-31";
    const dateB = b.dueDate || "9999-12-31";
    return dateA.localeCompare(dateB) ||
        (a.dueTime || "99:99").localeCompare(b.dueTime || "99:99") ||
        (Number(a.position) || 0) - (Number(b.position) || 0) ||
        String(a.title || "").localeCompare(String(b.title || ""));
}

export function groupTasks(tasks, today = taskDateKey()) {
    const groups = { overdue: [], today: [], upcoming: [], anytime: [], completed: [] };
    for (const task of tasks || []) {
        if (task.status === "completed") groups.completed.push(task);
        else if (!task.dueDate) groups.anytime.push(task);
        else if (task.dueDate < today) groups.overdue.push(task);
        else if (task.dueDate === today) groups.today.push(task);
        else groups.upcoming.push(task);
    }
    Object.values(groups).forEach((items) => items.sort(compareTasks));
    groups.completed.sort((a, b) =>
        String(b.completedAt || b.updatedAt || "").localeCompare(String(a.completedAt || a.updatedAt || "")),
    );
    return groups;
}

export function mergeTaskResponse(tasks, task) {
    const existing = tasks.some((candidate) => candidate.id === task.id);
    return existing
        ? tasks.map((candidate) => candidate.id === task.id ? task : candidate)
        : [...tasks, task];
}

export function selectGlanceTasks(tasks, today = taskDateKey(), limit = 3) {
    const groups = groupTasks(tasks, today);
    return [
        ...groups.overdue,
        ...groups.today,
        ...groups.anytime,
        ...groups.upcoming,
    ].slice(0, limit);
}

export function scheduledTaskEvents(tasks) {
    return (tasks || [])
        .filter((task) => task.status !== "completed" && task.dueDate)
        .map((task) => ({
            id: `task:${task.id}`,
            task,
            kind: "task",
            d: task.dueDate,
            tm: task.dueTime || "",
            te: "",
            t: task.title,
        }));
}

export function isTaskOverdue(task, now = new Date()) {
    if (!task?.dueDate || task.status === "completed") return false;
    const today = taskDateKey(now);
    if (task.dueDate < today) return true;
    if (task.dueDate > today || !task.dueTime) return false;
    const hours = String(now.getHours()).padStart(2, "0");
    const minutes = String(now.getMinutes()).padStart(2, "0");
    return task.dueTime < `${hours}:${minutes}`;
}

export function selectOverdueReminder(tasks, now, seenIds = [], lastShownAt = 0, gapMs = 30 * 60 * 1000) {
    if (now.getTime() - lastShownAt < gapMs) return null;
    const seen = new Set(seenIds);
    return (tasks || [])
        .filter((task) => isTaskOverdue(task, now) && !seen.has(task.id))
        .sort(compareTasks)[0] || null;
}

export function overdueTaskMessage(task, people = []) {
    const names = (task?.assigneeIds || [])
        .map((id) => people.find((person) => person.id === id)?.name)
        .filter(Boolean);
    if (!names.length) return "A task is overdue";
    const assignees = new Intl.ListFormat(undefined, { style: "long", type: "conjunction" }).format(names);
    return `${assignees}'s task is overdue`;
}
