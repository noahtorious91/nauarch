import { createDb, defaultDbPath } from '../client.js';
import { runMigrations } from '../migrate.js';
import { seed } from '../seed.js';

const db = createDb();
runMigrations(db);
const agents = seed(db);
console.log(`[nauarch] seeded ${agents.length} agents (${agents[0]?.id}…${agents.at(-1)?.id}) → ${defaultDbPath()}`);
