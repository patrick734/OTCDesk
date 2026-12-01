import { Board } from "@/components/board";
import { Contracts } from "@/components/contracts";
import { Footer } from "@/components/footer";
import { Header } from "@/components/header";
import { Mine } from "@/components/mine";
import { PostOffer } from "@/components/post-offer";

export default function Home() {
  return (
    <div id="top">
      <Header />
      <main className="mx-auto max-w-[1240px] space-y-4 px-4 pb-16 sm:px-6">
        <div className="py-8 sm:py-12">
          <span className="label !text-sea">Peer-to-peer trades on Elysium mainnet</span>
          <h1 className="mt-3 max-w-[900px] text-[32px] font-semibold leading-[1.08] tracking-tight sm:text-[48px]">
            Your price, your size. <span className="text-gold">No pool, no slippage.</span>
          </h1>
          <p className="mt-4 max-w-[680px] text-[15px] leading-relaxed text-soft">
            Post what you&apos;re selling and what you want for it. Anyone (or one wallet you name) takes it in a single transaction: their payment lands in your wallet as the tokens land in
            theirs.
          </p>
        </div>
        <PostOffer />
        <Board />
        <Mine />
        <Contracts />
      </main>
      <Footer />
    </div>
  );
}
