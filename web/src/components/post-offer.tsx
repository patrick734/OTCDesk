"use client";

import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { isAddress, parseEventLogs, parseUnits, type Address } from "viem";
import { usePublicClient, useReadContract, useWriteContract } from "wagmi";
import { ELYSIUM, IS_LIVE, SITE } from "@/config/site";
import { erc20Abi, otcDeskAbi } from "@/lib/abis";
import { useAsset } from "@/lib/asset";
import { explorerTx } from "@/lib/chain";
import { amount as fmt } from "@/lib/format";
import { explain, useReadyWallet } from "@/lib/hooks";
import { day, desk, fmtPrice } from "@/lib/offers";
import { AssetField } from "./asset-field";
import { Section } from "./ui";

const input = "num h-11 w-full border border-line bg-panel-2 px-3 text-[13px] outline-none focus:border-gold/60";

function parse(v: string, decimals: number): bigint | null {
  try {
    return v ? parseUnits(v, decimals) : null;
  } catch {
    return null;
  }
}

/** Post an offer: what you sell, what you want for it, and who can take it. */
export function PostOffer() {
  const qc = useQueryClient();
  const pc = usePublicClient({ chainId: ELYSIUM.id });
  const { address, ensure } = useReadyWallet();
  const { writeContractAsync } = useWriteContract();
  const fee = useReadContract({ ...desk, functionName: "fee", query: { enabled: IS_LIVE } }).data as bigint | undefined;
  const [sellIn, setSellIn] = useState("0x");
  const [buyIn, setBuyIn] = useState("");
  const [sellAmt, setSellAmt] = useState("");
  const [buyAmt, setBuyAmt] = useState("");
  const [taker, setTaker] = useState("");
  const [days, setDays] = useState<number>(7);
  const [partial, setPartial] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ text: string; tx?: string; id?: bigint } | null>(null);

  const sell = useAsset(sellIn);
  const buy = useAsset(buyIn);
  const s = sell.ready ? parse(sellAmt, sell.decimals) : null;
  const b = buy.ready ? parse(buyAmt, buy.decimals) : null;
  const same = sell.token.toLowerCase() === buy.token.toLowerCase();
  const price = s && b ? Number(buyAmt) / Number(sellAmt) : 0;
  const short = sell.balance != null && s != null && (sell.isHype ? sell.balance < s + (fee ?? 0n) : sell.balance < s);
  const ready = IS_LIVE && !!s && !!b && s > 0n && b > 0n && !same && !short && fee != null && (taker === "" || isAddress(taker)) && !busy;

  const post = async () => {
    if (!s || !b || fee == null) return;
    setMsg(null);
    try {
      setBusy("Preparing…");
      await ensure();
      if (!sell.isHype) {
        const allowed = await pc!.readContract({ address: sell.token, abi: erc20Abi, functionName: "allowance", args: [address!, desk.address] });
        if (allowed < s) {
          setBusy(`Approve ${sell.symbol} in your wallet…`);
          const h = await writeContractAsync({ address: sell.token, abi: erc20Abi, functionName: "approve", args: [desk.address, s], chainId: ELYSIUM.id });
          setBusy("Approving…");
          await pc!.waitForTransactionReceipt({ hash: h });
        }
      }
      setBusy("Post the offer: confirm in wallet…");
      const expiry = days ? BigInt(Math.floor(Date.now() / 1000) + days * day) : 0n;
      const hash = await writeContractAsync({
        ...desk,
        functionName: "create",
        args: [sell.token, s, buy.token, b, (isAddress(taker) ? taker : "0x0000000000000000000000000000000000000000") as Address, expiry, partial],
        value: sell.isHype ? s + fee : fee,
      });
      setBusy("Posting…");
      const r = await pc!.waitForTransactionReceipt({ hash });
      const ev = parseEventLogs({ abi: otcDeskAbi, logs: r.logs, eventName: "OfferCreated" })[0];
      setMsg({ text: `Offer #${ev?.args.id ?? "?"} is up: ${sellAmt} ${sell.symbol} for ${buyAmt} ${buy.symbol}.`, tx: hash, id: ev?.args.id });
      setSellAmt("");
      setBuyAmt("");
      await qc.invalidateQueries();
    } catch (e) {
      setMsg({ text: explain(e) });
    } finally {
      setBusy(null);
    }
  };

  return (
    <Section id="post" index="01" title="Post an offer">
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="space-y-3 border border-line bg-panel-2/40 p-3.5">
          <AssetField label="You sell" value={sellIn} onChange={(v) => (setSellIn(v), setMsg(null))} asset={sell} />
          <input value={sellAmt} onChange={(e) => setSellAmt(e.target.value.replace(/[^0-9.]/g, ""))} placeholder="amount you sell" inputMode="decimal" className={input} />
          {short && <p className="num text-[11.5px] text-amber">More than you hold{sell.isHype ? " (with the fee)" : ""}.</p>}
        </div>
        <div className="space-y-3 border border-line bg-panel-2/40 p-3.5">
          <AssetField label="You get" value={buyIn} onChange={(v) => (setBuyIn(v), setMsg(null))} asset={buy} />
          <input value={buyAmt} onChange={(e) => setBuyAmt(e.target.value.replace(/[^0-9.]/g, ""))} placeholder="amount you want in return" inputMode="decimal" className={input} />
          {same && <p className="num text-[11.5px] text-amber">Pick two different assets.</p>}
        </div>
      </div>

      {price > 0 && sell.symbol && buy.symbol && (
        <p className="num mt-4 text-[13px] text-soft">
          Price: 1 {sell.symbol} = <span className="text-gold">{fmtPrice(price)}</span> {buy.symbol} · 1 {buy.symbol} = {fmtPrice(1 / price)} {sell.symbol}
        </p>
      )}

      <div className="mt-4 grid gap-5 lg:grid-cols-2">
        <div className="space-y-4">
          <div>
            <span className="label">Offer stays up</span>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {SITE.expiries.map((d) => (
                <button key={d} onClick={() => setDays(d)} className={`chip ${days === d ? "border-gold/60 text-gold" : "text-muted"}`}>
                  {d ? `${d} day${d > 1 ? "s" : ""}` : "until cancelled"}
                </button>
              ))}
            </div>
          </div>
          <label className="flex cursor-pointer items-center gap-2.5 text-[13px] text-soft">
            <input type="checkbox" checked={partial} onChange={(e) => setPartial(e.target.checked)} className="accent-[var(--color-gold)]" />
            Allow partial fills (several buyers can each take part of it)
          </label>
          <div>
            <span className="label">Only this wallet can take it (optional)</span>
            <input value={taker} onChange={(e) => setTaker(e.target.value.trim())} placeholder="anyone · or a wallet 0x… for a private deal" spellCheck={false} className={`${input} mt-2`} />
          </div>
        </div>
        <div className="space-y-3">
          <div className="num border border-line bg-panel-2 px-3.5 py-3 text-[12px] leading-relaxed text-muted">
            Fee: {fee != null ? `${fmt(fee)} HYPE per offer` : IS_LIVE ? "…" : "set at launch"} · filling is free
            <br />
            What you sell is held by the desk until someone takes it. Their payment comes straight to your wallet in the same transaction. You can cancel any time and get back whatever is
            unsold.
          </div>
          <button onClick={() => void post()} disabled={!ready} className="btn btn-gold h-12 w-full">
            {busy ?? (IS_LIVE ? "Post offer" : "Opens at launch")}
          </button>
          {msg && (
            <p className="num text-[12.5px] text-soft">
              {msg.text}{" "}
              {msg.tx && (
                <a href={explorerTx(msg.tx)} target="_blank" rel="noreferrer" className="text-sea hover:underline">
                  tx ↗
                </a>
              )}{" "}
              {msg.id != null && (
                <Link href={`/offer/${msg.id}`} className="text-gold hover:underline">
                  Share its link →
                </Link>
              )}
            </p>
          )}
        </div>
      </div>
    </Section>
  );
}
