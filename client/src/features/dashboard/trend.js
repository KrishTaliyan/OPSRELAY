/** Shared by the chart, its legend and its table. */
export const SERIES = [
  { key: 'created', label: 'Reported', color: 'var(--color-series-created)' },
  { key: 'resolved', label: 'Resolved', color: 'var(--color-series-resolved)' },
];

const shortDate = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', timeZone: 'UTC' });
// Dates are calendar days (YYYY-MM-DD), so they are formatted without a time zone shift.
export const formatDay = (date) => shortDate.format(new Date(`${date}T00:00:00Z`));
