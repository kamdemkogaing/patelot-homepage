import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { demoFeeds } from "../scripts/demo-products.mjs";
import { parseFeed } from "../scripts/marketplace.mjs";
import { publish } from "../scripts/sync-products.mjs";

function csvRow(row, delimiter = ";") {
  const fields = ["sku", "name", "manufacturer", "category", "subcategory", "description", "image", "availability", "models", "specs", "purchaseNet", "url"];
  const escape = (value) => `"${String(value ?? "").replaceAll('"', '""')}"`;
  const values = fields.map((field) => {
    if (field === "specs") return JSON.stringify(row.specs);
    if (field === "models") return row.models.join("|");
    return row[field];
  });
  return `${fields.join(delimiter)}\r\n${values.map(escape).join(delimiter)}\r\n`;
}

test("publishes localized CSV products and preserves all snapshots after import errors", async () => {
  const output = await mkdtemp(join(tmpdir(), "marketplace-csv-test-"));
  try {
    const feeds = demoFeeds().map((feed) => {
      const row = { ...feed.rows[0], name: { de: "Größe Weiß", en: "Café Printer", fr: "Été français" }[feed.language] };
      return { ...feed, rows: parseFeed(csvRow(row, feed.language === "en" ? "," : ";"), "csv", feed.language === "en" ? "," : ";") };
    });
    const version = await publish(feeds, output);
    const manifest = await readFile(join(output, "manifest.json"), "utf8");
    const snapshots = {};
    for (const feed of feeds) {
      const path = join(output, "snapshots", version, `${feed.language}.json`);
      snapshots[feed.language] = await readFile(path, "utf8");
      const [product] = JSON.parse(snapshots[feed.language]);
      assert.equal(product.name, feed.rows[0].name);
      assert.equal(product.grossCents, 35557);
    }

    const invalidRows = [
      { ...demoFeeds()[0].rows[0], name: "" },
      { ...demoFeeds()[0].rows[0], url: "javascript:alert(1)" },
    ];
    for (const row of invalidRows) {
      const invalid = feeds.map((feed) => ({ ...feed, rows: [...feed.rows] }));
      invalid[0].rows = parseFeed(csvRow(row), "csv", ";");
      await assert.rejects(publish(invalid, output), /abgebrochen/);
    }
    const duplicate = feeds.map((feed) => ({ ...feed, rows: [...feed.rows] }));
    duplicate[0].rows.push(duplicate[0].rows[0]);
    await assert.rejects(publish(duplicate, output), /abgebrochen/);
    assert.throws(() => parseFeed('sku;name\nTEST-1;"broken', "csv", ";"), /Ungültiger CSV-Feed/);

    assert.equal(await readFile(join(output, "manifest.json"), "utf8"), manifest);
    for (const language of ["de", "en", "fr"]) {
      assert.equal(await readFile(join(output, "snapshots", version, `${language}.json`), "utf8"), snapshots[language]);
    }
  } finally {
    await rm(output, { recursive: true, force: true });
  }
});

test("publishes all languages and preserves the previous snapshot on invalid records", async () => {
  const output = await mkdtemp(join(tmpdir(), "marketplace-test-"));
  try {
    const feeds = demoFeeds();
    const version = await publish(feeds, output);
    assert.equal(await publish(feeds, output), version);
    const manifest = await readFile(join(output, "manifest.json"), "utf8");
    assert.equal(JSON.parse(manifest).version, version);
    for (const language of ["de", "en", "fr"]) {
      const contents = await readFile(join(output, "snapshots", version, `${language}.json`), "utf8");
      assert.equal(JSON.parse(contents).length, 9);
      assert.doesNotMatch(contents, /purchaseNet|purchaseCents|marginPercent/);
    }
    feeds[1].rows[0].sku = "../invalid";
    await assert.rejects(publish(feeds, output), /abgebrochen/);
    assert.equal(await readFile(join(output, "manifest.json"), "utf8"), manifest);
    assert.equal(JSON.parse(await readFile(join(output, "snapshots", version, "en.json"), "utf8")).length, 9);
  } finally {
    await rm(output, { recursive: true, force: true });
  }
});

test("supports multiple partners and rejects duplicate products or missing languages", async () => {
  const output = await mkdtemp(join(tmpdir(), "marketplace-test-"));
  try {
    const feeds = demoFeeds();
    const extra = feeds.map((feed) => ({ ...feed, partner: { ...feed.partner, id: "another-partner" }, rows: [feed.rows[0]] }));
    const version = await publish([...feeds, ...extra], output);
    const products = JSON.parse(await readFile(join(output, "snapshots", version, "de.json"), "utf8"));
    assert.equal(products.length, 10);
    assert.equal(new Set(products.map((product) => product.id)).size, 10);
    await assert.rejects(publish([...feeds, feeds[0]], output), /abgebrochen/);
    await assert.rejects(publish(feeds.slice(0, 2), output), /Sprache/);
  } finally {
    await rm(output, { recursive: true, force: true });
  }
});
