import { formatPrice } from "../utils/shopPrice";

export default function ProductCard({ product, language, text }) {
  return (
    <article className="shop-card">
      <a className="shop-card-image" href={`/partner-shop/${product.id}`} tabIndex={-1} aria-hidden="true">
        <img src={product.image} alt="" loading="lazy" />
        <span className={`shop-stock shop-stock-${product.availability}`}>{text[product.availability]}</span>
      </a>
      <div className="shop-card-body">
        <div className="shop-card-meta"><span>{product.manufacturer}</span><span>{product.sku}</span></div>
        <h3><a href={`/partner-shop/${product.id}`}>{product.name}</a></h3>
        <p className="shop-card-category">{product.category} / {product.subcategory}</p>
        <div className="shop-card-bottom">
          <div><strong>{formatPrice(product, language, text)}</strong>{product.grossCents != null && <small>{text.tax}</small>}</div>
          <a className="shop-detail-link" href={`/partner-shop/${product.id}`} aria-label={`${text.details}: ${product.name}`}>↗</a>
        </div>
        {product.models.includes("affiliate") && <p className="shop-advertising">{text.advertising}</p>}
      </div>
    </article>
  );
}
