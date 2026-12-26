import { MongoMemoryReplSet } from 'mongodb-memory-server';

/** One in-memory replica set for the whole run. Each test file uses its own database inside it. */
export default async function setup({ provide }) {
  const replicaSet = await MongoMemoryReplSet.create({
    replSet: { count: 1 },
    // The default of 10 seconds is too short for a cold start, for example while a virus scanner
    // checks the binary or on a busy CI machine.
    instanceOpts: [{ launchTimeout: 60_000 }],
  });
  provide('mongoUri', replicaSet.getUri());
  return () => replicaSet.stop();
}
