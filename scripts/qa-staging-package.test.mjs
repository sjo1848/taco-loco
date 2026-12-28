import { test } from "node:test";
import assert from "node:assert/strict";
import { stagingConfig } from "./qa-staging-package.mjs";

const runtime = { compatibility_date: "2026-09-05", compatibility_flags: ["nodejs_compat"] };
const local = { ...runtime, main: "index.js", no_bundle: true,
  name: "taco-loco", configPath: "local", userConfigPath: "local",
  assets: { binding: "ASSETS", directory: "../client" },
  version_metadata: { binding: "CF_VERSION_METADATA" },
  d1_databases: [{ binding: "DB", database_id: "local" }] };
const resources = { script_runtime: runtime, bindings: [
  { name: "DB", type: "d1", id: "266d23b2-4056-41c0-82d9-4f063ba48d78" },
  { name: "ASSETS", type: "assets" },
  { name: "CF_VERSION_METADATA", type: "version_metadata" },
  { name: "GOOGLE_CLIENT_ID", type: "plain_text", text: "test.apps.googleusercontent.com" },
  { name: "GOOGLE_SIGN_IN_ENABLED", type: "plain_text", text: "true" },
] };

test("preserve the built Worker and map only the staging bindings", () => {
  const config = stagingConfig(local, resources);
  assert.equal(config.name, "taco-loco-staging-20260913");
  assert.equal(config.d1_databases[0].database_name, config.name);
  assert.equal(config.d1_databases[0].database_id, resources.bindings[0].id);
  assert.equal(config.vars.GOOGLE_CLIENT_ID, "test.apps.googleusercontent.com");
  assert.equal(config.vars.GOOGLE_SIGN_IN_ENABLED, "true");
  assert.equal(local.d1_databases[0].database_id, "local");
  assert(!("configPath" in config || "userConfigPath" in config));
});

for (const [name, change] of [
  ["different D1", (c, r) => { r.bindings[0].id = "other"; }],
  ["unexpected binding", (c, r) => r.bindings.push({ name: "EXTRA", type: "secret_text" })],
  ["missing public setting", (c, r) => { delete r.bindings[3].text; }],
  ["wrong binding type", (c, r) => { r.bindings[3].type = "secret_text"; }],
  ["runtime drift", c => { c.compatibility_flags = []; }],
  ["extra database", c => c.d1_databases.push({ binding: "OTHER" })],
  ["unexpected local vars", c => { c.vars = { EXTRA: "value" }; }],
  ["unexpected assets directory", c => { c.assets.directory = "../../public"; }],
]) {
  test("reject " + name, () => {
    const c = structuredClone(local), r = structuredClone(resources);
    change(c, r);
    assert.throws(() => stagingConfig(c, r));
  });
}
