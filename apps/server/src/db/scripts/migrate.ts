import { createDb, defaultDbPath } from '../client.js';
import { runMigrations } from '../migrate.js';

runMigrations(createDb());
console.log(`[nauarch] migrations applied → ${defaultDbPath()}`);
