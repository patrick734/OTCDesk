# OTC Desk ($OTC)

Peer-to-peer trades on **Elysium mainnet** (chain 99901). A maker posts what they sell (HYPE or any token) and what
they want for it; anyone, or one named wallet, takes it in a single transaction at exactly that price. No pool, no
slippage, useful for sizes and tokens the pools can't handle.

| Folder | What's in it |
|---|---|
| `contracts/` | Foundry: `OtcDesk`, `OtcFeeVault`, tests (incl. a fuzz test of partial fills), deploy and verify scripts |
| `web/` | Next.js site: post an offer, open offers board, offer page (take / cancel, shareable for private deals), my offers, docs |
| `brand/` | Token image, X profile picture and banner |

## The contracts

- **OtcDesk** escrows the maker's side. `create(sell, sellAmount, buy, buyAmount, taker, expiry, allowPartial)` takes
  the deposit (HYPE as value, or a token via approval) plus a flat HYPE fee. `fill(id, amount)` sends the taker's
  payment straight to the maker and the deposit straight to the taker, in one transaction. The price is fixed by the
  two totals; partial-fill payments round up (never below the maker's price). `cancel(id)` returns whatever is unsold,
  at any time. Private offers can only be filled by the named wallet. Fee-on-transfer tokens are refused on both
  sides, so both parties get exactly the amounts shown. Address 0 means HYPE.
- **OtcFeeVault** collects the fee per new offer (default 0.02 HYPE, capped at 1); anyone can send it to the
  treasury. Filling is free.

The owner can change the fee within its cap and the vault's treasury, nothing else.

## The site

Everything is read straight from the contract in the browser: no server storage or API keys needed. `/offer/<id>` is
the shareable page for a deal.

## Tests

```bash
cd contracts && npm install && forge test        # 9 tests incl. a fuzz test of partial fills
cd ../web && npm install && npm run typecheck && npm run build
```

The site was also tested end to end on a local chain: a token-for-HYPE offer partly bought by a second wallet, a
private HYPE-for-token deal, and a cancel returning the unsold part.

## Launch runbook

1. **Deploy** from a fresh wallet: `forge script script/Deploy.s.sol --rpc-url https://rpc.elysium.kinetiq.xyz --broadcast --account <keystore>`.
   Optional env: `OWNER`, `TREASURY`, `OFFER_FEE` (wei).
2. **Verify**: `OWNER=0x… ./script/verify.sh <vault> <desk>`.
3. **Fill in `web/src/config/site.ts`** (`desk`, `feeVault`) and put the site on Vercel (root `web`).
4. **After $OTC launches**: set `addresses.token`.
