export const sendData = (res, data, status = 200) => res.status(status).json({ success: true, data });

export function paginate({ page, limit, total }) {
  return { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) };
}

export const plural = (count, noun) => `${count} ${noun}${count === 1 ? '' : 's'}`;

/** Makes user input safe to embed in a regular expression, so search text is always literal. */
export function toSearchRegex(text) {
  return new RegExp(text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
}
