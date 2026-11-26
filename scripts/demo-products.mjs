const items = [
  ["DEMO-100", "LumenPrint", "printer", "desktop", "available", "249,00", ["affiliate", "inquiry"]],
  ["DEMO-101", "LumenPrint", "printer", "professional", "available", "599,00", ["reseller", "inquiry"]],
  ["DEMO-102", "NordForm", "printer", "desktop", "unknown", "329,00", ["affiliate"]],
  ["DEMO-103", "NordForm", "accessory", "tools", "available", "39,00", ["inquiry"]],
  ["DEMO-104", "StudioMoss", "accessory", "materials", "available", "19,00", ["affiliate", "inquiry"]],
  ["DEMO-105", "StudioMoss", "accessory", "materials", "unavailable", "29,00", ["dropshipping", "inquiry"]],
  ["DEMO-106", "LumenPrint", "printer", "professional", "available", "799,00", ["reseller", "inquiry"]],
  ["DEMO-107", "NordForm", "accessory", "tools", "available", "49,00", ["affiliate", "inquiry"]],
  ["DEMO-108", "StudioMoss", "printer", "desktop", "available", "199,00", ["inquiry"]],
];

const words = {
  de: { printer: "Drucksysteme", accessory: "Zubehör", desktop: "Desktop", professional: "Professionell", tools: "Werkzeuge", materials: "Materialien", name: "Kreativ", description: "Fiktives Produkt für die lokale Marketplace-Demonstration. Keine tatsächliche Bestellung möglich.", specs: { Einsatz: "Demonstration", Modell: "Testserie" } },
  en: { printer: "Printing systems", accessory: "Accessories", desktop: "Desktop", professional: "Professional", tools: "Tools", materials: "Materials", name: "Creative", description: "Fictional product for the local marketplace demo. Actual ordering is not available.", specs: { Use: "Demonstration", Series: "Test series" } },
  fr: { printer: "Systèmes d’impression", accessory: "Accessoires", desktop: "Bureau", professional: "Professionnel", tools: "Outils", materials: "Matériaux", name: "Créatif", description: "Produit fictif pour la démonstration locale. Aucune commande réelle n’est possible.", specs: { Usage: "Démonstration", Série: "Série test" } },
};

export function demoFeeds() {
  return ["de", "en", "fr"].map((language) => {
    const t = words[language];
    return {
      language,
      partner: { id: "demo-partner", markupPercent: 20, vatPercent: 19, specFields: Object.keys(t.specs) },
      rows: items.map(([sku, manufacturer, category, subcategory, availability, purchaseNet, models], index) => ({
        sku, manufacturer, category: t[category], subcategory: t[subcategory],
        name: `${t.name} ${manufacturer} ${index + 1}`,
        description: t.description, specs: t.specs, models, availability,
        purchaseNet: language === "en" ? purchaseNet.replace(",", ".") : purchaseNet,
        image: "/products/demo-product.svg",
      })),
    };
  });
}
