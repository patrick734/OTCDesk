"use client";

import { formatUnits, type Address } from "viem";
import { useReadContracts } from "wagmi";
import { ELYSIUM, IS_LIVE, SITE } from "@/config/site";
import { erc20Abi, otcDeskAbi } from "./abis";

export const ZERO = "0x0000000000000000000000000000000000000000" as Address;
export const desk = { address: SITE.addresses.desk as Address, abi: otcDeskAbi, chainId: ELYSIUM.id } as const;

export type Offer = {
  id: bigint;
  maker: Address;
  expiry: number;
  allowPartial: boolean;
  cancelled: boolean;
  sell: Address;
  buy: Address;
  taker: Address;
  sellTotal: bigint;
  buyTotal: bigint;
  sellLeft: bigint;
};
export type Meta = { symbol: string; name: string; decimals: number };

/** Reads offers by id. */
export function useOffers(ids: readonly bigint[]) {
  const q = useReadContracts({
    allowFailure: false,
    contracts: ids.map((id) => ({ ...desk, functionName: "getOffer" as const, args: [id] as const })),
    query: { enabled: IS_LIVE && ids.length > 0, refetchInterval: 15_000 },
  });
  const offers: Offer[] = (q.data ?? []).map((r, i) => {
    const o = r as Omit<Offer, "id" | "expiry"> & { expiry: bigint };
    return { ...o, id: ids[i], expiry: Number(o.expiry) };
  });
  return { offers, refetch: q.refetch, isLoading: q.isLoading && ids.length > 0, isError: q.isError };
}

/** Symbol, name and decimals of each asset (HYPE for address 0). */
export function useMeta(tokens: readonly Address[]) {
  const list = [...new Set(tokens.map((t) => t.toLowerCase()))].filter((t) => t !== ZERO) as Address[];
  const q = useReadContracts({
    allowFailure: true,
    contracts: list.flatMap((address) => (["symbol", "name", "decimals"] as const).map((functionName) => ({ address, abi: erc20Abi, functionName, chainId: ELYSIUM.id }))),
    query: { enabled: list.length > 0, staleTime: 300_000 },
  });
  const meta: Record<string, Meta> = { [ZERO]: { symbol: "HYPE", name: "HYPE", decimals: 18 } };
  list.forEach((t, i) => {
    const r = q.data?.slice(i * 3, i * 3 + 3);
    if (!r) return;
    meta[t] = { symbol: (r[0]?.result as string) ?? "?", name: (r[1]?.result as string) ?? "", decimals: Number(r[2]?.result ?? 18) };
  });
  return (t: string): Meta | undefined => meta[t.toLowerCase()];
}

/** What a taker pays for `amount`, rounded up exactly like the contract. */
export function quote(o: Pick<Offer, "sellTotal" | "buyTotal">, amount: bigint): bigint {
  return (amount * o.buyTotal + o.sellTotal - 1n) / o.sellTotal;
}

/** Price of one unit of the sold asset, in the bought asset. */
export function unitPrice(sellTotal: bigint, sellDecimals: number, buyTotal: bigint, buyDecimals: number): number {
  const s = Number(formatUnits(sellTotal, sellDecimals));
  const b = Number(formatUnits(buyTotal, buyDecimals));
  return s > 0 ? b / s : 0;
}

export function status(o: Offer, now: number): "open" | "filled" | "cancelled" | "expired" {
  if (o.cancelled) return "cancelled";
  if (o.sellLeft === 0n) return "filled";
  if (o.expiry !== 0 && now > o.expiry) return "expired";
  return "open";
}

export const lastIds = (count: bigint | undefined, n: number) => {
  const c = Number(count ?? 0n);
  return Array.from({ length: Math.min(c, n) }, (_, i) => BigInt(c - 1 - i));
};

export const day = 86400;
export const dateOf = (t: number) => (t ? new Date(t * 1000).toISOString().slice(0, 16).replace("T", " ") + " UTC" : "no expiry");

export function left(t: number, now: number) {
  if (!t) return "no expiry";
  const s = t - now;
  if (s <= 0) return "expired";
  const d = Math.floor(s / day);
  if (d > 0) return `${d}d left`;
  const h = Math.floor(s / 3600);
  return h > 0 ? `${h}h left` : `${Math.ceil(s / 60)}m left`;
}

/** A readable price: enough digits for tiny meme-coin prices. */
export function fmtPrice(p: number): string {
  if (!Number.isFinite(p) || p === 0) return "—";
  if (p >= 1000) return p.toLocaleString("en-US", { maximumFractionDigits: 0 });
  if (p >= 1) return p.toLocaleString("en-US", { maximumFractionDigits: 4 });
  return p.toPrecision(4).replace(/0+$/, "");
}
