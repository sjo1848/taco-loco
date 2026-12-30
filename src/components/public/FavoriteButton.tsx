"use client";

import { Heart, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { updateFavorite, useFavorites } from "./favorites-store";

export function FavoriteButton({ productId, productName }: { productId: string; productName: string }) {
  const { status, items, viewerId, reload } = useFavorites();
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState<{ viewerId: string | null; message: string } | null>(null);
  const [guestHint, setGuestHint] = useState(false);
  useEffect(() => {
    if (!guestHint) return;
    const timeout = window.setTimeout(() => setGuestHint(false), 6500);
    return () => window.clearTimeout(timeout);
  }, [guestHint]);
  useEffect(() => {
    if (!feedback) return;
    const timer = window.setTimeout(() => setFeedback(null), 3200);
    return () => window.clearTimeout(timer);
  }, [feedback]);
  const favorite = items.some(item => item.id === productId);
  if (status === "guest") return <span className="product-card__favorite-control">
    <button type="button" className="product-card__favorite" aria-label={`Guardar ${productName} en favoritos`} aria-expanded={guestHint}
      onClick={() => setGuestHint(value => !value)}><Heart size={20} aria-hidden="true" /></button>
    {guestHint && <span className="favorite-note" role="status">Necesitás una cuenta para guardar favoritos. <Link href="/cuenta">Ver perfil</Link></span>}
  </span>;

  async function toggle() {
    if (pending) return;
    if (status === "error") { reload(); return; }
    setPending(true);
    const result = await updateFavorite(productId, !favorite, viewerId);
    if (result !== "stale") setFeedback({ viewerId, message: result === "ok" ? favorite ? "Quitado" : "Guardado" : "No pudimos actualizar el favorito." });
    setPending(false);
  }

  return <span className="product-card__favorite-control">
    <button className="product-card__favorite" type="button" aria-label={`${status === "error" ? "Reintentar favoritos" : favorite ? "Favorito" : "Guardar"} · ${productName}`} aria-pressed={favorite} disabled={pending || status === "loading"} onClick={() => void toggle()} title={status === "error" ? "Reintentar favoritos" : favorite ? "Quitar de favoritos" : "Guardar en favoritos"}>
      {status === "error" ? <RefreshCw size={20} aria-hidden="true" /> : <Heart size={20} fill={favorite ? "currentColor" : "none"} aria-hidden="true" />}
    </button>
    {feedback && feedback.viewerId === viewerId && <small className="favorite-note" key={feedback.message} role="status">{feedback.message}</small>}
  </span>;
}
