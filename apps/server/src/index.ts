import { buildApp } from './app.js';

async function main() {
  const app = await buildApp();
  const { port, simOnly, maxConcurrentRuns } = app.ctx.config;
  await app.listen({ host: '127.0.0.1', port });
  console.log(
    `[nauarch] server listening on http://127.0.0.1:${port}` +
      ` · runner=${simOnly ? 'sim' : 'real'} · maxConcurrentRuns=${maxConcurrentRuns}`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
