"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { formatUnits, parseUnits } from "viem";
import { useAccount, useBalance, usePublicClient, useReadContract, useWriteContract } from "wagmi";
import { ELYSIUM, IS_LIVE } from "@/config/site";
import { erc20Abi } from "@/lib/abis";
import { explorerAddress, explorerTx } from "@/lib/chain";
import { amount as fmt, short } from "@/lib/format";
import { explain, useNow, useReadyWallet } from "@/lib/hooks";
import { dateOf, desk, fmtPrice, left, quote, status, unitPrice, useMeta, useOffers, ZERO } from "@/lib/offers";
import { Stat } from "./ui";

/** One offer: its terms, and taking it (or cancelling it, for the maker). Shareable for private deals. */
export function OfferView({ id }: { id: bigint }) {
  const qc = useQueryClient();
  const pc = usePublicClient({ chainId: ELYSIUM.id });
  const now = useNow();
  const { address } = useAccount();
  const { ensure } = useReadyWallet();
  const { writeContractAsync } = useWriteContract();
  const count = useReadContract({ ...desk, functionName: "offerCount", query: { enabled: IS_LIVE } }).data as bigint | undefined;
  const exists = count != null && id < count;
  const { offers, refetch } = useOffers(exists ? [id] : []);
  const o = offers[0];
  const meta = useMeta(o ? [o.sell, o.buy] : []);
  const s = o ? meta(o.sell) : undefined;
  const b = o ? meta(o.buy) : undefined;
  const sd = s?.decimals ?? 18;
  const bd = b?.decimals ?? 18;
  const [amt, setAmt] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ text: string; tx?: string } | null>(null);

  const native = useBalance({ address, chainId: ELYSIUM.id, query: { enabled: !!address && o?.buy === ZERO } });
  const tokenBal = useReadContract({ address: o?.buy, abi: erc20Abi, functionName: "balanceOf", args: [address!], chainId: ELYSIUM.id, query: { enabled: !!address && !!o && o.buy !== ZERO } });
  const payBalance = o?.buy === ZERO ? native.data?.value : (tokenBal.data as bigint | undefined);

  if (!IS_LIVE) return <div className="panel p-5 text-[15px]">Offers open once OTC Desk is live.</div>;
  if (count != null && !exists) return <div className="panel p-5 text-[15px]">There&apos;s no offer #{String(id)}.</div>;
  if (!o) return <div className="panel p-5 text-[15px] text-muted">Loading…</div>;

  const st = status(o, now);
  const mine = !!address && address.toLowerCase() === o.maker.toLowerCase();
  const reservedForOther = o.taker !== ZERO && o.taker.toLowerCase() !== address?.toLowerCase();
  let take = o.sellLeft;
  if (o.allowPartial && amt) {
    try {
      take = parseUnits(amt, sd);
    } catch {
      take = 0n;
    }
  }
  const pay = take > 0n && take <= o.sellLeft ? quote(o, take) : 0n;
  const tooMuch = take > o.sellLeft;
  const cantPay = payBalance != null && pay > payBalance;
  const p = unitPrice(o.sellTotal, sd, o.buyTotal, bd);

  const run = async (label: string, write: () => Promise<`0x${string}`>, done: string) => {
    setMsg(null);
    try {
      setBusy("Preparing…");
      await ensure();
      const hash = await write();
      setBusy(`${label}…`);
      await pc!.waitForTransactionReceipt({ hash });
      setMsg({ text: done, tx: hash });
      setAmt("");
      await Promise.all([refetch(), qc.invalidateQueries()]);
    } catch (e) {
      setMsg({ text: explain(e) });
    } finally {
      setBusy(null);
    }
  };

  const fill = () =>
    run(
      "Buying",
      async () => {
        if (o.buy !== ZERO) {
          const allowed = await pc!.readContract({ address: o.buy, abi: erc20Abi, functionName: "allowance", args: [address!, desk.address] });
          if (allowed < pay) {
            setBusy(`Approve ${b?.symbol} in your wallet…`);
            const h = await writeContractAsync({ address: o.buy, abi: erc20Abi, functionName: "approve", args: [desk.address, pay], chainId: ELYSIUM.id });
            setBusy("Approving…");
            await pc!.waitForTransactionReceipt({ hash: h });
          }
        }
        setBusy("Confirm the trade in your wallet…");
        return writeContractAsync({ ...desk, functionName: "fill", args: [o.id, take], value: o.buy === ZERO ? pay : 0n });
      },
      `You bought ${fmt(take, sd)} ${s?.symbol} for ${fmt(pay, bd)} ${b?.symbol}.`,
    );
  const cancel = () =>
    run(
      "Cancelling",
      () => (setBusy("Confirm in your wallet…"), writeContractAsync({ ...desk, functionName: "cancel", args: [o.id] })),
      `Cancelled. ${fmt(o.sellLeft, sd)} ${s?.symbol} went back to your wallet.`,
    );

  return (
    <div className="space-y-4">
      <div className="panel p-4 sm:p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h1 className="text-[24px] font-semibold tracking-tight sm:text-[30px]">
            Offer #{String(o.id)}: <span className="text-gold">{s?.symbol ?? "…"}</span> for <span className="text-sea">{b?.symbol ?? "…"}</span>
          </h1>
          <span className={`chip ${st === "open" ? "border-gold/60 text-gold" : "text-muted"}`}>{st}</span>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <Stat label="For sale" accent="gold" value={fmt(o.cancelled ? 0n : o.sellLeft, sd)} sub={`of ${fmt(o.sellTotal, sd)} ${s?.symbol ?? ""}`} />
          <Stat label="Price" value={fmtPrice(p)} sub={`${b?.symbol ?? ""} per ${s?.symbol ?? ""}`} />
          <Stat label="Whole offer" accent="sea" value={fmt(o.buyTotal, bd)} sub={b?.symbol ?? " "} />
          <Stat label="Expires" value={left(o.expiry, now)} sub={o.expiry ? dateOf(o.expiry) : " "} />
        </div>
        <p className="num mt-3 text-[11.5px] leading-relaxed text-muted">
          Posted by{" "}
          <a href={explorerAddress(o.maker)} target="_blank" rel="noreferrer" className="hover:text-sea">
            {short(o.maker)}
          </a>
          {mine && <span className="text-gold"> (you)</span>} · {o.allowPartial ? "partial fills allowed" : "all or nothing"} ·{" "}
          {o.taker === ZERO ? "open to anyone" : `only ${short(o.taker)} can take it`} · {s?.symbol}{" "}
          <a href={explorerAddress(o.sell)} target="_blank" rel="noreferrer" className="text-sea hover:underline">
            {o.sell === ZERO ? "native" : short(o.sell)}
          </a>{" "}
          · {b?.symbol}{" "}
          <a href={explorerAddress(o.buy)} target="_blank" rel="noreferrer" className="text-sea hover:underline">
            {o.buy === ZERO ? "native" : short(o.buy)}
          </a>
        </p>
      </div>

      <div className="panel p-4 sm:p-5">
        {mine ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-[14px] text-soft">{o.sellLeft > 0n && !o.cancelled ? "This is your offer. Cancel it to take it down and get back what's unsold." : "This offer is closed."}</p>
            {o.sellLeft > 0n && !o.cancelled && (
              <button onClick={() => void cancel()} disabled={!!busy} className="btn h-11">
                {busy ?? "Cancel offer"}
              </button>
            )}
          </div>
        ) : st !== "open" ? (
          <p className="text-[14px] text-muted">This offer is {st}.</p>
        ) : reservedForOther ? (
          <p className="text-[14px] text-muted">This offer is reserved for {short(o.taker)}. {address ? "" : "If that's you, connect that wallet."}</p>
        ) : (
          <div className="grid gap-4 lg:grid-cols-[1fr_auto] lg:items-end">
            <div>
              <span className="label">You buy</span>
              {o.allowPartial ? (
                <div className="mt-2 flex items-center border border-line bg-panel-2 focus-within:border-gold/60">
                  <input
                    value={amt}
                    onChange={(e) => (setAmt(e.target.value.replace(/[^0-9.]/g, "")), setMsg(null))}
                    placeholder={`all ${formatUnits(o.sellLeft, sd)}`}
                    inputMode="decimal"
                    className="num h-11 min-w-0 flex-1 bg-transparent px-3 text-[14px] outline-none"
                  />
                  <span className="num pr-3 text-[13px] text-muted">{s?.symbol}</span>
                </div>
              ) : (
                <p className="num mt-2 text-[18px]">
                  {fmt(o.sellLeft, sd)} <span className="text-gold">{s?.symbol}</span> <span className="text-[12px] text-muted">(all of it)</span>
                </p>
              )}
              <p className="num mt-2 text-[13px] text-soft">
                You pay <b className="text-sea">{pay > 0n ? fmt(pay, bd) : "—"}</b> {b?.symbol}
                {payBalance != null && <span className="text-muted"> · you hold {fmt(payBalance, bd)}</span>}
              </p>
              {tooMuch && <p className="num mt-1 text-[12px] text-amber">That&apos;s more than is left.</p>}
              {cantPay && <p className="num mt-1 text-[12px] text-amber">You don&apos;t hold enough {b?.symbol}.</p>}
            </div>
            <button onClick={() => void fill()} disabled={!!busy || pay === 0n || tooMuch || cantPay} className="btn btn-gold h-12 lg:w-56">
              {busy ?? "Buy"}
            </button>
          </div>
        )}
        {msg && (
          <p className="num mt-3 text-[12.5px] text-soft">
            {msg.text}{" "}
            {msg.tx && (
              <a href={explorerTx(msg.tx)} target="_blank" rel="noreferrer" className="text-sea hover:underline">
                tx ↗
              </a>
            )}
          </p>
        )}
      </div>
    </div>
  );
}
