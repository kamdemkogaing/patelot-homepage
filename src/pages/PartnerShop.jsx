import { useEffect, useMemo, useState } from "react";
import ProductCard from "../components/ProductCard";
import { formatPrice } from "../utils/shopPrice";
import "../styles/PartnerShop.css";

const pageSize = 6;
const initialFilters = { search: "", category: "", subcategory: "", manufacturer: "", availability: "", min: "", max: "", sort: "featured" };

function ProductDetail({ product, language, text, demo }) {
  return (
    <div className="shop-container shop-detail">
      <a className="shop-back" href="/partner-shop">← {text.back}</a>
      <div className="shop-detail-grid">
        <div className="shop-detail-image"><img src={product.image} alt={product.name} /></div>
        <div className="shop-detail-content">
          <p className="shop-eyebrow">{product.manufacturer} / {product.category}</p>
          <h1>{product.name}</h1>
          {demo && <p className="shop-demo">{text.demo}</p>}
          <p className="shop-detail-sku">{text.sku}: {product.sku}</p>
          <span className={`shop-stock shop-stock-${product.availability}`}>{text[product.availability]}</span>
          <p className="shop-detail-price">{formatPrice(product, language, text)}</p>
          {product.grossCents != null && <p className="shop-tax">{text.tax}</p>}
          <h2>{text.description}</h2><p>{product.description}</p>
          <div className="shop-models">{product.models.map((model) => <span key={model}>{text.model[model]}</span>)}</div>
          {product.models.includes("affiliate") && <p className="shop-advertising">{text.advertising}</p>}
          <div className="shop-actions">
            {product.models.includes("affiliate") && (product.url
              ? <a className="shop-button" href={product.url} target="_blank" rel="sponsored noopener noreferrer">{text.provider} ↗</a>
              : <button className="shop-button" disabled title={text.noProvider}>{text.provider} ↗</button>)}
            {product.models.includes("inquiry") && <a className="shop-button shop-button-outline" href={`mailto:patrick-kamdem@patelot.de?subject=${encodeURIComponent(`${text.inquirySubject}: ${product.name} (${product.sku})`)}`}>{text.inquiry}</a>}
          </div>
          {product.models.includes("affiliate") && !product.url && <p className="shop-note">{text.noProvider}</p>}
          <p className="shop-note">{text.checkoutDisabled}</p>
        </div>
      </div>
      <section className="shop-specs"><h2>{text.technical}</h2><dl>{Object.entries(product.specs).map(([key, value]) => <div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl></section>
    </div>
  );
}

export default function PartnerShop({ language, text }) {
  const [state, setState] = useState({ status: "loading", products: [] });
  const [attempt, setAttempt] = useState(0);
  const [filters, setFilters] = useState(initialFilters);
  const [page, setPage] = useState(1);
  const detailId = window.location.pathname.match(/^\/partner-shop\/([A-Za-z0-9_-]+)\/?$/)?.[1];

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        setState({ status: "loading", products: [] });
        const manifestResponse = await fetch("/products/manifest.json", { signal: controller.signal, cache: "no-cache" });
        if (!manifestResponse.ok) throw new Error("Manifest request failed");
        const manifest = await manifestResponse.json();
        if (!/^[a-f0-9]{20}$/.test(manifest.version) || typeof manifest.demo !== "boolean") throw new Error("Invalid manifest");
        const response = await fetch(`/products/snapshots/${manifest.version}/${language}.json`, { signal: controller.signal });
        if (!response.ok) throw new Error("Catalogue request failed");
        const products = await response.json();
        if (!Array.isArray(products)) throw new Error("Invalid catalogue");
        setState({ status: "ready", products, demo: manifest.demo });
      } catch (error) {
        if (error.name !== "AbortError") {
          console.error("Marketplace:", error);
          setState({ status: "error", products: [] });
        }
      }
    }
    load();
    return () => controller.abort();
  }, [language, attempt]);

  const options = (key, products = state.products) => [...new Set(products.map((product) => product[key]))].sort((a, b) => a.localeCompare(b, language));
  const filtered = useMemo(() => {
    const query = filters.search.trim().toLocaleLowerCase(language);
    const matches = state.products.filter((product) =>
      (!query || [product.name, product.sku, product.manufacturer].some((value) => value.toLocaleLowerCase(language).includes(query))) &&
      (!filters.category || product.category === filters.category) &&
      (!filters.subcategory || product.subcategory === filters.subcategory) &&
      (!filters.manufacturer || product.manufacturer === filters.manufacturer) &&
      (!filters.availability || product.availability === filters.availability) &&
      (!filters.min || (product.grossCents != null && product.grossCents >= Number(filters.min) * 100)) &&
      (!filters.max || (product.grossCents != null && product.grossCents <= Number(filters.max) * 100))
    );
    if (filters.sort === "name") matches.sort((a, b) => a.name.localeCompare(b.name, language));
    if (filters.sort === "priceAsc" || filters.sort === "priceDesc") matches.sort((a, b) => {
      if (a.grossCents == null) return b.grossCents == null ? 0 : 1;
      if (b.grossCents == null) return -1;
      return filters.sort === "priceAsc" ? a.grossCents - b.grossCents : b.grossCents - a.grossCents;
    });
    return matches;
  }, [state.products, filters, language]);
  const invalidPrice = (filters.min !== "" && (!Number.isFinite(Number(filters.min)) || Number(filters.min) < 0))
    || (filters.max !== "" && (!Number.isFinite(Number(filters.max)) || Number(filters.max) < 0))
    || (filters.min !== "" && filters.max !== "" && Number(filters.min) > Number(filters.max));
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, pages);
  const product = state.products.find((item) => item.id === detailId);
  const update = (key, value) => {
    setFilters((previous) => ({ ...previous, [key]: value, ...(key === "category" ? { subcategory: "" } : {}) }));
    setPage(1);
  };
  const reset = () => { setFilters(initialFilters); setPage(1); };
  const field = (key, label, values) => (
    <label>{label}<select value={filters[key]} onChange={(event) => update(key, event.target.value)}>
      <option value="">{text.all}</option>{values.map((value) => <option key={value} value={value}>{key === "availability" ? text[value] : value}</option>)}
    </select></label>
  );

  return (
    <main className="shop-page">
      {state.status === "loading" ? <div className="shop-status" role="status"><span className="shop-spinner" />{text.loading}</div>
        : state.status === "error" ? <div className="shop-status" role="alert"><p>{text.error}</p><button className="shop-button" onClick={() => setAttempt((value) => value + 1)}>{text.retry}</button></div>
          : detailId ? product ? <ProductDetail product={product} language={language} text={text} demo={state.demo} /> : <div className="shop-status"><p>{text.notFound}</p><a className="shop-back" href="/partner-shop">{text.back}</a></div>
            : <>
              <section className="shop-hero"><div className="shop-container">
                <p className="shop-eyebrow">{text.eyebrow}</p><h1>{text.title}<span>.</span></h1>
                <p className="shop-subtitle">{text.subtitle}</p>{state.demo && <p className="shop-demo">{text.demo}</p>}
              </div></section>
              <section className="shop-container shop-catalog">
                <div className="shop-controls">
                  <label className="shop-search">{text.search}<input type="search" value={filters.search} placeholder={text.searchPlaceholder} onChange={(event) => update("search", event.target.value)} /></label>
                  {field("category", text.category, options("category"))}
                  {field("subcategory", text.subcategory, options("subcategory", state.products.filter((item) => !filters.category || item.category === filters.category)))}
                  {field("manufacturer", text.manufacturer, options("manufacturer"))}
                  {field("availability", text.availability, ["available", "unavailable", "unknown"])}
                  <label>{text.minPrice}<input type="number" min="0" step="0.01" value={filters.min} onChange={(event) => update("min", event.target.value)} /></label>
                  <label>{text.maxPrice}<input type="number" min="0" step="0.01" value={filters.max} onChange={(event) => update("max", event.target.value)} /></label>
                  <label>{text.sort}<select value={filters.sort} onChange={(event) => update("sort", event.target.value)}>
                    <option value="featured">{text.featured}</option><option value="name">{text.nameAsc}</option><option value="priceAsc">{text.priceAsc}</option><option value="priceDesc">{text.priceDesc}</option>
                  </select></label>
                </div>
                {invalidPrice && <p className="shop-error" role="alert">{text.invalidPrice}</p>}
                <div className="shop-results"><p aria-live="polite">{invalidPrice ? 0 : filtered.length} {text.results}</p><button onClick={reset}>{text.reset}</button></div>
                {!invalidPrice && filtered.length ? <div className="shop-grid">{filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize).map((item) => <ProductCard key={item.id} product={item} language={language} text={text} />)}</div>
                  : !invalidPrice && <div className="shop-empty">{text.noResults}</div>}
                {!invalidPrice && pages > 1 && <nav className="shop-pagination" aria-label={text.pagination}>
                  <button disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}>{text.previous}</button>
                  <span>{text.page} {currentPage} {text.of} {pages}</span>
                  <button disabled={currentPage === pages} onClick={() => setPage(currentPage + 1)}>{text.next}</button>
                </nav>}
              </section>
            </>}
    </main>
  );
}
