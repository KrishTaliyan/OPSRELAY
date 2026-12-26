/**
 * Shows server-side validation messages next to the matching fields. Returns the messages that
 * do not belong to a visible field, so the caller can show them at the top of the form.
 */
export function applyServerErrors(error, setError, knownFields) {
  const unmatched = [];
  for (const { path, message } of error.details ?? []) {
    const field = path.split('.')[0];
    if (knownFields.includes(field)) setError(path, { type: 'server', message });
    else unmatched.push(message);
  }
  return unmatched;
}

/** Splits comma-separated text into clean values. */
export const splitTags = (text) => [
  ...new Set(
    text
      .split(',')
      .map((tag) => tag.trim().toLowerCase())
      .filter(Boolean),
  ),
];

/** Splits a textarea into one entry per non-empty line. */
export const splitLines = (text) =>
  text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
