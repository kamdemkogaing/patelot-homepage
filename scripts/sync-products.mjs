import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, realpath, rename, rm, writeFile } from "node:fs/promises";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { demoFeeds } from "./demo-products.mjs";
import { languages, parseFeed, publicProduct } from "./marketplace.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const maxBytes = 10 * 1024 * 1024;
const fields = ["sku", "name", "manufacturer", "category", "subcategory", "description", "image", "availability", "models", "url", "specs", "purchaseNet", "markupPercent", "vatPercent"];

function mapRow(row, feed) {
  if (!row || typeof row !== "object" || Array.isArray(row)) throw new Error("Ungültiger Datensatz");
  const mapped = {};
  for (const field of fields) {
    const source = feed.fieldMap?.[field] ?? field;
    if (typeof source !== "string") throw new Error("Ungültige Feldzuordnung");
    if (Object.hasOwn(row, source)) mapped[field] = row[source];
    else if (feed.defaults && Object.hasOwn(feed.defaults, field)) mapped[field] = feed.defaults[field];
  }
  return mapped;
}

async function fetchFeed(feed) {
  const url = new URL(feed.url);
  if (url.protocol !== "https:" || url.username || url.password || !Array.isArray(feed.allowedHosts) || !feed.allowedHosts.includes(url.hostname)) {
    throw new Error("Feed-Adresse nicht freigegeben");
  }
  const response = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(30000) });
  if (!response.ok || !response.body) throw new Error(`Feed-Abruf fehlgeschlagen (HTTP ${response.status})`);
  const chunks = [];
  let size = 0;
  for await (const chunk of response.body) {
    size += chunk.length;
    if (size > maxBytes) throw new Error("Feed überschreitet die maximale Größe");
    chunks.push(chunk);
  }
  return parseFeed(Buffer.concat(chunks).toString("utf8"), feed.format, feed.delimiter);
}

export async function publish(feeds, output, demo = false) {
  const products = Object.fromEntries(languages.map((language) => [language, []]));
  const ids = Object.fromEntries(languages.map((language) => [language, new Set()]));
  for (const { language, partner, rows } of feeds) {
    if (!languages.includes(language) || !/^[a-z0-9][a-z0-9_-]*$/.test(partner.id) || !Array.isArray(rows) || !rows.length) {
      throw new Error("Ungültiger oder leerer Feed");
    }
    for (const [index, row] of rows.entries()) {
      let product;
      try {
        product = publicProduct(row, partner, language);
        if (ids[language].has(product.id)) throw new Error("Doppelte Artikelnummer");
      } catch (error) {
        console.error(`Ungültiger Datensatz: Partner ${partner.id}, Sprache ${language}, Zeile ${index + 1}: ${error.message}`);
        throw new Error("Synchronisierung wegen ungültiger Datensätze abgebrochen");
      }
      ids[language].add(product.id);
      products[language].push(product);
    }
  }
  if (languages.some((language) => !products[language].length)) throw new Error("Mindestens eine Sprache enthält keine Produkte");
  const serialized = Object.fromEntries(languages.map((language) => [language, JSON.stringify(products[language], null, 2) + "\n"]));
  const version = createHash("sha256").update(languages.map((language) => serialized[language]).join("")).digest("hex").slice(0, 20);
  const snapshots = join(output, "snapshots");
  const temporary = join(snapshots, `.tmp-${randomUUID()}`);
  const destination = join(snapshots, version);
  await mkdir(temporary, { recursive: true });
  try {
    for (const language of languages) await writeFile(join(temporary, `${language}.json`), serialized[language]);
    try {
      await rename(temporary, destination);
    } catch (error) {
      if (!["EEXIST", "ENOTEMPTY", "EPERM"].includes(error.code)) throw error;
      for (const language of languages) {
        if (await readFile(join(destination, `${language}.json`), "utf8") !== serialized[language]) throw new Error("Vorhandener Snapshot ist beschädigt");
      }
    }
    const manifestTemp = join(output, `.manifest-${randomUUID()}.tmp`);
    try {
      await writeFile(manifestTemp, JSON.stringify({ version, demo }) + "\n");
      await rename(manifestTemp, join(output, "manifest.json"));
    } finally {
      await rm(manifestTemp, { force: true });
    }
  } finally {
    await rm(temporary, { recursive: true, force: true });
  }
  return version;
}

async function run() {
  let feeds;
  if (process.argv.includes("--demo")) {
    feeds = demoFeeds();
  } else {
    if (process.env.PRODUCT_FEEDS_APPROVED !== "1" || !process.env.PRODUCT_FEED_CONFIG) {
      throw new Error("Feed-Freigabe und serverseitige Konfiguration fehlen; kein Feed wurde abgerufen");
    }
    if (!isAbsolute(process.env.PRODUCT_FEED_CONFIG)) throw new Error("Konfigurationspfad muss absolut sein");
    const configPath = await realpath(process.env.PRODUCT_FEED_CONFIG);
    const fromRoot = relative(await realpath(root), configPath);
    if (fromRoot === "" || (fromRoot !== ".." && !fromRoot.startsWith(`..${sep}`) && !isAbsolute(fromRoot))) {
      throw new Error("Feed-Konfiguration muss außerhalb des Projektverzeichnisses liegen");
    }
    let config;
    try { config = JSON.parse(await readFile(configPath, "utf8")); }
    catch { throw new Error("Feed-Konfiguration konnte nicht gelesen werden"); }
    if (!Array.isArray(config.partners) || !config.partners.length) throw new Error("Keine Partner konfiguriert");
    feeds = [];
    for (const partner of config.partners) {
      for (const language of languages) {
        const feed = partner.feeds?.[language];
        if (!feed) throw new Error(`Feed für ${language} fehlt`);
        const rows = await fetchFeed(feed);
        feeds.push({ language, partner, rows: rows.map((row) => mapRow(row, feed)) });
      }
    }
  }
  const output = resolve(process.env.PRODUCT_OUTPUT_DIR || join(root, "public", "products"));
  const version = await publish(feeds, output, process.argv.includes("--demo"));
  console.log(`Produktsnapshot ${version} erfolgreich veröffentlicht.`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  run().catch((error) => {
    // Error messages intentionally exclude feed URLs and raw records.
    console.error("Produktsynchronisierung fehlgeschlagen:", error.message.replace(/https?:\/\/\S+/gi, "[URL entfernt]"));
    process.exitCode = 1;
  });
}
