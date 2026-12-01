/**
 * Every setting for the OTC Desk site lives here. Until the contract addresses are set, the site shows its pre-launch
 * state (offers can be drafted; posting and filling open at launch).
 */

export const SITE = {
  brand: {
    name: "OTC Desk",
    ticker: "OTC",
    tagline: "Trade any Elysium token peer to peer at a fixed price. No pool, no slippage, settled in one transaction.",
  },

  /** On-chain addresses on Elysium mainnet (chain 99901). Empty = not deployed yet. */
  addresses: {
    desk: "0xD41C457aDF86c6F7032f3aA42dD51aaC2844276A" as `0x${string}` | "",
    feeVault: "0x9c20F3262820B50AeeC74C95475fCA9A0e4d56d6" as `0x${string}` | "",
    /** The $OTC token, once launched on Montra. */
    token: "0x538856451135a4836a7f0d04879a7d6ecf4969f8" as `0x${string}` | "",
  },

  /** How many of the latest offers the board reads. */
  boardSize: 60,
  /** Quick picks for how long an offer stays up, in days (0 = until cancelled). */
  expiries: [1, 7, 30, 0],

  links: {
    /** The site's own address: share cards and links on X point here. NEXT_PUBLIC_SITE_URL overrides it. */
    site: process.env.NEXT_PUBLIC_SITE_URL || "https://otcdesk.example",
    montraTrade: "https://montramarkets.xyz",
    x: "",
    telegram: "",
  },
} as const;

/** Elysium mainnet (Kinetiq's Hyperliquid L2). */
export const ELYSIUM = {
  id: 99901,
  name: "Elysium",
  rpc: process.env.NEXT_PUBLIC_ELYSIUM_RPC_URL || "https://rpc.elysium.kinetiq.xyz",
  explorer: "https://elysium.kinetiq.xyz/explorer",
  multicall3: "0xcA11bde05977b3631167028862bE2a173976CA11" as `0x${string}`,
} as const;

/** Live once the desk is set. */
export const IS_LIVE = Boolean(SITE.addresses.desk);
