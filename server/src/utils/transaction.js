import mongoose from 'mongoose';

// Runs `work(session)` in a MongoDB transaction and returns its result.
export async function withTransaction(work) {
  const session = await mongoose.startSession();
  try {
    return await session.withTransaction(() => work(session));
  } finally {
    await session.endSession();
  }
}
