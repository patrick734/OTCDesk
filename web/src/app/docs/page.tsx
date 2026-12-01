import type { Metadata } from "next";
import { Bullets, DocLayout, type DocSection } from "@/components/doc-layout";
import { ELYSIUM, SITE } from "@/config/site";
import { explorerAddress } from "@/lib/chain";

export const metadata: Metadata = { title: `Docs · ${SITE.brand.name}` };

function A({ address }: { address?: string }) {
  if (!address) return <span className="num text-[12px] text-dim">at launch</span>;
  return (
    <a href={explorerAddress(address)} target="_blank" rel="noreferrer" className="num break-all text-[12px] text-sea hover:underline">
      {address} ↗
    </a>
  );
}

export default function Docs() {
  const t = SITE.brand.ticker;
  const sections: DocSection[] = [
    {
      id: "what",
      title: "What OTC Desk does",
      body: (
        <p>
          OTC Desk lets two people trade on Elysium (chain {ELYSIUM.id}) at a price they agree, without a pool. It suits sizes a pool can&apos;t take without moving the price, tokens with
          thin liquidity, and deals arranged in a chat.
        </p>
      ),
    },
    {
      id: "post",
      title: "Posting an offer",
      body: (
        <Bullets
          items={[
            <>Choose what you sell (HYPE or any token) and how much, and what you want for it. The two amounts set the price.</>,
            <>What you sell moves into the desk and stays there until someone takes it or you cancel.</>,
            <>Options: how long it stays up (or until cancelled), whether several buyers can each take part, and whether only one named wallet can take it (a private deal).</>,
            <>Every offer has its own page. Share the link with the person you&apos;re dealing with.</>,
          ]}
        />
      ),
    },
    {
      id: "take",
      title: "Taking an offer",
      body: (
        <Bullets
          items={[
            <>Open the offer, enter how much you want (if partial fills are allowed) and press Buy. For a token payment you approve the exact amount first.</>,
            <>One transaction does both sides: your payment goes to the maker and their tokens come to you. Either both happen or neither does.</>,
            <>On a partial fill your payment is rounded up to the smallest unit, so the maker always gets at least their price.</>,
          ]}
        />
      ),
    },
    {
      id: "cancel",
      title: "Cancelling",
      body: <p>The maker can cancel an offer at any time, before or after it expires. Whatever hasn&apos;t been bought goes straight back to their wallet.</p>,
    },
    {
      id: "tokens",
      title: "Tokens with a transfer fee",
      body: <p>Tokens that take a cut on every transfer are refused, on either side of a trade, so both people always receive exactly the amounts on the offer.</p>,
    },
    {
      id: "token",
      title: `Fees and $${t}`,
      body: <p>Posting an offer costs a flat fee in HYPE; taking one is free. Fees go to the fee vault, which sends them only to the treasury. ${t} is OTC Desk&apos;s token on Montra.</p>,
    },
    {
      id: "contracts",
      title: "Contracts & addresses",
      body: (
        <div className="space-y-2">
          {[
            ["OTC Desk", SITE.addresses.desk],
            ["Fee vault", SITE.addresses.feeVault],
            [`$${t} token`, SITE.addresses.token],
          ].map(([k, v]) => (
            <div key={k} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-line pb-2">
              <span className="text-text">{k}</span>
              <A address={v || undefined} />
            </div>
          ))}
        </div>
      ),
    },
    {
      id: "devs",
      title: "For developers",
      body: (
        <p>
          Offers are read with <span className="num">offerCount()</span>, <span className="num">getOffer(id)</span> and <span className="num">offersOf(maker)</span>; a fill&apos;s
          price with <span className="num">quote(id, amount)</span>. New offers and fills emit <span className="num">OfferCreated</span> and <span className="num">Filled</span>.
          Address 0 stands for HYPE.
        </p>
      ),
    },
  ];
  return (
    <DocLayout
      label="Docs"
      title={`How ${SITE.brand.name} works`}
      summary={<p>Post what you sell and what you want for it. Anyone, or one wallet you name, takes it in a single transaction at exactly that price.</p>}
      sections={sections}
    />
  );
}
