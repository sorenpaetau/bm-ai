import { execSync } from "node:child_process";

// Runs before `next build` on Vercel. Applies the schema and seeds demo data when a database is
// connected; otherwise skips with a warning so the site still builds (Vercel's very first deploy
// happens on import, before a database can be attached).
const url = process.env.DATABASE_URL ?? process.env.POSTGRES_URL;
if (!url) {
  console.warn("⚠ No DATABASE_URL set: skipping migrate and seed. Attach a Neon database in Vercel → Storage, then redeploy.");
  process.exit(0);
}
execSync("tsx scripts/migrate.ts && tsx scripts/seed.ts && tsx scripts/stripe-webhook.ts", { stdio: "inherit", env: { ...process.env, DATABASE_URL: url } });

// Jens's five-winery test pages (scripts/winery-tests.ts). Best effort: it copies pictures from the
// wineries' websites, and a slow or unreachable site must never stop the deploy.
try {
  execSync("node --conditions=react-server --import tsx scripts/winery-tests.ts", {
    stdio: "inherit",
    env: { ...process.env, DATABASE_URL: url },
    timeout: 200_000,
  });
} catch (err) {
  console.warn("⚠ Winery test pages skipped this time:", err instanceof Error ? err.message : err);
}
