#!/usr/bin/env node
/**
 * STAGE-02 — local release-candidate rehearsal.
 *
 * Proves, at one candidate SHA and on synthetic data only, the release
 * mechanics the roadmap requires: a clean install from the committed tree,
 * applying the candidate's migrations on top of the previous candidate's
 * schema (upgrade), a failed migration rolling back atomically and a
 * forward-fix succeeding, the existing backup/restore rehearsal, pgTAP,
 * PostgREST/concurrency smokes, and a smoke of the built demo artifact.
 *
 * Environment honesty: everything here runs against the **local** Supabase
 * stack and a loopback preview. There is no hosted staging environment (the
 * owner scoped STAGE-01 to local-only), so this is `local` evidence, not
 * staging or production evidence.
 *
 * Usage:
 *   node scripts/release-candidate-rehearsal.mjs
 *
 * Prerequisites: the local stack is running (`npx supabase start`), and the
 * host has psql/pg_dump (postgresql-client). Connection settings come from
 * `supabase status -o env` unless DB_URL/API_URL/ANON_KEY/JWT_SECRET are
 * already exported.
 *
 * The upgrade baseline is the previous release candidate's merge commit. It
 * adds the REL-ABUSE-01 migrations on top of an existing schema with data,
 * which is exactly the upgrade step a deployment performs.
 */

import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SCRATCH = join(ROOT, "test-results/stage-02");
const CLEAN_DIR = join(SCRATCH, "clean-install");
const LOCK_FILE = join(SCRATCH, "run.lock");
const RUN_ID = randomUUID().replaceAll("-", "").slice(0, 12);
const EVIDENCE_FILE = join(SCRATCH, `rehearsal-${RUN_ID}.json`);
const PREVIEW_PORT = 4182;

// The immediately previous release candidate (REL-BACKUP-01 merge) before the
// REL-ABUSE-01 migrations. Upgrade = apply this candidate's new migrations on
// top of it, with data already present.
const BASE_SHA = process.env.STAGE02_BASE_SHA ?? "e2cdcf6";

const phases = [];
let stackEnv = {};

function redact(text) {
  return String(text ?? "").replace(/(\b[a-z][a-z0-9+.-]*:\/\/)[^\s/@]+@/gi, "$1***@");
}

function fail(message) {
  throw new Error(redact(message));
}

/** Run a host command and capture text output; never logs connection URLs. */
function run(command, args, options = {}) {
  const started = Date.now();
  const result = spawnSync(command, args, {
    cwd: options.cwd ?? ROOT,
    encoding: "utf8",
    timeout: options.timeout ?? 600_000,
    env: { ...process.env, ...(options.env ?? {}) },
    stdio: options.stdio ?? ["ignore", "pipe", "pipe"],
    maxBuffer: 128 * 1024 * 1024,
  });
  const durationMs = Date.now() - started;
  if (result.error) fail(`${command} failed to start: ${result.error.message}`);
  if (result.status !== 0 && !options.allowFailure) {
    const details = [result.stdout, result.stderr].filter(Boolean).join("\n").trim();
    fail(
      `${command} ${args.join(" ")} failed (exit ${result.status})${details ? `:\n${details}` : ""}`,
    );
  }
  return { ...result, durationMs };
}

async function phase(name, fn) {
  const started = Date.now();
  process.stdout.write(`[stage-02] ${name} ... `);
  const details = await fn();
  const durationMs = Date.now() - started;
  process.stdout.write(`ok (${(durationMs / 1000).toFixed(1)}s)\n`);
  phases.push({ name, status: "pass", durationMs, details: details ?? null });
  return details;
}

function sha256(file) {
  return createHash("sha256").update(readFileSync(file)).digest("hex");
}

function acquireLock() {
  mkdirSync(SCRATCH, { recursive: true });
  if (existsSync(LOCK_FILE)) {
    const owner = Number.parseInt(readFileSync(LOCK_FILE, "utf8").trim(), 10);
    let alive = false;
    try {
      process.kill(owner, 0);
      alive = Number.isFinite(owner) && owner > 0;
    } catch {
      alive = false;
    }
    if (alive && owner !== process.pid) {
      fail(
        `another rehearsal (pid ${owner}) owns ${LOCK_FILE}; refusing to run concurrently`,
      );
    }
  }
  writeFileSync(LOCK_FILE, `${process.pid}\n`);
}

