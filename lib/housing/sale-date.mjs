export function shanghaiDate(now = new Date()) {
  return new Date(now.getTime() + 8 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export function isRecentSaleDate(date, today = shanghaiDate()) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date > today) return false;
  const parsed = new Date(date);
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) return false;
  const start = new Date(today);
  const day = start.getUTCDate();
  start.setUTCDate(1);
  start.setUTCMonth(start.getUTCMonth() - 6);
  const daysInMonth = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 0)).getUTCDate();
  start.setUTCDate(Math.min(day, daysInMonth));
  return date >= start.toISOString().slice(0, 10);
}

export function isRecentPublishedSale(date, today = shanghaiDate()) {
  // If the seller only publishes a month, include it once the whole reported period is inside the window.
  return isRecentSaleDate(/^\d{4}-\d{2}$/.test(date) ? `${date}-01` : date, today);
}
