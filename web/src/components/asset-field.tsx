"use client";

import type { Asset } from "@/lib/asset";
import { amount } from "@/lib/format";

/** "What are you sending": HYPE or a token address, with what the wallet holds. */
export function AssetField({ label = "Asset", value, onChange, asset }: { label?: string; value: string; onChange: (v: string) => void; asset: Asset }) {
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="label">{label}</span>
        <span className="flex gap-1.5">
          <button type="button" onClick={() => onChange("")} className={`chip ${asset.isHype ? "border-gold/60 text-gold" : "text-muted"}`}>
            HYPE
          </button>
          <button type="button" onClick={() => onChange(asset.isHype ? "0x" : value)} className={`chip ${!asset.isHype ? "border-gold/60 text-gold" : "text-muted"}`}>
            Token
          </button>
        </span>
      </div>
      {!asset.isHype && (
        <input
          value={value}
          onChange={(e) => onChange(e.target.value.trim())}
          placeholder="token address 0x…"
          spellCheck={false}
          className="num mt-2 h-11 w-full border border-line bg-panel-2 px-3 text-[13px] outline-none focus:border-gold/60"
        />
      )}
      <p className="num mt-1.5 text-[11.5px] text-muted">
        {asset.isHype
          ? `HYPE${asset.balance != null ? ` · you hold ${amount(asset.balance)}` : ""}`
          : asset.ready
            ? `${asset.symbol} · ${asset.decimals} decimals${asset.balance != null ? ` · you hold ${amount(asset.balance, asset.decimals)}` : ""}`
            : asset.invalid && value.length > 2
              ? <span className="text-amber">That isn&apos;t a token on Elysium.</span>
              : "Paste the token's address."}
      </p>
    </div>
  );
}

