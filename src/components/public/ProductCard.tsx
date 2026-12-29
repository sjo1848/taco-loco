"use client";
import { Check, Plus, SlidersHorizontal } from "lucide-react";
import Image from "next/image";
import { resolveStaticProductAsset } from "@/modules/media/static-assets";
import { FavoriteButton } from "@/components/public/FavoriteButton";

type Product = { id: string; name: string; description: string | null; priceAmount: number; available: boolean; featured: boolean; imageKey: string | null; imageAlt: string | null; modifiers: Array<{ name: string; required: boolean; minSelections: number | null; maxSelections: number | null; options: string[] }> };

const priceFormatter = new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 });
function formatPrice(amount: number) { return priceFormatter.format(amount); }

export function ProductPhoto({ product }: { product: Product }) {
  const imageUrl = resolveStaticProductAsset(product.imageKey);
  return imageUrl && <div className="product-card__media">
    <Image src={imageUrl} alt={product.imageAlt ?? `Imagen de ${product.name}`} width={300} height={300} unoptimized />
  </div>;
}

export function ProductCard({ product, featured = false, onAdd, added = false }: { product: Product; featured?: boolean; onAdd?: (product: Product) => void; added?: boolean }) {
  return <article className={`product-card${featured ? " product-card--featured" : ""}${!product.available ? " product-card--sold-out" : ""}${added ? " product-card--added" : ""}`}>
    <ProductPhoto product={product} />
    <div className="product-card__content">
      <div className="product-card__heading">
        <h3>{product.name}</h3>
        <FavoriteButton productId={product.id} productName={product.name} />
      </div>
      {product.description && <p className="product-card__description">{product.description}</p>}
      {product.modifiers.length > 0 && <span className="modifier-hint"><SlidersHorizontal size={13} aria-hidden="true" /> Personalizable</span>}
      <div className="product-card__footer">
        <p className="product-card__price">{formatPrice(product.priceAmount)}</p>
        {onAdd && <button className={`product-card__add${added ? " product-card__add--added" : ""}`} type="button" disabled={!product.available} onClick={() => onAdd(product)}>
          {added ? <Check size={16} aria-hidden="true" /> : product.available && <Plus size={16} aria-hidden="true" />}
          {added ? "Agregado" : product.available ? "Agregar" : "Agotado"}<span className="sr-only"> {product.name}</span>
        </button>}
      </div>
    </div>
  </article>;
}
