import test from "node:test";
import assert from "node:assert/strict";
import { calculatePrice, decimal, parseFeed, publicProduct } from "../scripts/marketplace.mjs";
import { demoFeeds } from "../scripts/demo-products.mjs";

test("CSV parses quoted separators, newlines and localized decimals", () => {
  const rows = parseFeed('\ufeffsku;name;purchaseNet\r\nABC-1;"Product; one\nsecond line";"1.234,56"\r\n', "csv", ";");
  assert.equal(rows[0].name, "Product; one\nsecond line");
  assert.equal(decimal(rows[0].purchaseNet, "de"), 1234.56);
  assert.equal(decimal("1,234.56", "en"), 1234.56);
  assert.equal(decimal(12.5, "fr"), 12.5);
  assert.throws(() => decimal("12,345", "de"));
  assert.throws(() => parseFeed('a,b\n"unfinished', "csv"));
  assert.deepEqual(parseFeed('[{"sku":"A-1"}]', "json"), [{ sku: "A-1" }]);
  assert.throws(() => parseFeed('{"sku":"A-1"}', "json"));
});

test("CSV imports UTF-8 product names and locale-specific prices", () => {
  const examples = [
    { language: "de", delimiter: ";", name: "Größe; Weiß", price: "1.234,56" },
    { language: "en", delimiter: ",", name: "Café, blue", price: "1,234.56" },
    { language: "fr", delimiter: ";", name: "Été; à l'école", price: "1 234,56" },
  ];
  for (const { language, delimiter, name, price } of examples) {
    const csv = `\ufeffsku${delimiter}name${delimiter}purchaseNet\r\nTEST-1${delimiter}"${name}"${delimiter}"${price}"\r\n`;
    const [row] = parseFeed(Buffer.from(csv, "utf8").toString("utf8"), "csv", delimiter);
    assert.equal(row.name, name);
    assert.equal(decimal(row.purchaseNet, language), 1234.56);
    assert.equal(calculatePrice(decimal(row.purchaseNet, language), 20, 19).grossCents, 176295);
  }
});

test("CSV rejects malformed records and inconsistent columns", () => {
  assert.throws(() => parseFeed('sku,name\nTEST-1,"unfinished', "csv"), /Ungültiger CSV-Feed/);
  assert.throws(() => parseFeed("sku,name\nTEST-1,one,extra", "csv"), /Ungültiger CSV-Feed/);
  assert.throws(() => parseFeed("sku,name\nTEST-1", "csv"), /Ungültiger CSV-Feed/);
});

test("pricing calculates rounded net, gross and margin on the server", () => {
  assert.deepEqual(calculatePrice(100, 25, 19), { purchaseCents: 10000, netCents: 12500, grossCents: 14875, marginPercent: 20 });
  assert.equal(calculatePrice(0.05, 10, 19).grossCents, 7);
  assert.throws(() => calculatePrice(100, -1, 19));
});

test("product projection excludes purchase cost, margins and unapproved technical fields", () => {
  const { rows, partner, language } = demoFeeds()[0];
  const row = { ...rows[0], specs: { ...rows[0].specs, secretCost: "confidential" }, internalNote: "private" };
  const product = publicProduct(row, partner, language);
  assert.equal(product.sku, "DEMO-100");
  assert.ok(product.grossCents > 0);
  assert.notEqual(publicProduct({ ...row, markupPercent: "5,00" }, partner, language).grossCents, product.grossCents);
  assert.ok(!JSON.stringify(product).includes("purchaseNet"));
  assert.ok(!JSON.stringify(product).includes("secretCost"));
  assert.ok(!JSON.stringify(product).includes("private"));
  assert.throws(() => publicProduct({ ...row, sku: "../bad" }, partner, language));
  assert.throws(() => publicProduct({ ...row, url: "javascript:alert(1)" }, partner, language));
});

test("affiliate parameters are only added when explicitly configured", () => {
  const { rows, partner, language } = demoFeeds()[0];
  const row = { ...rows[0], url: "https://example.invalid/product" };
  assert.equal(publicProduct(row, partner, language).url, "https://example.invalid/product");
  assert.equal(publicProduct(row, { ...partner, affiliateParams: { ref: "approved" } }, language).url, "https://example.invalid/product?ref=approved");
});
