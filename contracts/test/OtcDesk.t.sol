// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {Test} from "forge-std/Test.sol";
import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {OtcFeeVault} from "../src/OtcFeeVault.sol";
import {OtcDesk} from "../src/OtcDesk.sol";

contract Coin is ERC20 {
    constructor(string memory s) ERC20(s, s) {
        _mint(msg.sender, 1e30);
    }
}

contract TaxCoin is ERC20 {
    constructor() ERC20("Tax", "TAX") {
        _mint(msg.sender, 1e30);
    }

    function _update(address from, address to, uint256 value) internal override {
        if (from != address(0) && to != address(0)) {
            super._update(from, address(0xdead), value / 100);
            value -= value / 100;
        }
        super._update(from, to, value);
    }
}

contract OtcDeskTest is Test {
    OtcFeeVault vault;
    OtcDesk desk;
    Coin a;
    Coin b;
    address owner = makeAddr("owner");
    address treasury = makeAddr("treasury");
    address maker = makeAddr("maker");
    address taker = makeAddr("taker");
    address other = makeAddr("other");
    address constant HYPE = address(0);
    uint256 constant FEE = 0.02 ether;

    function setUp() public {
        vault = new OtcFeeVault(owner, treasury);
        desk = new OtcDesk(owner, payable(address(vault)), FEE);
        a = new Coin("AAA");
        b = new Coin("BBB");
        a.transfer(maker, 1e24);
        b.transfer(taker, 1e24);
        b.transfer(other, 1e24);
        vm.deal(maker, 1000 ether);
        vm.deal(taker, 1000 ether);
        vm.deal(other, 1000 ether);
        vm.prank(maker);
        a.approve(address(desk), type(uint256).max);
        vm.prank(taker);
        b.approve(address(desk), type(uint256).max);
        vm.prank(other);
        b.approve(address(desk), type(uint256).max);
    }

    function _offer(address sell, uint256 sAmt, address buy, uint256 bAmt, address who, bool canSplit) internal returns (uint256) {
        vm.prank(maker);
        return desk.create{value: sell == HYPE ? sAmt + FEE : FEE}(sell, sAmt, buy, bAmt, who, 0, canSplit);
    }

    function test_tokenForHype_fullFill() public {
        uint256 id = _offer(address(a), 1000 ether, HYPE, 5 ether, address(0), false);
        assertEq(a.balanceOf(address(desk)), 1000 ether);
        assertEq(address(vault).balance, FEE);
        uint256 m0 = maker.balance;
        vm.prank(taker);
        desk.fill{value: 5 ether}(id, 1000 ether);
        assertEq(a.balanceOf(taker), 1000 ether);
        assertEq(maker.balance - m0, 5 ether);
        assertFalse(desk.isOpen(id));
        vm.prank(other);
        vm.expectRevert(OtcDesk.NotOpen.selector);
        desk.fill{value: 5 ether}(id, 1000 ether);
    }

    function test_hypeForToken_partialFills_roundUpForTheMaker() public {
        uint256 id = _offer(HYPE, 3 ether, address(b), 1000 ether, address(0), true);
        assertEq(address(desk).balance, 3 ether);
        uint256 q = desk.quote(id, 1 ether); // 333.33… rounded up
        assertEq(q, 333333333333333333334);
        uint256 t0 = taker.balance;
        vm.prank(taker);
        desk.fill(id, 1 ether);
        assertEq(taker.balance - t0, 1 ether);
        assertEq(b.balanceOf(maker), q);
        vm.prank(other);
        desk.fill(id, 2 ether);
        assertEq(b.balanceOf(maker), q + desk.quote(id, 0) + 666666666666666666667);
        assertEq(address(desk).balance, 0);
        assertGe(b.balanceOf(maker), 1000 ether); // never less than asked
    }

    function test_noPartialUnlessAllowed_andExactPayment() public {
        uint256 id = _offer(address(a), 100 ether, HYPE, 1 ether, address(0), false);
        vm.startPrank(taker);
        vm.expectRevert(OtcDesk.NoPartialFills.selector);
        desk.fill{value: 0.5 ether}(id, 50 ether);
        vm.expectRevert(abi.encodeWithSelector(OtcDesk.WrongValue.selector, 1 ether));
        desk.fill{value: 0.9 ether}(id, 100 ether);
        vm.expectRevert(OtcDesk.BadAmount.selector);
        desk.fill{value: 1 ether}(id, 101 ether);
        vm.stopPrank();
    }

    function test_privateOffer_onlyTheNamedTaker() public {
        uint256 id = _offer(address(a), 100 ether, address(b), 200 ether, taker, false);
        vm.prank(other);
        vm.expectRevert(OtcDesk.NotYourOffer.selector);
        desk.fill(id, 100 ether);
        vm.prank(taker);
        desk.fill(id, 100 ether);
        assertEq(b.balanceOf(maker), 200 ether);
        assertEq(a.balanceOf(taker), 100 ether);
    }

    function test_expiry_andCancelReturnsTheRest() public {
        vm.prank(maker);
        uint256 id = desk.create{value: FEE}(address(a), 100 ether, address(b), 100 ether, address(0), uint64(block.timestamp + 1 days), true);
        vm.prank(taker);
        desk.fill(id, 40 ether);
        vm.warp(block.timestamp + 1 days + 1);
        vm.prank(taker);
        vm.expectRevert(OtcDesk.Expired.selector);
        desk.fill(id, 10 ether);
        vm.prank(other);
        vm.expectRevert(OtcDesk.NotMaker.selector);
        desk.cancel(id);
        uint256 before = a.balanceOf(maker);
        vm.prank(maker);
        desk.cancel(id);
        assertEq(a.balanceOf(maker) - before, 60 ether);
        assertTrue(desk.getOffer(id).cancelled);
        assertEq(desk.getOffer(id).sellLeft, 60 ether); // kept as a record
        assertEq(a.balanceOf(address(desk)), 0);
        assertFalse(desk.isOpen(id));
        vm.prank(taker);
        vm.expectRevert(OtcDesk.NotOpen.selector);
        desk.fill(id, 10 ether);
        vm.prank(maker);
        vm.expectRevert(OtcDesk.NotOpen.selector);
        desk.cancel(id);
    }

    function test_createChecks() public {
        vm.startPrank(maker);
        vm.expectRevert(OtcDesk.BadOffer.selector);
        desk.create{value: FEE}(address(a), 1, address(a), 1, address(0), 0, false); // same asset
        vm.expectRevert(OtcDesk.BadOffer.selector);
        desk.create{value: FEE}(address(a), 0, address(b), 1, address(0), 0, false);
        vm.expectRevert(OtcDesk.BadOffer.selector);
        desk.create{value: FEE}(address(a), 1, address(b), 1, maker, 0, false); // to self
        vm.expectRevert(OtcDesk.BadOffer.selector);
        desk.create{value: FEE}(address(a), 1, address(b), 1, address(0), uint64(block.timestamp + 366 days), false);
        vm.expectRevert(abi.encodeWithSelector(OtcDesk.WrongValue.selector, 1 ether + FEE));
        desk.create{value: 1 ether}(HYPE, 1 ether, address(b), 1, address(0), 0, false);
        vm.stopPrank();
        assertEq(desk.offerCount(), 0);
    }

    function test_feeOnTransferTokens_refusedBothWays() public {
        TaxCoin tax = new TaxCoin();
        tax.transfer(maker, 1000 ether);
        tax.transfer(taker, 1000 ether);
        vm.startPrank(maker);
        tax.approve(address(desk), type(uint256).max);
        vm.expectRevert(OtcDesk.ShortTransfer.selector);
        desk.create{value: FEE}(address(tax), 100 ether, HYPE, 1 ether, address(0), 0, false);
        uint256 id = desk.create{value: FEE}(address(a), 100 ether, address(tax), 100 ether, address(0), 0, false);
        vm.stopPrank();
        vm.startPrank(taker);
        tax.approve(address(desk), type(uint256).max);
        vm.expectRevert(OtcDesk.ShortTransfer.selector);
        desk.fill(id, 100 ether);
        vm.stopPrank();
    }

    function test_feesAndOwner() public {
        _offer(address(a), 1 ether, HYPE, 1 ether, address(0), false);
        vault.withdraw();
        assertEq(treasury.balance, FEE);
        vm.expectRevert();
        desk.setFee(0);
        vm.prank(owner);
        vm.expectRevert(OtcDesk.InvalidConfig.selector);
        desk.setFee(1.1 ether);
        vm.prank(owner);
        desk.setFee(0);
        vm.prank(maker);
        desk.create(address(a), 1 ether, HYPE, 1 ether, address(0), 0, false);
        assertEq(desk.offersOf(maker).length, 2);
    }

    /// Whatever sequence of partial fills, the maker is paid at least the offer's price and the desk keeps nothing.
    function testFuzz_partialFills(uint96 sellAmt, uint96 buyAmt, uint8 parts) public {
        sellAmt = uint96(bound(sellAmt, 1e6, 1e24));
        buyAmt = uint96(bound(buyAmt, 1, 1e24));
        uint256 n = bound(parts, 1, 7);
        uint256 id = _offer(address(a), sellAmt, address(b), buyAmt, address(0), true);
        uint256 left = sellAmt;
        for (uint256 i; i < n && left > 0; ++i) {
            uint256 amt = i == n - 1 ? left : left / 2 + 1;
            vm.prank(taker);
            desk.fill(id, amt);
            left -= amt;
        }
        if (left > 0) {
            vm.prank(taker);
            desk.fill(id, left);
        }
        assertGe(b.balanceOf(maker), buyAmt);
        assertLe(b.balanceOf(maker), uint256(buyAmt) + n + 1);
        assertEq(a.balanceOf(address(desk)), 0);
        assertEq(a.balanceOf(taker), sellAmt);
    }
}
