import * as z from 'zod';

const byteLength = (text) => new TextEncoder().encode(text).length;

/** The same rule as the API: bcrypt ignores everything after 72 bytes. */
export const newPassword = z
  .string()
  .min(10, 'Use at least 10 characters.')
  .refine((value) => byteLength(value) <= 72, 'This password is too long. Use 72 characters or fewer.');
