"use client";

import { useAccount, useReadContract } from "wagmi";
import { IS_LIVE } from "@/config/site";
import { useNow } from "@/lib/hooks";
import { desk, useMeta, useOffers } from "@/lib/offers";
import { OfferRow } from "./offer-row";
import { Section } from "./ui";

/** Every offer the connected wallet has posted. Open one to cancel it. */
export function Mine() {
  const { address } = useAccount();
  const now = useNow();
  const ids = useReadContract({ ...desk, functionName: "offersOf", args: [address!], query: { enabled: IS_LIVE && !!address, refetchInterval: 15_000 } }).data as bigint[] | undefined;
  const { offers, isLoading } = useOffers([...(ids ?? [])].reverse());
  const meta = useMeta(offers.flatMap((o) => [o.sell, o.buy]));
  return (
    <Section id="mine" index="03" title="My offers">
      {!IS_LIVE ? (
        <p className="text-sm text-muted">Your offers show here once OTC Desk is live.</p>
      ) : !address ? (
        <p className="text-sm text-muted">Connect your wallet to see the offers you&apos;ve posted.</p>
      ) : isLoading ? (
        <p className="text-sm text-muted">Loading…</p>
      ) : !offers.length ? (
        <p className="text-sm text-muted">You haven&apos;t posted any offers yet.</p>
      ) : (
        <div className="divide-y divide-line border border-line">
          {offers.map((o) => (
            <OfferRow key={String(o.id)} o={o} meta={meta} now={now} me={address} />
          ))}
        </div>
      )}
    </Section>
  );
}
