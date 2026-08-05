import { buildApp } from './app.js';

async function main() {
  const port = Number(process.env.NAUARCH_PORT ?? 4177);
  const app = await buildApp();
  await app.listen({ host: '127.0.0.1', port });
  console.log(`[nauarch] server listening on http://127.0.0.1:${port}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
