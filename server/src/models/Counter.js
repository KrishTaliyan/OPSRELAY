import mongoose from 'mongoose';

const counterSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  seq: { type: Number, default: 0 },
});

export const Counter = mongoose.model('Counter', counterSchema);

/**
 * Atomically reserves the next value of a named sequence. MongoDB serialises the $inc, so
 * concurrent callers (even on different server instances) always receive different numbers.
 */
export async function nextSequence(name) {
  const increment = () =>
    Counter.findOneAndUpdate({ _id: name }, { $inc: { seq: 1 } }, { upsert: true, returnDocument: 'after' }).lean();
  try {
    return (await increment()).seq;
  } catch (error) {
    // Two first-ever callers can both try to insert the counter. The loser retries as an update.
    if (error.code === 11000) return (await increment()).seq;
    throw error;
  }
}
