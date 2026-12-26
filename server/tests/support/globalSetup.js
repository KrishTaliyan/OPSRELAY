import { MongoMemoryReplSet } from 'mongodb-memory-server';

/** One in-memory replica set for the whole run. Each test file uses its own database inside it. */
export default async function setup({ provide }) {
  const replicaSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  provide('mongoUri', replicaSet.getUri());
  return () => replicaSet.stop();
}
