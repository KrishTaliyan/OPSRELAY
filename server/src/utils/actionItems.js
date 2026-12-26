import mongoose from 'mongoose';
import { ACTION_STATUS } from '../config/constants.js';

/**
 * Merges submitted action items with stored ones. An item whose id matches keeps its creation
 * time and progress, so editing a document never resets its history.
 */
export function mergeActionItems(submitted, stored = [], now = new Date()) {
  const storedById = new Map(stored.map((item) => [String(item._id), item]));
  return submitted.map((item) => {
    const previous = item.id ? storedById.get(item.id) : undefined;
    const status = item.status ?? previous?.status ?? ACTION_STATUS.PENDING;
    return {
      _id: previous?._id ?? new mongoose.Types.ObjectId(),
      description: item.description,
      ownerId: item.ownerId,
      dueAt: item.dueAt ?? null,
      status,
      createdAt: previous?.createdAt ?? now,
      completedAt: status === ACTION_STATUS.COMPLETED ? (previous?.completedAt ?? now) : null,
    };
  });
}
