import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";

test("refuses real synchronization without explicit approval or with a configuration in the repository", () => {
  const command = resolve("scripts", "sync-products.mjs");
  const env = { ...process.env };
  delete env.PRODUCT_FEEDS_APPROVED;
  delete env.PRODUCT_FEED_CONFIG;
  const missing = spawnSync(process.execPath, [command], { env, encoding: "utf8" });
  assert.notEqual(missing.status, 0);
  assert.match(missing.stderr, /kein Feed wurde abgerufen/);

  const unsafe = spawnSync(process.execPath, [command], {
    env: { ...env, PRODUCT_FEEDS_APPROVED: "1", PRODUCT_FEED_CONFIG: resolve("package.json") },
    encoding: "utf8",
  });
  assert.notEqual(unsafe.status, 0);
  assert.match(unsafe.stderr, /außerhalb des Projektverzeichnisses/);
});
