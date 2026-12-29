import Image from "next/image";

export function MenuHero({ businessName }: { businessName: string }) {
  return <section className="menu-hero">
    <div className="menu-hero__inner">
      <div className="menu-hero__copy">
        <p>{businessName} · Menú digital</p>
        <h1>Elegí tu próximo <span>antojo</span></h1>
      </div>
      <div className="menu-hero__art" aria-hidden="true">
        <Image src="/brand/tacos-lima.webp" alt="" width={900} height={507} unoptimized priority />
        <svg viewBox="0 0 420 210" fill="currentColor">
          <path d="M54 74 14 58 19 49ZM63 62 34 30 42 24ZM76 56 62 18 72 16ZM371 80l18-39 9 6ZM380 91l30-22 5 10ZM390 105l28-7v9Z" />
          <path d="M329 11q2 15 15 17-13 1-15 16-2-15-15-16 13-2 15-17ZM17 125q2 10 10 12-9 2-10 12-1-10-10-12 9-2 10-12Z" />
        </svg>
      </div>
    </div>
  </section>;
}
