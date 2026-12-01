#!/usr/bin/env bash
# Verifies OTC Desk's contracts on the Elysium explorer (Blockscout).
#
#   OWNER=0x… ./script/verify.sh <vault> <desk>
# TREASURY and OFFER_FEE default to what the deploy script used (OWNER, 0.02 HYPE).
set -euo pipefail
cd "$(dirname "$0")/.."
VAULT=${1:?Usage: OWNER=0x… ./script/verify.sh <vault> <desk>}
DESK=${2:?}
OWNER=${OWNER:?Set OWNER to the owner (the deployer by default)}
TREASURY=${TREASURY:-$OWNER}
V=(--chain 99901 --verifier blockscout --verifier-url https://elysium.kinetiq.xyz/api/ --watch)
forge verify-contract "$VAULT" src/OtcFeeVault.sol:OtcFeeVault "${V[@]}" --constructor-args "$(cast abi-encode 'constructor(address,address)' "$OWNER" "$TREASURY")"
forge verify-contract "$DESK" src/OtcDesk.sol:OtcDesk "${V[@]}" --constructor-args "$(cast abi-encode 'constructor(address,address,uint256)' "$OWNER" "$VAULT" "${OFFER_FEE:-20000000000000000}")"
