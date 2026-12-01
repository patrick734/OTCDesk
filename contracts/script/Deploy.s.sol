// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {Script, console2} from "forge-std/Script.sol";
import {OtcFeeVault} from "../src/OtcFeeVault.sol";
import {OtcDesk} from "../src/OtcDesk.sol";

/**
 * Deploys OTC Desk on Elysium mainnet: the fee vault and the desk. The fee defaults to 0.02 HYPE per new offer.
 *
 *   forge script script/Deploy.s.sol --rpc-url <elysium rpc> --broadcast --account <keystore>
 */
contract Deploy is Script {
    function run() external returns (OtcFeeVault vault, OtcDesk desk) {
        if (block.chainid != 99901 && !vm.envOr("ALLOW_OTHER_CHAIN", false)) revert("Not Elysium mainnet (chain 99901)");
        vm.startBroadcast();
        address owner = vm.envOr("OWNER", msg.sender);
        address treasury = vm.envOr("TREASURY", owner);
        vault = new OtcFeeVault(owner, treasury);
        desk = new OtcDesk(owner, payable(address(vault)), vm.envOr("OFFER_FEE", uint256(0.02 ether)));
        vm.stopBroadcast();
        console2.log("OtcFeeVault:", address(vault));
        console2.log("OtcDesk:    ", address(desk));
        console2.log("Owner:", owner, "Treasury:", treasury);
        console2.log("Deployed at block (approx):", block.number);
    }
}
