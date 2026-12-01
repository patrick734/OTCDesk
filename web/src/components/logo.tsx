import { SITE } from "@/config/site";

/** The OTC Desk mark: two arrows passing each other, yellow and pink. Drawn on a 64 grid. */
export function LogoMark({ size = 32, glow = false }: { size?: number; glow?: boolean }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      style={glow ? { filter: "drop-shadow(0 0 10px rgba(255,209,102,0.45))" } : undefined}
    >
      <path d="M10 24h36l-8-8" stroke="#FFD166" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
      <path d="M54 40H18l8 8" stroke="#F28FC0" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** The brand name as a logo: "OTC" in yellow + " Desk". */
export function Wordmark({ className = "" }: { className?: string }) {
  const name = SITE.brand.name;
  return (
    <span className={`font-semibold tracking-tight ${className}`}>
      <span className="text-gold">{name.slice(0, 3)}</span>
      {name.slice(3)}
    </span>
  );
}
