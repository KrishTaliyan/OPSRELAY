import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { env } from '../config/env.js';
// Registers every model, so its indexes exist before data is inserted.
import '../routes/index.js';
import { users } from './data.js';
import { assertSeedPassword, clearDatabase, seedDatabase } from './seedDatabase.js';

const reset = process.argv.includes('--reset');

try {
  const password = process.env.SEED_PASSWORD;
  assertSeedPassword(password, env.isProduction);
  if (reset && env.isProduction) throw new Error('Refusing to reset a production database.');

  await connectDatabase(env.MONGODB_URI);
  if (reset) {
    await clearDatabase();
    console.log('Removed all existing OpsRelay records.');
  }

  const inserted = await seedDatabase({ password });
  console.log('Records added:');
  console.table(inserted);
  console.log(`Demo accounts: ${users.map((user) => user.email).join(', ')}`);
  console.log('They sign in with the SEED_PASSWORD value from your environment.');
} catch (error) {
  console.error(`Seeding failed: ${error.message}`);
  process.exitCode = 1;
} finally {
  await disconnectDatabase();
}
