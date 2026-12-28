// Inspect the active staging version. Never upload or route traffic.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const target = "taco-loco-staging-20260913";
const database = "266d23b2-4056-41c0-82d9-4f063ba48d78";
const server = "dist/server";

export function stagingConfig(local, resources) {
  const { bindings, script_runtime: runtime } = resources;
  const expected = { ASSETS: "assets", DB: "d1", CF_VERSION_METADATA: "version_metadata",
    GOOGLE_CLIENT_ID: "plain_text", GOOGLE_SIGN_IN_ENABLED: "plain_text" };
  assert.equal(bindings.length, Object.keys(expected).length);
  assert.deepEqual(Object.fromEntries(bindings.map(b => [b.name, b.type])), expected);
  const byName = Object.fromEntries(bindings.map(b => [b.name, b]));
  assert.equal(byName.DB.id, database);
  assert.equal(local.compatibility_date, runtime.compatibility_date);
  assert.deepEqual(local.compatibility_flags, runtime.compatibility_flags);
  assert.equal(local.main, "index.js");
  assert.equal(local.no_bundle, true);
  assert.equal(local.assets.binding, "ASSETS");
  assert.equal(local.assets.directory, "../client");
  assert.equal(local.version_metadata.binding, "CF_VERSION_METADATA");
  assert.equal(local.d1_databases.length, 1);
  assert.equal(local.d1_databases[0].binding, "DB");
  assert.equal(Object.keys(local.vars ?? {}).length, 0);
  const config = structuredClone(local);
  delete config.configPath;
  delete config.userConfigPath;
  config.name = config.topLevelName = target;
  Object.assign(config.d1_databases[0], { database_id: database, database_name: target });
  config.vars = {};
  for (const key of ["GOOGLE_CLIENT_ID", "GOOGLE_SIGN_IN_ENABLED"]) {
    const value = byName[key].text;
    assert(typeof value === "string" && value.length > 0, "Missing staging public setting");
    config.vars[key] = value;
  }
  return config;
}

function wrangler(...args) {
  try {
    return execFileSync("wrangler", args, { encoding: "utf8", timeout: 120_000,
      stdio: ["ignore", "pipe", "pipe"], maxBuffer: 8_000_000 });
  } catch (err) {
    // CLI errors may contain deployment settings. Keep provider output out of reports.
    throw new Error("Wrangler " + args[0] + " failed (exit " + err.status + ")");
  }
}

function activeVersion() {
  const deployments = JSON.parse(wrangler("deployments", "list", "--name", target, "--json"));
  const latest = deployments.sort((a, b) => Date.parse(b.created_on) - Date.parse(a.created_on))[0];
  assert(latest?.versions.length === 1 && latest.versions[0].percentage === 100,
    "Staging is not on a single version. Review the existing rollout first.");
  return latest.versions[0].version_id;
}

function main() {
  const local = JSON.parse(readFileSync(server + "/wrangler.json", "utf8"));
  const version = activeVersion();
  const deployed = JSON.parse(wrangler("versions", "view", version, "--name", target, "--json"));
  assert.equal(deployed.id, version);
  const cfg = stagingConfig(local, deployed.resources);
  const file = server + "/.staging-" + randomUUID() + ".json";
  writeFileSync(file, JSON.stringify(cfg), { mode: 0o600, flag: "wx" });
  try {
    const output = wrangler("deploy", "--dry-run", "--config", file);
    assert.equal(activeVersion(), version, "Staging changed while packaging");
    console.log(JSON.stringify({ target, version, bindings: deployed.resources.bindings.map(b => b.name),
      dryRun: true, size: output.match(/Total Upload: [^\n]+/)?.[0] }));
  } finally {
    unlinkSync(file);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
