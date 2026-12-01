"use client";

import { SITE } from "@/config/site";
import { explorerAddress } from "@/lib/chain";
import { Section } from "./ui";

/** What the contracts guarantee, and every address worth checking. */
export function Contracts() {
  const a = SITE.addresses;
  const rows: [string, string][] = [
    ["OTC Desk (offers & trades)", a.desk],
    ["Fee vault", a.feeVault],
    ["$" + SITE.brand.ticker + " token", a.token],
  ];
  const rules = [
    "What a maker sells is held by the desk until it's taken or cancelled. Nobody else can move it, including the team.",
    "A trade settles in one transaction: the taker's payment goes straight to the maker, and the maker's tokens straight to the taker.",
    "The price is fixed when the offer is posted. On a partial fill the taker's payment is rounded up, so the maker never gets less than their price.",
    "The maker can cancel at any time, even after expiry, and gets back whatever is unsold. Private offers can only be taken by the wallet named.",
    "Tokens that take a fee on transfer are refused, so both sides always get exactly the amounts shown.",
    "The team can change the flat fee per new offer (capped at 1 HYPE) and nothing else. Filling is free.",
  ];
  return (
    <Section id="contracts" index="04" title="Contracts & guarantees">
      <div className="grid gap-5 lg:grid-cols-2">
        <ul className="space-y-2 text-[13.5px] leading-relaxed text-soft">
          {rules.map((r) => (
            <li key={r} className="flex gap-2.5">
              <span className="num text-gold">›</span>
              {r}
            </li>
          ))}
        </ul>
        <div className="divide-y divide-line self-start border border-line">
          {rows.map(([label, addr]) => (
            <div key={label} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-3.5 py-2.5">
              <span className="text-[13px] text-soft">{label}</span>
              {addr ? (
                <a href={explorerAddress(addr)} target="_blank" rel="noreferrer" className="num break-all text-[11.5px] text-sea hover:underline">
                  {addr} ↗
                </a>
              ) : (
                <span className="num text-[11.5px] text-dim">at launch</span>
              )}
            </div>
          ))}
        </div>
      </div>
    </Section>
  );
}
