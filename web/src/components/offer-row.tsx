"use client";

import Link from "next/link";
import { amount as fmt, short } from "@/lib/format";
import { fmtPrice, left, status, unitPrice, ZERO, type Meta, type Offer } from "@/lib/offers";

/** One offer as a line: what's sold, for what, at what price, and how much is left. */
export function OfferRow({ o, meta, now, me }: { o: Offer; meta: (t: string) => Meta | undefined; now: number; me?: string }) {
  const s = meta(o.sell);
  const b = meta(o.buy);
  const st = status(o, now);
  const p = unitPrice(o.sellTotal, s?.decimals ?? 18, o.buyTotal, b?.decimals ?? 18);
  const pct = o.sellTotal > 0n ? Number(((o.sellTotal - o.sellLeft) * 1000n) / o.sellTotal) / 10 : 0;
  const mine = !!me && me.toLowerCase() === o.maker.toLowerCase();
  const reserved = o.taker !== ZERO;
  return (
    <Link href={`/offer/${o.id}`} className="num grid gap-x-4 gap-y-1 px-3.5 py-3 text-[12.5px] hover:bg-panel-2 sm:grid-cols-[1.3fr_1.3fr_1fr_auto]">
      <span>
        <span className="text-muted">sells </span>
        <b className="text-[14px] text-text">{fmt(st === "open" ? o.sellLeft : o.sellTotal, s?.decimals ?? 18)}</b> <span className="text-gold">{s?.symbol ?? "…"}</span>
        <span className="ml-2 text-dim">#{String(o.id)}</span>
      </span>
      <span>
        <span className="text-muted">for </span>
        <b className="text-text">{fmt(o.buyTotal, b?.decimals ?? 18)}</b> <span className="text-sea">{b?.symbol ?? "…"}</span>
        <span className="ml-2 text-muted">
          @ {fmtPrice(p)} {b?.symbol}
        </span>
      </span>
      <span className="text-muted">
        {pct > 0 && `${pct.toFixed(0)}% taken · `}
        {o.allowPartial ? "partial ok" : "all or nothing"}
        {reserved && <span className="text-sea"> · private</span>}
      </span>
      <span className={st === "open" ? "text-gold" : "text-muted"}>
        {st === "open" ? left(o.expiry, now) : st}
        {mine && <span className="text-sea"> · yours</span>}
        {!mine && <span className="ml-2 text-dim">{short(o.maker)}</span>}
      </span>
    </Link>
  );
}