function releaseLock() {
  try {
    if (readFileSync(LOCK_FILE, "utf8").trim() === String(process.pid)) rmSync(LOCK_FILE);
  } catch {
    // Already gone.
  }
}

function assertLoopback(raw, label) {
  assert.ok(
    raw,
    `${label} is missing; start the local stack and use supabase status -o env`,
  );
  const parsed = new URL(raw);
  const host = parsed.hostname.replace(/^\[|\]$/g, "");
  const loopback = host === "localhost" || host === "::1" || host.startsWith("127.");
  assert.ok(loopback, `${label} must target loopback only; refusing ${host}`);
  return parsed;
}

function loadStackEnv() {
  // Single target: everything (psql, pgTAP, db reset) must run against the
  // one stack the Supabase CLI currently resolves. The connection details
  // always come from `supabase status -o env`, so an env override pointing
  // at a *different* stack is a setup error: psql phases would hit one
  // database while the CLI resets another. Conflicting overrides are
  // rejected before any write. (Use the CLI's own stack selection, e.g.
  // SUPABASE_STACK, to rehearse against a different disposable stack; then
  // status reports that stack and every phase agrees.)
  const status = run("npx", ["supabase", "status", "-o", "env"], { timeout: 120_000 });
  const parsed = {};
  for (const line of status.stdout.split("\n")) {
    const match = /^([A-Z0-9_]+)="?([^"]*)"?$/.exec(line.trim());
    if (match) parsed[match[1]] = match[2];
  }
  stackEnv = {
    DB_URL: parsed.DB_URL,
    API_URL: parsed.API_URL,
    ANON_KEY: parsed.ANON_KEY,
    JWT_SECRET: parsed.JWT_SECRET,
  };
  for (const key of ["DB_URL", "API_URL"]) {
    if (process.env[key] && process.env[key] !== stackEnv[key]) {
      fail(
        `${key} points at a different target than the stack the Supabase CLI ` +
          `resolves. The rehearsal uses one stack for every phase (psql, ` +
          `pgTAP, db reset); unset ${key}, or select the stack through the CLI ` +
          `(e.g. SUPABASE_STACK) so all phases agree.`,
      );
    }
  }
}

