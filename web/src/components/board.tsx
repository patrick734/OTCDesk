"use client";

import { useState } from "react";
import { isAddress } from "viem";
import { useAccount, useReadContract } from "wagmi";
import { IS_LIVE, SITE } from "@/config/site";
import { useNow } from "@/lib/hooks";
import { desk, lastIds, status, useMeta, useOffers, ZERO } from "@/lib/offers";
import { OfferRow } from "./offer-row";
import { Section } from "./ui";

/** Open offers anyone (or you) can take, newest first, filterable by token. */
export function Board() {
  const { address } = useAccount();
  const now = useNow();
  const [filter, setFilter] = useState("");
  const count = useReadContract({ ...desk, functionName: "offerCount", query: { enabled: IS_LIVE, refetchInterval: 15_000 } }).data as bigint | undefined;
  const { offers, isLoading } = useOffers(lastIds(count, SITE.boardSize));
  const meta = useMeta(offers.flatMap((o) => [o.sell, o.buy]));
  const f = filter.trim().toLowerCase();
  const open = offers.filter(
    (o) =>
      status(o, now) === "open" &&
      (o.taker === ZERO || o.taker.toLowerCase() === address?.toLowerCase()) &&
      (!f ||
        (isAddress(f) ? [o.sell, o.buy].some((t) => t.toLowerCase() === f) : [meta(o.sell)?.symbol, meta(o.buy)?.symbol].some((sym) => sym?.toLowerCase().includes(f.replace(/^\$/, ""))))),
  );
  return (
    <Section
      id="board"
      index="02"
      title="Open offers"
      right={
        <input
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="filter: ticker or token 0x…"
          spellCheck={false}
          className="num h-8 w-56 border border-line bg-panel-2 px-2.5 text-[12px] outline-none focus:border-gold/60"
        />
      }
    >
      {!IS_LIVE ? (
        <p className="text-sm text-muted">Offers show here once OTC Desk is live.</p>
      ) : isLoading ? (
        <p className="text-sm text-muted">Loading…</p>
      ) : !open.length ? (
        <p className="text-sm text-muted">{f ? "No open offers for that token." : "No open offers right now. Post the first one above."}</p>
      ) : (
        <div className="divide-y divide-line border border-line">
          {open.map((o) => (
            <OfferRow key={String(o.id)} o={o} meta={meta} now={now} me={address} />
          ))}
        </div>
      )}
    </Section>
  );
}
