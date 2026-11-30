// Public visibility rules shared by every public page.
// An item is shown unless it is in the Trash, is a Draft, or is scheduled for later.
export function toMillis(t) {
  if (!t) return 0;
  if (typeof t.toMillis === 'function') return t.toMillis();
  if (t instanceof Date) return t.getTime();
  if (typeof t.seconds === 'number') return t.seconds * 1000;
  const n = Number(t);
  return Number.isFinite(n) ? n : 0;
}

export function isLive(item, now = Date.now()) {
  if (!item) return false;
  if (item.trashed) return false;
  const s = item.status;
  if (s === 'Draft' || s === 'Trashed' || s === 'Archived') return false;
  if (s === 'Scheduled') return toMillis(item.publishAt) <= now;
  return true;
}

/** Filter a list of plain objects ({id, ...data}) down to what the public may see. */
export const liveOnly = (items, now = Date.now()) => (items || []).filter((i) => isLive(i, now));