function connectionEnvironment() {
  const dbUrl = assertLoopback(stackEnv.DB_URL, "DB_URL");
  return {
    PGHOST: dbUrl.hostname.replace(/^\[|\]$/g, ""),
    PGPORT: dbUrl.port || "5432",
    PGUSER: decodeURIComponent(dbUrl.username) || "postgres",
    PGPASSWORD: decodeURIComponent(dbUrl.password),
    PGDATABASE: decodeURIComponent(dbUrl.pathname.replace(/^\//, "")) || "postgres",
  };
}

function psql(sqlFile, options = {}) {
  return run(
    "psql",
    [
      "-X",
      "--no-psqlrc",
      "--set=ON_ERROR_STOP=1",
      ...(options.singleTransaction ? ["--single-transaction"] : []),
      ...(options.tuplesOnly ? ["--tuples-only", "--no-align"] : []),
      ...(sqlFile ? ["--file", sqlFile] : []),
      ...(options.command ? ["--command", options.command] : []),
    ],
    { env: connectionEnvironment(), allowFailure: options.allowFailure },
  );
}

function psqlQuery(sql) {
  return psql(null, {
    command: sql,
    tuplesOnly: true,
  })
    .stdout.split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .join("\n");
}

/**
 * Count existing rows in every application table of the public and private
 * schemas. The committed seed is empty on purpose, so any row here is
 * someone's local account workspace data — organizations and carts in
 * `public`, saved privacy decisions and other account state in `private` —
 * the exact data the destructive rebuild would erase.
 */
function applicationRows() {
  const query = psqlQuery(
    "select string_agg(" +
      "format('select %L as t, count(*) as n from %s.%I', " +
      "schemaname || '.' || tablename, schemaname, tablename), ' union all ') " +
      "from pg_tables where schemaname in ('public', 'private')",
  );
  if (!query) return { total: 0, tables: [] };
  const tables = psqlQuery(query)
    .split("\n")
    .map((line) => line.split("|"))
    .filter((parts) => parts.length === 2)
    .map(([name, count]) => ({ name, rows: Number.parseInt(count, 10) }))
    .filter((entry) => Number.isFinite(entry.rows) && entry.rows > 0);
  return {
    total: tables.reduce((sum, entry) => sum + entry.rows, 0),
    tables: tables.map((entry) => `${entry.name}=${entry.rows}`),
  };
}

/** Write a git-archive of one commit path into a directory, binary-safe. */
function extractCommitPath(sha, path, destination) {
  rmSync(destination, { recursive: true, force: true });
  mkdirSync(destination, { recursive: true });
  const archive = spawnSync("git", ["archive", "--format=tar", sha, path], {
    cwd: ROOT,
    maxBuffer: 256 * 1024 * 1024,
  });
  assert.equal(archive.status, 0, "git archive failed");
  const untar = spawnSync("tar", ["-x", "-C", destination], {
    input: archive.stdout,
    maxBuffer: 256 * 1024 * 1024,
  });
  assert.equal(untar.status, 0, "failed to extract the git archive");
}

function migrationFiles(dir) {
  return readdirSync(dir)
    .filter((name) => name.endsWith(".sql"))
    .sort();
}

function migrationVersion(fileName) {
  return fileName.slice(0, 14);
}

function recordMigration(version, name) {
  psql(null, {
    command:
      "insert into supabase_migrations.schema_migrations (version, name) " +
      `values ('${version}', '${name.replaceAll("'", "''")}') ` +
      "on conflict (version) do nothing",
  });
}

function appliedVersions() {
  return psqlQuery(
    "select version from supabase_migrations.schema_migrations order by version",
  )
    .split("\n")
    .filter(Boolean);
}

async function waitForPreview(url, deadlineMs = 20_000) {
  const started = Date.now();
  let lastError = "no attempt";
  while (Date.now() - started < deadlineMs) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(2_000) });
      if (response.ok) return true;
      lastError = `HTTP ${response.status}`;
    } catch (error) {
      lastError = `${error.name}: ${error.message} / ${error.cause?.code ?? error.cause?.message ?? "no cause"}`;
    }
    await new Promise((resolvePromise) => setTimeout(resolvePromise, 300));
  }
  return { ready: false, lastError };
}

