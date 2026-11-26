import { parse } from "csv-parse/sync";

export const languages = ["de", "en", "fr"];

export function decimal(value, language = "de") {
  if (typeof value === "number") {
    if (!Number.isFinite(value) || value < 0 || !Number.isSafeInteger(Math.round(value * 100)) || Math.abs(value * 100 - Math.round(value * 100)) > 1e-8) throw new Error("Ungültiger Dezimalwert");
    return value;
  }
  const text = String(value ?? "").trim().replace(/\s/g, "");
  const pattern = language === "en"
    ? /^(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{1,2})?$/
    : /^(?:\d{1,3}(?:\.\d{3})+|\d+)(?:,\d{1,2})?$/;
  if (!pattern.test(text)) throw new Error("Ungültiger Dezimalwert");
  return Number(language === "en" ? text.replace(/,/g, "") : text.replace(/\./g, "").replace(",", "."));
}

export function calculatePrice(purchase, markupPercent, vatPercent) {
  if (![purchase, markupPercent, vatPercent].every(Number.isFinite) || purchase < 0 || markupPercent < 0 || vatPercent < 0) {
    throw new Error("Ungültige Preisparameter");
  }
  const purchaseCents = Math.round(purchase * 100);
  const netCents = Math.round(purchaseCents * (1 + markupPercent / 100));
  const grossCents = Math.round(netCents * (1 + vatPercent / 100));
  if (![purchaseCents, netCents, grossCents].every(Number.isSafeInteger)) throw new Error("Preis außerhalb des gültigen Bereichs");
  return {
    purchaseCents,
    netCents,
    grossCents,
    marginPercent: netCents === 0 ? 0 : (netCents - purchaseCents) / netCents * 100,
  };
}

function httpsUrl(value) {
  const url = new URL(value);
  if (url.protocol !== "https:" || url.username || url.password) throw new Error("Ungültige HTTPS-Adresse");
  return url;
}

function required(value) {
  if (typeof value !== "string" || !value.trim()) throw new Error("Pflichtfeld fehlt");
  return value.trim();
}

export function parseFeed(content, format, delimiter = ",") {
  if (format === "csv") {
    if (![",", ";", "\t"].includes(delimiter)) throw new Error("Ungültiges CSV-Trennzeichen");
    try { return parse(content, { columns: true, bom: true, delimiter, skip_empty_lines: true, relax_column_count: false }); }
    catch { throw new Error("Ungültiger CSV-Feed"); }
  }
  if (format === "json") {
    let data;
    try { data = JSON.parse(content); } catch { throw new Error("Ungültiger JSON-Feed"); }
    if (!Array.isArray(data)) throw new Error("JSON-Feed muss ein Array enthalten");
    return data;
  }
  throw new Error("Unbekanntes Feedformat");
}

export function publicProduct(row, partner, language) {
  const sku = required(row.sku);
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/.test(sku)) throw new Error("Ungültige Artikelnummer");
  const id = `${partner.id}--${Buffer.from(sku).toString("base64url")}`;
  const models = Array.isArray(row.models) ? row.models : String(row.models || "").split("|");
  if (!models.length || models.some((model) => !["affiliate", "reseller", "dropshipping", "inquiry"].includes(model))) {
    throw new Error("Ungültiges Geschäftsmodell");
  }
  if (!["available", "unavailable", "unknown"].includes(row.availability)) throw new Error("Ungültige Verfügbarkeit");
  const image = required(row.image);
  if (!/^\/products\/[A-Za-z0-9/_-]+\.svg$/.test(image)) httpsUrl(image);
  let url = null;
  if (row.url) {
    const target = httpsUrl(row.url);
    for (const [key, value] of Object.entries(partner.affiliateParams || {})) {
      if (typeof value !== "string" || !key) throw new Error("Ungültige Affiliate-Konfiguration");
      target.searchParams.set(key, value);
    }
    url = target.href;
  }
  let inputSpecs;
  try { inputSpecs = typeof row.specs === "string" ? JSON.parse(row.specs || "{}") : row.specs; } catch { throw new Error("Ungültige technische Informationen"); }
  const allowedSpecs = Array.isArray(partner.specFields) ? partner.specFields : partner.specFields?.[language];
  if (!inputSpecs || Array.isArray(inputSpecs) || typeof inputSpecs !== "object" || !Array.isArray(allowedSpecs)) {
    throw new Error("Ungültige technische Informationen");
  }
  const specs = {};
  for (const key of allowedSpecs) {
    if (typeof key !== "string" || !Object.hasOwn(inputSpecs, key) || typeof inputSpecs[key] !== "string") throw new Error("Ungültiges freigegebenes Technikfeld");
    specs[key] = inputSpecs[key];
  }
  let grossCents = null;
  if (row.purchaseNet !== undefined && row.purchaseNet !== "") {
    const markup = row.markupPercent === undefined || row.markupPercent === "" ? partner.markupPercent : decimal(row.markupPercent, language);
    const vat = row.vatPercent === undefined || row.vatPercent === "" ? partner.vatPercent : decimal(row.vatPercent, language);
    grossCents = calculatePrice(decimal(row.purchaseNet, language), markup, vat).grossCents;
  }
  return {
    id, sku, partnerId: partner.id,
    name: required(row.name), manufacturer: required(row.manufacturer),
    category: required(row.category), subcategory: required(row.subcategory),
    description: required(row.description), image, availability: row.availability,
    models, url, specs, grossCents, currency: "EUR",
  };
}
