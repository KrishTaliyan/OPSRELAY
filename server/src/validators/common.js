import { z } from 'zod';
import { ACTION_STATUS } from '../config/constants.js';

export const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Not a valid identifier.');
export const idParams = z.object({ id: objectId });

export const requiredText = (label, max, min = 1) =>
  z
    .string({ error: `${label} is required.` })
    .trim()
    .min(min, min === 1 ? `${label} is required.` : `${label} must be at least ${min} characters.`)
    .max(max, `${label} must be ${max} characters or fewer.`);

export const optionalText = (label, max) =>
  z.string().trim().max(max, `${label} must be ${max} characters or fewer.`);

export const dateTime = (label) =>
  z.iso
    .datetime({ offset: true, error: `${label} must be a valid date and time.` })
    .transform((value) => new Date(value));

/** Filters come from HTML selects, where "no filter" is an empty string. */
export const optionalFilter = (schema) =>
  z.preprocess((value) => (value === '' ? undefined : value), schema.optional());

export const pagination = {
  page: z.coerce.number().int().min(1).max(100_000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
};

/** MongoDB refuses a pattern that contains a null character. */
export const searchText = z
  .string()
  .trim()
  .max(100)
  .refine((value) => !value.includes('\0'), 'Search text cannot contain null characters.');

export const search = optionalFilter(searchText);

export const actionItemInput = {
  id: objectId.optional(),
  description: requiredText('Action description', 500, 3),
  ownerId: objectId,
  dueAt: dateTime('Due date').nullish(),
};

export const actionStatus = z.enum(Object.values(ACTION_STATUS));

/** PATCH bodies must change something. */
export const atLeastOneField = (schema) =>
  schema.refine((value) => Object.keys(value).length > 0, 'Provide at least one field to update.');
