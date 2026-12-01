// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Math} from "@openzeppelin/contracts/utils/math/Math.sol";
import {Ownable, Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/**
 * @title OtcDesk
 * @notice Peer-to-peer trades at a fixed price, with no pool and no slippage. A maker deposits what they sell (HYPE or
 *         a token) and names what they want for it. A taker fills the offer in one transaction: their payment goes
 *         straight to the maker and the deposit straight to them. Offers can be open to anyone or to one named wallet,
 *         can allow partial fills, and can expire. The maker can cancel at any time and get back whatever is unsold.
 *
 *         `address(0)` means native HYPE. Tokens that take a fee on transfer are refused (on either side), so both
 *         parties always get exactly the amounts in the offer. The price is fixed by the two totals; on a partial fill
 *         the taker's payment is rounded up, never in the taker's favour. A flat fee in HYPE per new offer goes to the
 *         fee vault; the owner can change it (at most `MAX_FEE`) and nothing else. Filling is free.
 */
contract OtcDesk is Ownable2Step, ReentrancyGuard {
    using SafeERC20 for IERC20;

    uint256 public constant MAX_FEE = 1 ether;
    uint256 public constant MAX_DURATION = 365 days;

    struct Offer {
        address maker;
        uint64 expiry;
        bool allowPartial;
        /// @notice The maker took the offer down (whatever was unsold went back to them).
        bool cancelled;
        address sell;
        address buy;
        /// @notice Only this wallet may fill (address(0) = anyone).
        address taker;
        uint256 sellTotal;
        uint256 buyTotal;
        /// @notice What hasn't been bought (kept as a record after a cancel, when it went back to the maker).
        uint256 sellLeft;
    }

    address payable public immutable feeVault;
    uint256 public fee;
    Offer[] private _offers;
    mapping(address maker => uint256[]) private _byMaker;

    event OfferCreated(uint256 indexed id, address indexed maker, address indexed sell, address buy, uint256 sellTotal, uint256 buyTotal, address taker, uint64 expiry, bool allowPartial);
    event Filled(uint256 indexed id, address indexed taker, uint256 sold, uint256 paid, uint256 sellLeft);
    event Cancelled(uint256 indexed id, uint256 returned);
    event FeeSet(uint256 fee);

    error InvalidConfig();
    error BadOffer();
    error WrongValue(uint256 expected);
    error NotMaker();
    error NotOpen();
    error Expired();
    error NotYourOffer();
    error NoPartialFills();
    error BadAmount();
    error ShortTransfer();
    error TransferFailed();

    constructor(address owner_, address payable feeVault_, uint256 fee_) Ownable(owner_) {
        if (feeVault_ == address(0) || fee_ > MAX_FEE) revert InvalidConfig();
        feeVault = feeVault_;
        fee = fee_;
        emit FeeSet(fee_);
    }

    // ------------------------------------------------------------------ maker

    /**
     * @notice Posts an offer to sell `sellAmount` of `sell` for `buyAmount` of `buy`. For HYPE send `sellAmount` plus
     *         the fee; for a token, approve `sellAmount` first and send only the fee. `expiry` 0 means it never
     *         expires; otherwise at most a year away. `taker` limits who can fill it (address(0) = anyone).
     */
    function create(address sell, uint256 sellAmount, address buy, uint256 buyAmount, address taker, uint64 expiry, bool allowPartial)
        external
        payable
        nonReentrant
        returns (uint256 id)
    {
        if (sell == buy || sellAmount == 0 || buyAmount == 0 || taker == msg.sender) revert BadOffer();
        if (expiry != 0 && (expiry <= block.timestamp || expiry > block.timestamp + MAX_DURATION)) revert BadOffer();
        uint256 expected = sell == address(0) ? sellAmount + fee : fee;
        if (msg.value != expected) revert WrongValue(expected);
        if (sell != address(0)) {
            uint256 before = IERC20(sell).balanceOf(address(this));
            IERC20(sell).safeTransferFrom(msg.sender, address(this), sellAmount);
            if (IERC20(sell).balanceOf(address(this)) - before != sellAmount) revert ShortTransfer();
        }
        id = _offers.length;
        _offers.push(
            Offer({
                maker: msg.sender,
                expiry: expiry,
                allowPartial: allowPartial,
                cancelled: false,
                sell: sell,
                buy: buy,
                taker: taker,
                sellTotal: sellAmount,
                buyTotal: buyAmount,
                sellLeft: sellAmount
            })
        );
        _byMaker[msg.sender].push(id);
        if (fee != 0) _sendHype(feeVault, fee);
        emit OfferCreated(id, msg.sender, sell, buy, sellAmount, buyAmount, taker, expiry, allowPartial);
    }

    /// @notice Takes the offer down and returns whatever is unsold to the maker. Works after expiry too.
    function cancel(uint256 id) external nonReentrant {
        Offer storage o = _offers[id];
        if (msg.sender != o.maker) revert NotMaker();
        uint256 left = o.sellLeft;
        if (left == 0 || o.cancelled) revert NotOpen();
        o.cancelled = true;
        _send(o.sell, o.maker, left);
        emit Cancelled(id, left);
    }

    // ------------------------------------------------------------------ taker

    /**
     * @notice Buys `amount` of what the offer sells (all of what's left unless partial fills are allowed). Pay with
     *         HYPE by sending exactly `quote(id, amount)`, or approve that much of the token.
     */
    function fill(uint256 id, uint256 amount) external payable nonReentrant {
        Offer storage o = _offers[id];
        uint256 left = o.sellLeft;
        if (left == 0 || o.cancelled) revert NotOpen();
        if (o.expiry != 0 && block.timestamp > o.expiry) revert Expired();
        if (o.taker != address(0) && msg.sender != o.taker) revert NotYourOffer();
        if (amount == 0 || amount > left) revert BadAmount();
        if (amount != left && !o.allowPartial) revert NoPartialFills();

        uint256 pay = _quote(o, amount);
        o.sellLeft = left - amount;

        if (o.buy == address(0)) {
            if (msg.value != pay) revert WrongValue(pay);
            _sendHype(o.maker, pay);
        } else {
            if (msg.value != 0) revert WrongValue(0);
            uint256 before = IERC20(o.buy).balanceOf(o.maker);
            IERC20(o.buy).safeTransferFrom(msg.sender, o.maker, pay);
            if (IERC20(o.buy).balanceOf(o.maker) - before != pay) revert ShortTransfer();
        }
        _send(o.sell, msg.sender, amount);
        emit Filled(id, msg.sender, amount, pay, o.sellLeft);
    }

    // ------------------------------------------------------------------ views

    /// @notice What a taker pays for `amount` of the offer's sell asset (rounded up).
    function quote(uint256 id, uint256 amount) external view returns (uint256) {
        return _quote(_offers[id], amount);
    }

    function offerCount() external view returns (uint256) {
        return _offers.length;
    }

    function getOffer(uint256 id) external view returns (Offer memory) {
        return _offers[id];
    }

    function offersOf(address maker) external view returns (uint256[] memory) {
        return _byMaker[maker];
    }

    /// @notice Whether the offer can be filled right now (by someone).
    function isOpen(uint256 id) external view returns (bool) {
        Offer storage o = _offers[id];
        return o.sellLeft != 0 && !o.cancelled && (o.expiry == 0 || block.timestamp <= o.expiry);
    }

    // ------------------------------------------------------------------ owner

    function setFee(uint256 f) external onlyOwner {
        if (f > MAX_FEE) revert InvalidConfig();
        fee = f;
        emit FeeSet(f);
    }

    // ------------------------------------------------------------------ internal

    function _quote(Offer storage o, uint256 amount) private view returns (uint256) {
        return Math.mulDiv(amount, o.buyTotal, o.sellTotal, Math.Rounding.Ceil);
    }

    function _send(address asset, address to, uint256 amount) private {
        if (asset == address(0)) _sendHype(to, amount);
        else IERC20(asset).safeTransfer(to, amount);
    }

    function _sendHype(address to, uint256 amount) private {
        (bool ok,) = to.call{value: amount}("");
        if (!ok) revert TransferFailed();
    }
}
