"use client";

import { ChevronRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";

export function CategoryNav({ categories }: { categories: Array<{ id: string; name: string }> }) {
  const strip = useRef<HTMLDivElement>(null);
  const [canAdvance, setCanAdvance] = useState(false);
  const [activeId, setActiveId] = useState("");
  const categoryIds = JSON.stringify(categories.map(({ id }) => id));

  useEffect(() => {
    const ids: string[] = JSON.parse(categoryIds);
    const sections = ids.map((id) => document.getElementById(`category-${id}`)).filter((section): section is HTMLElement => Boolean(section));
    if (!sections.length) return;
    const sync = () => {
      const nav = document.querySelector(".category-nav");
      const offset = (nav?.getBoundingClientRect().bottom ?? 120) + 16;
      const atEnd = window.scrollY > 0 && Math.ceil(window.scrollY + window.innerHeight) >= document.documentElement.scrollHeight - 1;
      const current = atEnd ? sections[sections.length - 1]
        : sections.findLast((section) => section.getBoundingClientRect().top <= offset) ?? sections[0];
      setActiveId(current.id.slice("category-".length));
    };
    const frame = window.requestAnimationFrame(sync);
    window.addEventListener("scroll", sync, { passive: true });
    window.addEventListener("resize", sync);
    return () => { window.cancelAnimationFrame(frame); window.removeEventListener("scroll", sync); window.removeEventListener("resize", sync); };
  }, [categoryIds]);

  // Only scroll the strip. scrollIntoView would also move the page vertically.
  useEffect(() => {
    const row = strip.current;
    const chip = row?.querySelector<HTMLElement>('[aria-current="location"]');
    if (!row || !chip) return;
    const reveal = () => {
      const bounds = row.getBoundingClientRect();
      const item = chip.getBoundingClientRect();
      if (item.left < bounds.left) row.scrollLeft += item.left - bounds.left - 12;
      else if (item.right > bounds.right - 44) row.scrollLeft += item.right - bounds.right + 48;
    };
    reveal();
    window.addEventListener("resize", reveal);
    return () => window.removeEventListener("resize", reveal);
  }, [activeId, categoryIds]);

  useEffect(() => {
    const row = strip.current;
    if (!row) return;
    const measure = () => setCanAdvance(row.scrollLeft + row.clientWidth < row.scrollWidth - 2);
    const observer = new ResizeObserver(measure);
    observer.observe(row);
    for (const chip of row.children) observer.observe(chip);
    row.addEventListener("scroll", measure, { passive: true });
    return () => { observer.disconnect(); row.removeEventListener("scroll", measure); };
  }, [categoryIds]);

  if (!categories.length) return null;
  const selected = categories.some(({ id }) => id === activeId) ? activeId : categories[0].id;
  return <nav className="category-nav" aria-label="Categorías del menú"><div ref={strip} className="category-nav__scroll">{categories.map((category) => <a className={`category-chip${selected === category.id ? " category-chip--active" : ""}`} href={`#category-${category.id}`} aria-current={selected === category.id ? "location" : undefined} onClick={() => setActiveId(category.id)} key={category.id}>{category.name}</a>)}</div>
    {canAdvance && <button type="button" className="category-next" aria-label="Más categorías" onClick={() => {
      const row = strip.current;
      if (row) row.scrollBy({ left: row.clientWidth * .7, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
    }}><ChevronRight size={18} aria-hidden="true" /></button>}
  </nav>;
}
