import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { closeSync, openSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

// REL-BACKUP-01 rehearsal: prove, against the local Supabase stack only, that
// a plain pg_dump of the application schemas (public, private) can be restored
// into an isolated database and that data, RLS, and grants survive the round
// trip. Everything here is synthetic and local: no hosted, staging or pilot
// environment is contacted, and this proves nothing about real production
// backups beyond the mechanics of dump -> prepare -> restore -> verify.

const RTO_BUDGET_MS = 30 * 60 * 1000;
const REHEARSAL_MARKER = "bk-rehearsal";

function requireLocalDatabaseUrl(raw) {
  assert.ok(raw, "DB_URL is missing; use the value from local supabase status -o env");
  const parsed = new URL(raw);
  const hostname = parsed.hostname.replace(/^\[|\]$/g, "");
  const isLoopback =
    hostname === "localhost" || hostname === "::1" || hostname.startsWith("127.");
  assert.ok(
    isLoopback,
    "DB_URL must target loopback only; refusing a non-local database",
  );
  assert.ok(
    ["postgres:", "postgresql:"].includes(parsed.protocol),
    "DB_URL must use the PostgreSQL protocol",
  );
  return parsed;
}

const sourceUrl = requireLocalDatabaseUrl(
  process.env.DB_URL ?? process.env.SUPABASE_DB_URL,
);
const runId = randomUUID().replaceAll("-", "").slice(0, 12);
const rehearsalDatabaseName = `bk_rehearsal_${runId}`;
const rehearsalUrl = new URL(sourceUrl);
rehearsalUrl.pathname = `/${rehearsalDatabaseName}`;

const ids = {
  buyerOwner: `5555${runId}000041aaaaaaa1aaa`.slice(0, 32),
  supplierOwner: `5555${runId}000042aaaaaaa2aaa`.slice(0, 32),
  buyerOrg: `6666${runId}000043aaaaaaa3aaa`.slice(0, 32),
  supplierOrg: `6666${runId}000044aaaaaaa4aaa`.slice(0, 32),
  buyerLocation: `7777${runId}000045aaaaaaa5aaa`.slice(0, 32),
  offerA: `8888${runId}000046aaaaaaa6aaa`.slice(0, 32),
  offerB: `8888${runId}000047aaaaaaa7aaa`.slice(0, 32),
};
for (const [key, value] of Object.entries(ids)) {
  assert.match(
    value,
    /^[0-9a-f]{32}$/,
    `fixture id ${key} must be a valid uuid body: ${value}`,
  );
}

// Connection settings travel through the environment, never through argv, so
// a failed command cannot echo a password-bearing URL into logs.
function connectionEnvironment(dbUrl) {
  return {
    PGHOST: dbUrl.hostname.replace(/^\[|\]$/g, ""),
    PGPORT: dbUrl.port || "5432",
    PGUSER: decodeURIComponent(dbUrl.username) || "postgres",
    PGPASSWORD: decodeURIComponent(dbUrl.password),
    PGDATABASE: decodeURIComponent(dbUrl.pathname.replace(/^\//, "")) || "postgres",
  };
}

function redactConnectionSecrets(text) {
  return String(text ?? "").replace(/(\b[a-z][a-z0-9+.-]*:\/\/)[^\s/@]+@/gi, "$1***@");
}

function runCommand(command, args, options = {}) {
  try {
    return execFileSync(command, args, options);
  } catch (error) {
    const details = redactConnectionSecrets(
      [error.stderr, error.stdout].filter(Boolean).join("\n"),
    );
    const exit = typeof error.status === "number" ? ` (exit ${error.status})` : "";
    throw new Error(`${command} failed${exit}${details ? `:\n${details}` : ""}`);
  }
}

function psql(dbUrl, args, options = {}) {
  return runCommand("psql", ["-X", "--no-psqlrc", "--set=ON_ERROR_STOP=1", ...args], {
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
    env: { ...process.env, ...connectionEnvironment(dbUrl) },
    ...options,
  });
}

function query(dbUrl, sql) {
  return psql(dbUrl, ["--tuples-only", "--no-align", "--command", sql]);
}

function queryLines(dbUrl, sql) {
  return query(dbUrl, sql)
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

const uuid = (value) => `'${value}'::uuid`;
// Postgres prints uuid values in canonical dashed form; fixture ids are stored
// dashless, so normalise before comparing against database output.
const dashedUuid = (hex) =>
  hex.length === 32
    ? `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
    : hex;
const quoted = (identifier) => `"${identifier.replaceAll('"', '""')}"`;

// --- Snapshot queries -------------------------------------------------------

function applicationTables(dbUrl) {
  return queryLines(
    dbUrl,
    `select n.nspname, c.relname
       from pg_catalog.pg_class c
       join pg_catalog.pg_namespace n on n.oid = c.relnamespace
      where c.relkind in ('r', 'p') and n.nspname in ('public', 'private')
      order by 1, 2`,
  ).map((line) => {
    const [schema, table] = line.split("|");
    return { schema, table };
  });
}

function tableCounts(dbUrl) {
  const tables = applicationTables(dbUrl);
  assert.ok(tables.length > 0, "no application tables found in the database");
  const unionSql = tables
    .map(
      ({ schema, table }) =>
        `select '${schema}.${table}' as label, count(*)::text as rows from ${quoted(schema)}.${quoted(table)}`,
    )
    .join(" union all ");
  return queryLines(dbUrl, `${unionSql} order by 1`);
}

function rlsMatrix(dbUrl) {
  return queryLines(
    dbUrl,
    `select n.nspname || '.' || c.relname || ':rls=' || c.relrowsecurity::text
            || ':force=' || c.relforcerowsecurity::text
       from pg_catalog.pg_class c
       join pg_catalog.pg_namespace n on n.oid = c.relnamespace
      where c.relkind in ('r', 'p') and n.nspname in ('public', 'private')
      order by 1`,
  );
}

function policyMatrix(dbUrl) {
  return queryLines(
    dbUrl,
    `select schemaname || '.' || tablename || ':' || policyname
            || ':cmd=' || cmd
            || ':roles=' || array_to_string(roles, ',')
            || ':using=' || coalesce(qual, '')
            || ':check=' || coalesce(with_check, '')
       from pg_catalog.pg_policies
      where schemaname in ('public', 'private')
      order by 1`,
  );
}

// Canonical privilege snapshot across relations (tables, sequences), column
// ACLs, functions and schemas. aclexplode(coalesce(acl, acldefault(...)))
// normalises a NULL acl to the owner default so a restored object with default
// privileges compares equal to the source object with default privileges.
// Column ACLs (pg_attribute.attacl) have no owner default worth expanding:
// they exist only as explicit per-column grants, so both sides list exactly
// the explicit ones (e.g. the workspace column grants used for organization
// creation and catalog writes).
function grantMatrix(dbUrl) {
  return queryLines(
    dbUrl,
    `select * from (
        select n.nspname || '.' || c.relname || ':' || c.relkind::text
                || ':' || case when g.grantee = 0 then 'public' else g.grantee::regrole::text end
                || ':' || g.privilege_type || ':' || g.is_grantable::text as entry
          from pg_catalog.pg_class c
          join pg_catalog.pg_namespace n on n.oid = c.relnamespace
          cross join lateral aclexplode(coalesce(
            c.relacl,
            acldefault((case c.relkind when 'S' then 's' else 'r' end)::"char", c.relowner)
          )) g
         where n.nspname in ('public', 'private') and c.relkind in ('r', 'S', 'p', 'v', 'm', 'f')
        union all
        select n.nspname || '.' || c.relname || '.' || a.attname || ':c'
                || ':' || case when g.grantee = 0 then 'public' else g.grantee::regrole::text end
                || ':' || g.privilege_type || ':' || g.is_grantable::text
          from pg_catalog.pg_attribute a
          join pg_catalog.pg_class c on c.oid = a.attrelid
          join pg_catalog.pg_namespace n on n.oid = c.relnamespace
          cross join lateral aclexplode(a.attacl) g
         where n.nspname in ('public', 'private') and a.attacl is not null and not a.attisdropped
        union all
        select n.nspname || '.' || p.proname || ':f'
                || ':' || case when g.grantee = 0 then 'public' else g.grantee::regrole::text end
                || ':' || g.privilege_type || ':' || g.is_grantable::text
          from pg_catalog.pg_proc p
          join pg_catalog.pg_namespace n on n.oid = p.pronamespace
          cross join lateral aclexplode(coalesce(p.proacl, acldefault('f'::"char", p.proowner))) g
         where n.nspname in ('public', 'private')
        union all
        select n.nspname || ':n'
                || ':' || case when g.grantee = 0 then 'public' else g.grantee::regrole::text end
                || ':' || g.privilege_type || ':' || g.is_grantable::text
          from pg_catalog.pg_namespace n
          cross join lateral aclexplode(coalesce(n.nspacl, acldefault('n'::"char", n.nspowner))) g
         where n.nspname in ('public', 'private')
      ) privileges
      order by 1`,
  );
}

// --- Synthetic control snapshot ---------------------------------------------

// Interrupted runs are reclaimed through a persisted manifest of the exact
// fixture ids and the isolated database name of that run — never by scanning
// user-editable names, SKUs or emails, because a local workspace could
// legitimately contain rows whose names happen to share the marker prefix.
// The manifest is not trusted blindly: a local user can plant it in the shared
// temporary directory, so every reclaim delete also requires the exact
// synthetic marker value (name/SKU/email) recorded for that run. A forged
// manifest can therefore only remove rows that are byte-identical to a
// rehearsal fixture, and the manifest is scoped to the source stack that
// produced it (host/port/database).
const manifestPath = join(tmpdir(), "horeca-backup-restore-rehearsal-manifest.json");
const lockPath = join(tmpdir(), "horeca-backup-restore-rehearsal.lock");

const sourceIdentity = (() => {
  const connection = connectionEnvironment(sourceUrl);
  return {
    host: connection.PGHOST,
    port: connection.PGPORT,
    database: connection.PGDATABASE,
  };
})();

const manifestData = {
  source: sourceIdentity,
  runId,
  rehearsalDatabaseName,
  fixtureIds: ids,
};

const MESSAGE_PREFIX = "backup/restore rehearsal";

// A run drops and restores databases in this cluster, so concurrent runs must
// not reclaim each other. The lock file excludes a second run for the whole
// run (reclaim, fixture creation, restore, cleanup); a live holder aborts the
// newcomer instead of silently destroying an active restore.
function acquireRunLock() {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const descriptor = openSync(lockPath, "wx");
      writeFileSync(descriptor, `${process.pid} ${new Date().toISOString()}\n`);
      closeSync(descriptor);
      return;
    } catch (error) {
      if (error.code !== "EEXIST") throw error;
      let holderPid = 0;
      try {
        holderPid = Number(readFileSync(lockPath, "utf8").split(/\s+/)[0]);
      } catch {
        holderPid = 0;
      }
      let holderAlive = Number.isInteger(holderPid) && holderPid > 0;
      if (holderAlive) {
        try {
          process.kill(holderPid, 0);
        } catch (probeError) {
          // ESRCH means the holder is gone; EPERM means it exists but is not ours.
          if (probeError.code === "ESRCH") holderAlive = false;
        }
      }
      if (!holderAlive) {
        rmSync(lockPath, { force: true });
        continue;
      }
      throw new Error(
        `${MESSAGE_PREFIX} is already running (pid ${holderPid}); refusing to run concurrently ` +
          `because both runs drop and restore databases in this cluster. ` +
          `If that process is gone, remove ${lockPath}.`,
      );
    }
  }
  throw new Error(
    `${MESSAGE_PREFIX} could not acquire ${lockPath} after retrying; refusing to run concurrently.`,
  );
}

function releaseRunLock() {
  try {
    rmSync(lockPath, { force: true });
  } catch (error) {
    console.error(`cleanup warning: failed to release the rehearsal lock: ${error}`);
  }
}

async function reclaimInterruptedRun() {
  let previous;
  try {
    previous = JSON.parse(await readFile(manifestPath, "utf8"));
  } catch {
    return; // no manifest: nothing recorded to reclaim
  }
  if (
    previous.source !== undefined &&
    JSON.stringify(previous.source) !== JSON.stringify(sourceIdentity)
  ) {
    console.warn(
      "rehearsal manifest belongs to a different local stack; skipping its reclaim " +
        "(it is replaced by this run's manifest)",
    );
    await rm(manifestPath, { force: true });
    return;
  }
  if (
    typeof previous.rehearsalDatabaseName === "string" &&
    /^bk_rehearsal_[0-9a-f]{12}$/.test(previous.rehearsalDatabaseName)
  ) {
    psql(
      sourceUrl,
      [
        "--command",
        `drop database if exists ${quoted(previous.rehearsalDatabaseName)} with (force)`,
      ],
      { stdio: ["ignore", "ignore", "ignore"] },
    );
  }
  const previousIds = previous.fixtureIds;
  const isUuidBody = (value) => typeof value === "string" && /^[0-9a-f]{32}$/.test(value);
  const requiredFixtureKeys = [
    "buyerOwner",
    "supplierOwner",
    "buyerOrg",
    "supplierOrg",
    "buyerLocation",
    "offerA",
    "offerB",
  ];
  const previousRunId =
    typeof previous.runId === "string" && /^[0-9a-f]{12}$/.test(previous.runId)
      ? previous.runId
      : null;
  if (
    !previousRunId ||
    !previousIds ||
    !requiredFixtureKeys.every((key) => isUuidBody(previousIds[key])) ||
    !Object.keys(previousIds).every((key) => requiredFixtureKeys.includes(key))
  ) {
    throw new Error(
      `rehearsal manifest contains unexpected fixture ids; refusing to continue so the ` +
        `record is preserved. Inspect or remove ${manifestPath} manually.`,
    );
  }
  const p = previousIds;
  const marker = (suffix) => `${REHEARSAL_MARKER}-${previousRunId}-${suffix}`;
  psql(sourceUrl, [
    "--command",
    `BEGIN;
DELETE FROM public.catalog_offers
 WHERE (id = ${uuid(p.offerA)} AND supplier_sku = '${marker("A")}')
    OR (id = ${uuid(p.offerB)} AND supplier_sku = '${marker("B")}');
DELETE FROM public.buyer_locations
 WHERE id = ${uuid(p.buyerLocation)} AND name = '${marker("kitchen")}';
DELETE FROM public.supplier_profiles
 WHERE organization_id = ${uuid(p.supplierOrg)}
   AND display_name = '${marker("supplier-profile")}';
DELETE FROM public.organizations
 WHERE (id = ${uuid(p.buyerOrg)} AND name = '${marker("buyer-org")}')
    OR (id = ${uuid(p.supplierOrg)} AND name = '${marker("supplier-org")}');
DELETE FROM auth.users
 WHERE (id = ${uuid(p.buyerOwner)} AND email = '${marker("buyer")}@example.test')
    OR (id = ${uuid(p.supplierOwner)} AND email = '${marker("supplier")}@example.test');
COMMIT;`,
  ]);
  // Only forget the record once both the database and the rows are gone.
  await rm(manifestPath, { force: true });
}

function insertFixture(dbUrl) {
  const fixtureSql = `
BEGIN;
INSERT INTO auth.users(id,instance_id,aud,role,email,encrypted_password,email_confirmed_at) VALUES
  (${uuid(ids.buyerOwner)},'00000000-0000-0000-0000-000000000000','authenticated','authenticated','${REHEARSAL_MARKER}-${runId}-buyer@example.test','',now()),
  (${uuid(ids.supplierOwner)},'00000000-0000-0000-0000-000000000000','authenticated','authenticated','${REHEARSAL_MARKER}-${runId}-supplier@example.test','',now());

SELECT set_config('request.jwt.claim.sub', '${ids.buyerOwner}', true);
INSERT INTO public.organizations(id,name,organization_type,created_by)
VALUES (${uuid(ids.buyerOrg)}, '${REHEARSAL_MARKER}-${runId}-buyer-org', 'buyer', ${uuid(ids.buyerOwner)});
SELECT set_config('request.jwt.claim.sub', '${ids.supplierOwner}', true);
INSERT INTO public.organizations(id,name,organization_type,created_by)
VALUES (${uuid(ids.supplierOrg)}, '${REHEARSAL_MARKER}-${runId}-supplier-org', 'supplier', ${uuid(ids.supplierOwner)});

INSERT INTO public.supplier_profiles(organization_id,display_name,verification_status) VALUES
  (${uuid(ids.supplierOrg)}, '${REHEARSAL_MARKER}-${runId}-supplier-profile', 'approved');
INSERT INTO public.buyer_locations(id,organization_id,name,address) VALUES
  (${uuid(ids.buyerLocation)}, ${uuid(ids.buyerOrg)}, '${REHEARSAL_MARKER}-${runId}-kitchen', 'Synthetic rehearsal address');
INSERT INTO public.catalog_offers(
  id,supplier_organization_id,supplier_sku,title,category,sell_unit_label,
  units_per_sell_unit,pack_amount,pack_base_unit,price_amount,currency,moq,
  order_step,availability,price_valid_until,is_published
) VALUES
  (${uuid(ids.offerA)},${uuid(ids.supplierOrg)},'${REHEARSAL_MARKER}-${runId}-A','Synthetic rehearsal flour','CI test','sack',1,5,'kg',12.50,'KZT',1,1,'in_stock',now()+interval '1 day',true),
  (${uuid(ids.offerB)},${uuid(ids.supplierOrg)},'${REHEARSAL_MARKER}-${runId}-B','Synthetic rehearsal oil','CI test','bottle',1,1,'l',20.00,'KZT',1,1,'in_stock',now()+interval '1 day',true);
COMMIT;
`;
  psql(dbUrl, ["--command", fixtureSql]);
}

function removeFixture(dbUrl) {
  psql(dbUrl, [
    "--command",
    `BEGIN;
DELETE FROM public.catalog_offers
 WHERE id IN (${uuid(ids.offerA)}, ${uuid(ids.offerB)});
DELETE FROM public.buyer_locations
 WHERE id = ${uuid(ids.buyerLocation)};
DELETE FROM public.supplier_profiles
 WHERE organization_id = ${uuid(ids.supplierOrg)};
DELETE FROM public.organizations
 WHERE id IN (${uuid(ids.buyerOrg)}, ${uuid(ids.supplierOrg)});
DELETE FROM auth.users
 WHERE id IN (${uuid(ids.buyerOwner)}, ${uuid(ids.supplierOwner)});
COMMIT;`,
  ]);
}

// Full rows of every fixture object, including the owner memberships the
// insert trigger creates: prices, packaging, verification status, address and
// timestamps are all compared, not just names and counts.
function controlRows(dbUrl) {
  const rows = (sql) => queryLines(dbUrl, sql);
  return {
    organizations: rows(
      `select to_jsonb(t)::text from public.organizations t
        where t.id in (${uuid(ids.buyerOrg)}, ${uuid(ids.supplierOrg)})
        order by t.id`,
    ),
    memberships: rows(
      `select to_jsonb(t)::text from public.organization_memberships t
        where t.organization_id in (${uuid(ids.buyerOrg)}, ${uuid(ids.supplierOrg)})
        order by t.id`,
    ),
    locations: rows(
      `select to_jsonb(t)::text from public.buyer_locations t
        where t.id = ${uuid(ids.buyerLocation)}`,
    ),
    supplierProfiles: rows(
      `select to_jsonb(t)::text from public.supplier_profiles t
        where t.organization_id = ${uuid(ids.supplierOrg)}`,
    ),
    offers: rows(
      `select to_jsonb(t)::text from public.catalog_offers t
        where t.id in (${uuid(ids.offerA)}, ${uuid(ids.offerB)})
        order by t.id`,
    ),
  };
}

// Rows in the application schemas reference auth.users through foreign keys.
// The dump of public/private does not carry auth.users, so the rehearsal target
// gets a stub auth.users table populated with exactly the referenced ids; this
// keeps COPY-time foreign key checks honest without dragging the whole Supabase
// auth schema into the rehearsal.
function referencedUserIds(dbUrl) {
  const references = queryLines(
    dbUrl,
    `select ns.nspname, cl.relname, a.attname
       from pg_catalog.pg_constraint c
       join pg_catalog.pg_class cl on cl.oid = c.conrelid
       join pg_catalog.pg_namespace ns on ns.oid = cl.relnamespace
       join pg_catalog.pg_class rf on rf.oid = c.confrelid
       join pg_catalog.pg_namespace rn on rn.oid = rf.relnamespace
       join pg_catalog.pg_attribute a on a.attrelid = c.conrelid and a.attnum = any (c.conkey)
      where c.contype = 'f'
        and rn.nspname = 'auth' and rf.relname = 'users'
        and ns.nspname in ('public', 'private')
      order by 1, 2, 3`,
  ).map((line) => {
    const [schema, table, column] = line.split("|");
    return { schema, table, column };
  });
  assert.ok(
    references.length > 0,
    "no foreign keys to auth.users found in application schemas",
  );
  const unionSql = references
    .map(
      ({ schema, table, column }) =>
        `select ${quoted(column)} as user_id from ${quoted(schema)}.${quoted(table)}`,
    )
    .join(" union all ");
  return queryLines(
    dbUrl,
    `select distinct user_id::text from (${unionSql}) refs
      where user_id is not null
      order by 1`,
  );
}

// --- pg_dump resolution -----------------------------------------------------

function serverMajorVersion(dbUrl) {
  const versionNum = query(dbUrl, "show server_version_num").trim();
  assert.match(versionNum, /^\d{6,}$/, "unexpected server_version_num output");
  return Number(versionNum.slice(0, -4));
}

function hostCommandVersion(command) {
  try {
    const output = execFileSync(command, ["--version"], { encoding: "utf8" });
    const match = output.match(/\d+(?:\.\d+)*/);
    return match ? Number(match[0].split(".")[0]) : null;
  } catch {
    return null;
  }
}

function findSupabaseDbContainer() {
  const names = execFileSync("docker", ["ps", "--format", "{{.Names}}"], {
    encoding: "utf8",
  })
    .split("\n")
    .map((name) => name.trim())
    .filter((name) => name.startsWith("supabase_db_"));
  assert.equal(
    names.length,
    1,
    "expected exactly one running local supabase_db_* container for the docker pg_dump fallback; " +
      `found: ${names.join(", ") || "none"}`,
  );
  return names[0];
}

// pg_dump refuses to dump from a server newer than its client. On CI runners
// the host client can be older than the Supabase stack, so fall back to the
// version-matched pg_dump inside the stack's database container.
function dumpApplicationSchemas(dbUrl, serverMajor) {
  const dumpArgs = ["--format=plain", "--schema=public", "--schema=private"];
  const hostMajor = hostCommandVersion("pg_dump");
  if (hostMajor !== null && hostMajor >= serverMajor) {
    return {
      via: `host pg_dump ${hostMajor}`,
      sql: runCommand("pg_dump", dumpArgs, {
        encoding: "utf8",
        maxBuffer: 128 * 1024 * 1024,
        env: { ...process.env, ...connectionEnvironment(dbUrl) },
      }),
    };
  }
  const container = findSupabaseDbContainer();
  const connection = connectionEnvironment(dbUrl);
  // Inside the container Postgres always listens on 127.0.0.1:5432; the
  // published host port (custom or default 54322) does not apply there.
  return {
    via: `docker exec ${container} pg_dump (host pg_dump ${hostMajor ?? "missing"} < server ${serverMajor})`,
    sql: runCommand(
      "docker",
      [
        "exec",
        "-e",
        "PGHOST=127.0.0.1",
        "-e",
        "PGPORT=5432",
        "-e",
        `PGUSER=${connection.PGUSER}`,
        "-e",
        `PGPASSWORD=${connection.PGPASSWORD}`,
        "-e",
        `PGDATABASE=${connection.PGDATABASE}`,
        container,
        "pg_dump",
        ...dumpArgs,
      ],
      { encoding: "utf8", maxBuffer: 128 * 1024 * 1024 },
    ),
  };
}

// --- Main rehearsal ---------------------------------------------------------

let manifestPublished = false;
let rehearsalDatabaseDropped = false;
let fixturesRemoved = false;
let lockAcquired = false;

function dropRehearsalDatabase() {
  if (rehearsalDatabaseDropped) return;
  psql(
    sourceUrl,
    [
      "--command",
      `drop database if exists ${quoted(rehearsalDatabaseName)} with (force)`,
    ],
    { stdio: ["ignore", "ignore", "ignore"] },
  );
  rehearsalDatabaseDropped = true;
}

try {
  acquireRunLock();
  lockAcquired = true;
  try {
    await reclaimInterruptedRun();
    await writeFile(manifestPath, JSON.stringify(manifestData), { encoding: "utf8" });
    manifestPublished = true;
  } catch (error) {
    // A failed reclaim must not discard the previous run's record.
    throw new Error(`rehearsal reclaim failed; the manifest is preserved: ${error}`);
  }
  insertFixture(sourceUrl);

  const expected = {
    tables: applicationTables(sourceUrl),
    counts: tableCounts(sourceUrl),
    rls: rlsMatrix(sourceUrl),
    policies: policyMatrix(sourceUrl),
    grants: grantMatrix(sourceUrl),
    control: controlRows(sourceUrl),
  };
  assert.ok(
    expected.control.organizations.length === 2,
    "expected 2 synthetic organizations in the control snapshot",
  );
  assert.ok(
    expected.control.memberships.length === 2,
    "expected the owner-membership trigger rows in the control snapshot",
  );
  assert.ok(
    expected.control.locations.length === 1 &&
      expected.control.supplierProfiles.length === 1,
    "expected the synthetic buyer location and supplier profile in the control snapshot",
  );
  assert.ok(
    expected.control.offers.length === 2,
    "expected 2 synthetic catalog offers in the control snapshot",
  );
  const expectedUserIds = referencedUserIds(sourceUrl);
  assert.ok(
    expectedUserIds.includes(dashedUuid(ids.buyerOwner)) &&
      expectedUserIds.includes(dashedUuid(ids.supplierOwner)),
    "fixture users must appear in the referenced auth.users id set",
  );

  const rtoStartedAt = Date.now();

  const dump = dumpApplicationSchemas(sourceUrl, serverMajorVersion(sourceUrl));
  const dumpSql = dump.sql;
  assert.ok(
    dumpSql.length > 100_000,
    `pg_dump output suspiciously small: ${dumpSql.length} bytes`,
  );
  assert.ok(
    dumpSql.includes("CREATE SCHEMA public;"),
    "dump must recreate the public schema",
  );
  assert.ok(
    dumpSql.includes(`${REHEARSAL_MARKER}-${runId}-buyer-org`),
    "dump must contain the synthetic control row marker (backup captured the snapshot)",
  );
  assert.ok(
    !dumpSql.includes("sb_secret_"),
    "dump must not contain Supabase secret material",
  );
  assert.ok(!dumpSql.includes("-----BEGIN"), "dump must not contain private key blocks");
  const dumpEmails =
    dumpSql.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g) ?? [];
  for (const email of dumpEmails) {
    assert.ok(
      email.endsWith("@example.test"),
      `dump contains a non-synthetic email domain: ${email}`,
    );
  }

  psql(
    sourceUrl,
    [
      "--command",
      `drop database if exists ${quoted(rehearsalDatabaseName)} with (force);`,
    ],
    { stdio: ["ignore", "pipe", "ignore"] },
  );
  psql(sourceUrl, ["--command", `create database ${quoted(rehearsalDatabaseName)};`]);

  psql(rehearsalUrl, [
    "--command",
    `drop schema public cascade;
create schema auth;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as 'select null::uuid';`,
  ]);
  const stubUsers = expectedUserIds.map((id) => `('${id}'::uuid)`).join(", ");
  psql(rehearsalUrl, ["--command", `insert into auth.users(id) values ${stubUsers}`]);

  // pg_dump replays ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin for
  // cluster-level defaults owned by the Supabase bootstrap role. The rehearsal
  // connects as the local stack's postgres role, which is not a member of
  // supabase_admin, so those lines are filtered out: default ACLs only govern
  // objects created in the future, while the privileges of the restored
  // objects themselves are verified line by line below. The production runbook
  // restores as the bootstrap superuser and does not need this filter.
  const foreignDefaultAclPattern =
    /^ALTER DEFAULT PRIVILEGES FOR ROLE (?!postgres\b)[a-z_]+.*$/;
  const filteredDumpSql = dumpSql
    .split("\n")
    .filter((line) => !foreignDefaultAclPattern.test(line))
    .join("\n");
  const filteredDefaultAcls = dumpSql.match(
    /^ALTER DEFAULT PRIVILEGES FOR ROLE (?!postgres\b)[a-z_]+.*$/gm,
  );

  psql(rehearsalUrl, ["--single-transaction", "--file", "-"], {
    input: filteredDumpSql,
    timeout: 240_000,
  });

  // Recreating the public schema from the dump drops the initdb default that
  // grants schema USAGE to the PUBLIC role; a database created from the
  // cluster template has it. Re-apply it so the restored database matches the
  // source cluster default, and record this step in the production runbook.
  psql(rehearsalUrl, ["--command", "grant usage on schema public to public"]);

  const restored = {
    tables: applicationTables(rehearsalUrl),
    counts: tableCounts(rehearsalUrl),
    rls: rlsMatrix(rehearsalUrl),
    policies: policyMatrix(rehearsalUrl),
    grants: grantMatrix(rehearsalUrl),
    control: controlRows(rehearsalUrl),
  };

  assert.deepEqual(
    restored.tables,
    expected.tables,
    "restored table set differs from source",
  );
  assert.deepEqual(
    restored.counts,
    expected.counts,
    "restored row counts differ from source",
  );
  assert.deepEqual(restored.rls, expected.rls, "restored RLS flags differ from source");
  assert.deepEqual(
    restored.policies,
    expected.policies,
    "restored policies differ from source",
  );
  assert.deepEqual(
    restored.grants,
    expected.grants,
    "restored grants differ from source",
  );
  assert.deepEqual(
    restored.control,
    expected.control,
    "restored control rows (synthetic snapshot) differ from source",
  );

  const rtoMs = Date.now() - rtoStartedAt;
  assert.ok(
    rtoMs <= RTO_BUDGET_MS,
    `rehearsal RTO ${Math.round(rtoMs / 1000)}s exceeded the ${RTO_BUDGET_MS / 60000} minute budget`,
  );

  console.log(
    `Local backup/restore rehearsal passed: dump via ${dump.via} ` +
      `(${dumpSql.length} bytes, ${filteredDefaultAcls?.length ?? 0} foreign-role default ACL lines filtered), ` +
      `restored into isolated database ${rehearsalDatabaseName}, ` +
      `${expected.tables.length} tables, ${expected.policies.length} policies, ` +
      `${expected.grants.length} grant entries, ${expectedUserIds.length} referenced auth users, ` +
      `control rows intact, rehearsal RTO ${Math.round(rtoMs / 1000)}s of a ${RTO_BUDGET_MS / 60000} minute budget.`,
  );
} finally {
  try {
    dropRehearsalDatabase();
  } catch (error) {
    console.error(`cleanup warning: failed to drop ${rehearsalDatabaseName}: ${error}`);
  }
  try {
    removeFixture(sourceUrl);
    fixturesRemoved = true;
  } catch (error) {
    console.error(`cleanup warning: failed to remove rehearsal fixtures: ${error}`);
  }
  // The manifest is the only record for a later reclaim: keep it unless this
  // run published it AND both the isolated database and the fixture rows were
  // removed. If any cleanup failed, the next run reclaims exactly what is left.
  if (manifestPublished) {
    if (rehearsalDatabaseDropped && fixturesRemoved) {
      try {
        await rm(manifestPath, { force: true });
      } catch (error) {
        console.error(
          `cleanup warning: failed to remove the rehearsal manifest: ${error}`,
        );
      }
    } else {
      console.error(
        `cleanup incomplete: keeping the rehearsal manifest for a later reclaim: ${manifestPath}`,
      );
    }
  }
  if (lockAcquired) {
    releaseRunLock();
  }
}
