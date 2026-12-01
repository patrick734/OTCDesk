import type { Metadata } from "next";
import Link from "next/link";
import { Bullets, DocLayout, type DocSection } from "@/components/doc-layout";
import { ELYSIUM, SITE } from "@/config/site";

export const metadata: Metadata = { title: `Terms · ${SITE.brand.name}` };

const UPDATED = "1 December 2026";

export default function Terms() {
  const n = SITE.brand.name;
  const who = `the team behind ${n} (“${n}”, “we”, “us”)`;
  const contact = SITE.links.x ? (
    <a href={SITE.links.x} target="_blank" rel="noreferrer" className="text-sea hover:underline">our X account</a>
  ) : (
    <>our official channels</>
  );

  const sections: DocSection[] = [
    {
      id: "agreement",
      title: "These terms",
      body: (
        <p>
          These terms are an agreement between you and {who}. They cover this website and its tools: posting, taking and cancelling peer-to-peer trade offers (the &ldquo;Site&rdquo;). By using the Site you accept them. How we handle data is in the <Link href="/privacy" className="text-sea hover:underline">Privacy Policy</Link>.
        </p>
      ),
    },
    {
      id: "eligibility",
      title: "Who can use it",
      body: (
        <p>
          You must be at least 18 and able to enter a binding agreement where you live. Don&apos;t use the Site if you&apos;re on a sanctions list, act for someone who is, or are
          in a place where using it would break the law.
        </p>
      ),
    },
    {
      id: "service",
      title: "What the Site is",
      body: (
        <>
          <p>
            The Site is an interface to the OTC Desk contract, public smart contracts on Elysium (chain {ELYSIUM.id}). It is non-custodial: we never hold your funds or keys, and
            every transaction is signed by you in your own wallet. Transactions on Elysium are final once confirmed.
          </p>
          <p>Trades can&apos;t be reversed. Check the token addresses, amounts and price before you post or take an offer; anyone can create a token with a familiar name.</p>
        </>
      ),
    },
    {
      id: "trades",
      title: "Offers and trades",
      body: (
        <Bullets
          items={[
            <>The fee for posting an offer is paid in HYPE and isn&apos;t refunded when an offer is cancelled or expires.</>,
            <>We don&apos;t set, check or recommend prices, and we aren&apos;t a party to any trade.</>,
            <>Arranging a deal off the Site (in a chat, for example) is between you and the other person.</>,
          ]}
        />
      ),
    },
    {
      id: "conduct",
      title: "Fair use",
      body: (
        <Bullets
          items={[
            <>Don&apos;t attack, overload or try to disrupt the Site or its contracts.</>,
            <>Don&apos;t use the Site to mislead others or break the law.</>,
            <>If you find a security issue, tell us through {contact} rather than exploiting it.</>,
          ]}
        />
      ),
    },
    {
      id: "changes",
      title: "Changes",
      body: (
        <p>
          We may update these terms; the date at the top shows the latest version, and we&apos;ll announce significant changes on our channels. Continuing to use the Site means
          you accept the updated terms. If any part can&apos;t be enforced, the rest still applies.
        </p>
      ),
    },
    { id: "contact", title: "Contact", body: <p>Questions about these terms: {contact}.</p> },
  ];

  return (
    <DocLayout
      label="Legal"
      title="Terms of use"
      sub={`LAST UPDATED ${UPDATED.toUpperCase()}`}
      summary={
        <Bullets
          items={[
            <>The Site is a non-custodial interface: you keep your own wallet, and we never hold your funds.</>,
            <>Trades are final, so check token addresses and amounts before you confirm.</>,
            <>Fees are paid in HYPE and aren&apos;t refundable.</>,
          ]}
        />
      }
      sections={sections}
    />
  );
}
