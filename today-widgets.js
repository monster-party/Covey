export const TODAY_WIDGETS = ['up-next', 'schedule', 'tasks', 'milestone', 'home'];
export const DEFAULT_TODAY_WIDGETS = ['up-next', 'schedule', 'milestone', 'tasks'];

export function normalizeTodayWidgets(value) {
  if (value === undefined) return [...DEFAULT_TODAY_WIDGETS];
  if (!Array.isArray(value) || !value.includes('up-next') || value.length > TODAY_WIDGETS.length ||
      value.some((id) => typeof id !== 'string' || !TODAY_WIDGETS.includes(id)) ||
      new Set(value).size !== value.length) {
    throw new Error('Today widgets must include Up Next and contain unique available widgets.');
  }
  return [...value];
}

export function normalizeTodayLeftCount(value, widgets) {
  const count = value === undefined ? 1 : value;
  if (!Number.isInteger(count) || count < 1 || count > 2 || count > widgets.length)
    throw new Error('The left side must contain one or two Today widgets.');
  return count;
}

export function moveTodayWidget(widgets, leftCount, dragged, target, targetSide) {
  const next = [...widgets];
  const from = next.indexOf(dragged);
  const to = next.indexOf(target);
  if (from < 0 || to < 0 || from === to) return { widgets: next, leftCount };
  const fromLeft = from < leftCount;
  const toLeft = targetSide === 'left';
  if (!fromLeft && toLeft && leftCount === 2) {
    [next[from], next[to]] = [next[to], next[from]];
    return { widgets: next, leftCount };
  }
  next.splice(from, 1);
  const targetIndex = next.indexOf(target);
  const insertAfter = fromLeft !== toLeft || from < to;
  next.splice(targetIndex + (insertAfter ? 1 : 0), 0, dragged);
  const nextLeftCount = !fromLeft && toLeft ? 2 : fromLeft && !toLeft ? Math.max(1, leftCount - 1) : leftCount;
  return { widgets: next, leftCount: nextLeftCount };
}