async function main() {
  acquireLock();
  const candidateSha = run("git", ["rev-parse", "HEAD"]).stdout.trim();
  // Untracked files count as dirty: an untracked migration would otherwise be
  // applied by the upgrade while the evidence calls the checkout clean.
  const dirty =
    run("git", ["status", "--porcelain"]).stdout.trim() === "" ? "clean" : "dirty";
  if (dirty === "dirty") {
    console.error(
      "[stage-02] warning: the working tree is dirty (including untracked " +
        "files); the rehearsal does not fully describe the recorded candidate " +
        "revision",
    );
  }
  run("git", ["cat-file", "-e", BASE_SHA]);
  loadStackEnv();
  assertLoopback(stackEnv.API_URL, "API_URL");

  const versions = {
    node: run("node", ["--version"]).stdout.trim(),
    npm: run("npm", ["--version"]).stdout.trim(),
    supabase: run("npx", ["supabase", "--version"], { timeout: 120_000 }).stdout.trim(),
    psql: run("psql", ["--version"])
      .stdout.trim()
      .replace(/^psql \(PostgreSQL\) /, ""),
    database: psqlQuery("show server_version"),
  };

  // Pre-flight data guard: the rehearsal rebuilds the schema and finally
  // resets the stack, which erases any local account workspace data on the
  // target. The committed seed is empty, so any existing application rows —
  // in `public` (organizations, carts, requests) or in `private` (saved
  // privacy decisions, account state) — mean the stack holds someone's data;
  // refuse unless the operator explicitly acknowledges the loss.
  const allowDataLoss = process.env.STAGE02_ALLOW_DATA_LOSS === "1";
  const existingRows = applicationRows();
  if (existingRows.total > 0 && !allowDataLoss) {
    fail(
      `the target database already holds ${existingRows.total} application rows ` +
        `(${existingRows.tables.join(", ")}). The rehearsal rebuilds the schema and ` +
        `finally resets the stack, which would erase them. Rehearse against a ` +
        `disposable stack (select it through the Supabase CLI), or export/back up ` +
        `the data first; to acknowledge the loss explicitly, set ` +
        `STAGE02_ALLOW_DATA_LOSS=1 (recorded in the evidence).`,
    );
  }
  if (existingRows.total > 0) {
    console.error(
      `[stage-02] warning: STAGE02_ALLOW_DATA_LOSS=1 set; the rehearsal will erase ` +
        `${existingRows.total} existing application rows (${existingRows.tables.join(", ")})`,
    );
  }

  console.log(
    `[stage-02] candidate ${candidateSha.slice(0, 7)} (${dirty}), base ${BASE_SHA}, run ${RUN_ID}`,
  );

  // 1. Clean install from the committed tree: proves the release builds from a
  // pristine checkout with no local files and passes the full local gate.
  const cleanInstall = await phase("clean install and local gate", () => {
    // Development aid only: the committed evidence run never sets this. It
    // lets a script author iterate on later phases without a fresh npm ci.
    // The clean install is also the source of the candidate's committed
    // migrations and tests, so reuse is only allowed when it was extracted
    // from exactly this candidate SHA.
    if (
      process.env.STAGE02_REUSE_CLEAN_INSTALL === "1" &&
      existsSync(join(CLEAN_DIR, "dist/index.html"))
    ) {
      const marker = join(CLEAN_DIR, ".stage-02-clean-install-sha");
      const recorded = existsSync(marker) ? readFileSync(marker, "utf8").trim() : "";
      assert.equal(
        recorded,
        candidateSha,
        "STAGE02_REUSE_CLEAN_INSTALL=1 but the existing clean install was built " +
          "from a different SHA; the upgrade would rehearse the wrong tree. " +
          "Unset the variable and let the rehearsal extract the current HEAD.",
      );
      return {
        reused: true,
        distIndexSha256: sha256(join(CLEAN_DIR, "dist/index.html")),
        assetFiles: readdirSync(join(CLEAN_DIR, "dist/assets")).length,
        gate: "reused the previous clean install (development aid)",
      };
    }
    rmSync(CLEAN_DIR, { recursive: true, force: true });
    mkdirSync(CLEAN_DIR, { recursive: true });
    const archive = spawnSync("git", ["archive", "--format=tar", "HEAD"], {
      cwd: ROOT,
      maxBuffer: 512 * 1024 * 1024,
    });
    assert.equal(archive.status, 0, "git archive failed");
    const untar = spawnSync("tar", ["-x", "-C", CLEAN_DIR], {
      input: archive.stdout,
      maxBuffer: 512 * 1024 * 1024,
    });
    assert.equal(untar.status, 0, "failed to extract the committed tree");
    writeFileSync(join(CLEAN_DIR, ".stage-02-clean-install-sha"), `${candidateSha}\n`);

    const install = spawnSync("npm", ["ci", "--no-audit", "--no-fund"], {
      cwd: CLEAN_DIR,
      encoding: "utf8",
      timeout: 900_000,
      stdio: ["ignore", "pipe", "pipe"],
    });
    assert.equal(
      install.status,
      0,
      `npm ci failed in the clean checkout:\n${install.stderr}`,
    );
    const format = spawnSync("npm", ["run", "format"], {
      cwd: CLEAN_DIR,
      encoding: "utf8",
      timeout: 300_000,
      stdio: ["ignore", "pipe", "pipe"],
    });
    assert.equal(
      format.status,
      0,
      `npm run format failed in the clean checkout:\n${format.stderr}`,
    );
    const verify = spawnSync("npm", ["run", "verify"], {
      cwd: CLEAN_DIR,
      encoding: "utf8",
      timeout: 1_200_000,
      stdio: ["ignore", "pipe", "pipe"],
    });
    assert.equal(
      verify.status,
      0,
      `npm run verify failed in the clean checkout:\n${verify.stderr}`,
    );

    const indexFile = join(CLEAN_DIR, "dist/index.html");
    assert.ok(existsSync(indexFile), "the clean checkout produced no dist/index.html");
    const assetFiles = readdirSync(join(CLEAN_DIR, "dist/assets")).length;
    return {
      checkout: "git archive HEAD (committed tree only)",
      distIndexSha256: sha256(indexFile),
      assetFiles,
      gate: "npm ci + npm run format + npm run verify",
    };
  });

  // 2. Upgrade: rebuild the previous candidate's schema and seed, add data,
  // then apply this candidate's new migrations on top (a real deploy step).
  const upgrade = await phase("migration upgrade from the previous candidate", () => {
    const baseRoot = join(SCRATCH, "base-checkout");
    extractCommitPath(BASE_SHA, "supabase/migrations", baseRoot);
    const baseDir = join(baseRoot, "supabase/migrations");
    const baseSeed = join(SCRATCH, "base-seed.sql");
    const seed = spawnSync("git", ["show", `${BASE_SHA}:supabase/seed.sql`], {
      cwd: ROOT,
      encoding: "utf8",
      maxBuffer: 64 * 1024 * 1024,
    });
    assert.equal(seed.status, 0, "could not read the base seed");
    writeFileSync(baseSeed, seed.stdout);

    // Rebuild the previous candidate's database from the local cluster
    // baseline: auth/extensions schemas stay, application schemas are dropped.
    psql(null, {
      command:
        "drop schema if exists public cascade; " +
        "drop schema if exists private cascade; " +
        "create schema public; " +
        "grant usage on schema public to public; " +
        "delete from supabase_migrations.schema_migrations;",
    });
    const baseFiles = migrationFiles(baseDir);
    assert.ok(baseFiles.length >= 17, "the base candidate has too few migrations");
    for (const file of baseFiles) {
      psql(join(baseDir, file), { singleTransaction: true });
      recordMigration(migrationVersion(file), file.slice(15).replace(/\.sql$/, ""));
    }
    psql(baseSeed);
    const baseVersions = appliedVersions();
    assert.equal(
      baseVersions.length,
      baseFiles.length,
      "base migration history is incomplete",
    );

    // Synthetic fixture rows that must survive the upgrade. The seed file is
    // intentionally empty, so the owning user is created here with a fixed
    // synthetic identity (same shape the pgTAP tests use).
    const createdBy = randomUUID();
    const fixtureEmail = `stage02-${RUN_ID}@example.test`;
    psql(null, {
      command:
        "insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at) " +
        `values ('${createdBy}'::uuid, '00000000-0000-0000-0000-000000000000', 'authenticated', ` +
        `'authenticated', '${fixtureEmail}', '', now()) on conflict (id) do nothing;`,
    });
    const fixtureName = `stage02-upgrade-${RUN_ID}`;
    // The organizations trigger requires the acting identity to match the
    // creator, so the fixture inserts run as that synthetic user, exactly as
    // the existing smoke scripts do.
    psql(null, {
      command:
        `select set_config('request.jwt.claim.sub', '${createdBy}', false); ` +
        `select set_config('request.jwt.claims', ` +
        `'{"sub":"${createdBy}","role":"authenticated"}', false); ` +
        "insert into public.organizations (id, name, organization_type, created_by) values " +
        `(gen_random_uuid(), '${fixtureName}', 'buyer', '${createdBy}'::uuid), ` +
        `(gen_random_uuid(), '${fixtureName}-archived', 'supplier', '${createdBy}'::uuid);`,
    });
    const beforeCount = Number.parseInt(
      psqlQuery(
        `select count(*) from public.organizations where name like '${fixtureName}%'`,
      ),
      10,
    );
    assert.equal(beforeCount, 2, "the upgrade fixture rows were not inserted");

    // Apply this candidate's new migrations, exactly as a deploy would. The
    // files come from the archived HEAD tree, not the working directory, so
    // an untracked or modified migration can never pass as committed.
    const headDir = join(CLEAN_DIR, "supabase/migrations");
    const headFiles = migrationFiles(headDir);
    const added = headFiles.filter((file) => !baseFiles.includes(file));
    assert.ok(added.length > 0, "the candidate adds no migrations on top of the base");
    for (const file of added) {
      psql(join(headDir, file), { singleTransaction: true });
      recordMigration(migrationVersion(file), file.slice(15).replace(/\.sql$/, ""));
    }
    const afterCount = Number.parseInt(
      psqlQuery(
        `select count(*) from public.organizations where name like '${fixtureName}%'`,
      ),
      10,
    );
    assert.equal(afterCount, 2, "the upgrade fixture rows did not survive");
    const abuseTable = psqlQuery(
      "select to_regclass('private.local_abuse_windows') is not null",
    );
    assert.equal(
      abuseTable,
      "t",
      "the candidate's abuse-limit table is missing after upgrade",
    );

    // pgTAP against the upgraded database: the candidate's committed tests
    // (from the archived tree, not the working directory) must pass on data
    // written by the previous candidate.
    run("npx", ["supabase", "test", "db"], { timeout: 900_000, cwd: CLEAN_DIR });

    // Remove the fixture so the stack returns to synthetic seed state.
    psql(null, {
      command:
        `delete from public.organizations where name like '${fixtureName}%'; ` +
        `delete from auth.users where id = '${createdBy}'::uuid;`,
    });
    return {
      baseMigrations: baseVersions.length,
      addedMigrations: added.map(migrationVersion),
      fixtureRowsBefore: beforeCount,
      fixtureRowsAfter: afterCount,
      pgtap: "pass on upgraded schema with pre-existing data",
    };
  });

  // 3. A failed migration rolls back atomically; the forward-fix succeeds.
  const forwardFix = await phase("failed migration rollback and forward-fix", () => {
    const schema = `stage02_fix_${RUN_ID}`;
    const broken = join(SCRATCH, "broken-migration.sql");
    const fixed = join(SCRATCH, "fixed-migration.sql");
    writeFileSync(
      broken,
      `create schema ${schema};\n` +
        `set search_path to ${schema};\n` +
        "create table items (id int primary key);\n" +
        "alter table items add column label text;\n" +
        "do $$ begin raise exception 'simulated candidate migration failure'; end $$;\n",
    );
    writeFileSync(
      fixed,
      `create schema ${schema};\n` +
        `set search_path to ${schema};\n` +
        "create table items (id int primary key);\n" +
        "alter table items add column label text;\n" +
        "insert into items (id, label) values (1, 'forward-fix ok');\n",
    );
    const failed = psql(broken, { singleTransaction: true, allowFailure: true });
    assert.notEqual(failed.status, 0, "the broken migration unexpectedly succeeded");
    const leftover = psqlQuery(`select to_regclass('${schema}.items') is null`);
    assert.equal(leftover, "t", "the failed migration left objects behind (no rollback)");
    const fix = psql(fixed, { singleTransaction: true });
    assert.equal(fix.status, 0, "the forward-fix migration failed");
    const applied = psqlQuery(`select count(*) from ${schema}.items`);
    assert.equal(applied, "1", "the forward-fix did not apply");
    psql(null, { command: `drop schema ${schema} cascade` });
    return { failureRolledBack: true, forwardFixApplied: true };
  });

  // 4. Backup/restore rehearsal (REL-BACKUP-01 procedure) at this candidate.
  const restore = await phase("backup and restore rehearsal", () => {
    const result = run("node", ["scripts/supabase-backup-restore-rehearsal.mjs"], {
      timeout: 900_000,
      env: { DB_URL: stackEnv.DB_URL },
    });
    return {
      script: "scripts/supabase-backup-restore-rehearsal.mjs",
      exit: result.status,
    };
  });

  // 5. PostgREST and concurrency smokes against the upgraded stack.
  const postgrest = await phase("PostgREST and concurrency smokes", () => {
    const env = {
      API_URL: stackEnv.API_URL,
      DB_URL: stackEnv.DB_URL,
      ANON_KEY: stackEnv.ANON_KEY,
      JWT_SECRET: stackEnv.JWT_SECRET,
    };
    run("node", ["scripts/supabase-import-postgrest-smoke.mjs"], {
      timeout: 600_000,
      env,
    });
    run("node", ["scripts/supabase-buyer-request-concurrency-smoke.mjs"], {
      timeout: 600_000,
      env,
    });
    return { postgrest: "pass", concurrency: "pass" };
  });

  // 6. Smoke the built demo artifact on a loopback preview. Vite comes from
  // the clean install's own node_modules and runs with that checkout as cwd,
  // so the phase works even when the source checkout has no dependencies
  // installed.
  const artifact = await phase("demo artifact smoke", async () => {
    const viteBin = join(CLEAN_DIR, "node_modules/.bin/vite");
    if (!existsSync(viteBin)) {
      fail(
        "the clean install did not produce node_modules/.bin/vite; " +
          "run without STAGE02_REUSE_CLEAN_INSTALL",
      );
    }
    const server = spawn(
      viteBin,
      ["preview", "--outDir", "dist", "--port", String(PREVIEW_PORT), "--strictPort"],
      { cwd: CLEAN_DIR, stdio: ["ignore", "pipe", "pipe"], detached: true },
    );
    let output = "";
    server.stdout.on("data", (chunk) => {
      output += chunk;
    });
    server.stderr.on("data", (chunk) => {
      output += chunk;
    });
    const stop = () => {
      try {
        process.kill(-server.pid, "SIGTERM");
      } catch {
        server.kill("SIGTERM");
      }
    };
    const origin = `http://127.0.0.1:${PREVIEW_PORT}`;
    try {
      const ready = await waitForPreview(`${origin}/`, 30_000);
      if (ready !== true) {
        fail(`the demo preview server did not start (${ready.lastError}):\n${output}`);
      }
      const routes = ["/", "/catalog", "/basket", "/admin", "/about"];
      for (const route of routes) {
        const response = await fetch(`${origin}${route}`, {
          signal: AbortSignal.timeout(10_000),
        });
        assert.equal(response.status, 200, `route ${route} did not return 200`);
        const body = await response.text();
        assert.match(body, /id="root"/, `route ${route} did not serve the SPA shell`);
      }
      return { routes };
    } finally {
      stop();
    }
  });

  // 7. Leave the local stack in the candidate's clean state and re-run pgTAP.
  // Both run in the archived tree, so the committed migrations, seed and
  // tests define the final state, not the working directory.
  const finalState = await phase("final reset and pgTAP", () => {
    run("npx", ["supabase", "db", "reset"], { timeout: 600_000, cwd: CLEAN_DIR });
    run("npx", ["supabase", "test", "db"], { timeout: 900_000, cwd: CLEAN_DIR });
    return { migrations: appliedVersions().length, pgtap: "pass on clean reset" };
  });

  const evidence = {
    task: "STAGE-02",
    environment: "local (loopback Supabase stack and preview); no hosted staging exists",
    runId: RUN_ID,
    candidate: { sha: candidateSha, workingTree: dirty },
    base: { sha: BASE_SHA, purpose: "previous release candidate for the upgrade path" },
    preflight: {
      existingApplicationRows: existingRows.total,
      existingRowsByTable: existingRows.tables,
      allowDataLossAcknowledged: allowDataLoss,
    },
    versions,
    phases,
    summary: {
      cleanInstall: cleanInstall.gate,
      upgrade: `${upgrade.baseMigrations} base + ${upgrade.addedMigrations.length} new migrations`,
      forwardFix: "rollback and forward-fix verified",
      restore: "pass",
      postgrest: "pass",
      artifact: artifact.routes,
      finalPgTap: "pass",
    },
    artifact: {
      distIndexSha256: cleanInstall.distIndexSha256,
      assetFiles: cleanInstall.assetFiles,
    },
  };
  writeFileSync(EVIDENCE_FILE, JSON.stringify(evidence, null, 2));
  console.log(`[stage-02] rehearsal green. Evidence: ${EVIDENCE_FILE}`);
}

try {
  await main();
} catch (error) {
  console.error(`[stage-02] FAILED: ${redact(error.message)}`);
  if (phases.length > 0) {
    console.error(`[stage-02] completed phases: ${phases.map((p) => p.name).join("; ")}`);
  }
  process.exitCode = 1;
} finally {
  releaseLock();
}
