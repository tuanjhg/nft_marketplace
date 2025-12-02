// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC721/IERC721.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/cryptography/EIP712.sol";
import "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import "../lib/CurrencyTransfer.sol";

/**
 * @title Offers
 * @dev Handle buy offers for NFTs with EIP-712 signatures
 */
contract Offers is ReentrancyGuard, Ownable, EIP712 {
    using ECDSA for bytes32;

    // ============ Structs ============

    struct Offer {
        uint256 offerId;
        address offeror;
        address nftContract;
        uint256 tokenId;
        address currency;
        uint256 amount;
        uint64 expirationTime;
        bool accepted;
        bool cancelled;
    }

    struct OfferParameters {
        address nftContract;
        uint256 tokenId;
        address currency;
        uint256 amount;
        uint64 expirationTime;
    }

    // EIP-712 typed data
    bytes32 public constant OFFER_TYPEHASH = keccak256(
        "Offer(address nftContract,uint256 tokenId,address currency,uint256 amount,uint64 expirationTime,uint256 nonce)"
    );

    // ============ State ============

    uint256 private _nextOfferId;
    
    /// @dev offerId => Offer
    mapping(uint256 => Offer) public offers;
    
    /// @dev offeror => nonce (for signature validation)
    mapping(address => uint256) public nonces;
    
    /// @dev Approved currencies
    mapping(address => bool) public approvedCurrencies;
    
    /// @dev Platform fee in basis points
    uint256 public platformFeeBps;
    
    /// @dev Platform fee recipient
    address public feeRecipient;

    // ============ Events ============

    event OfferCreated(
        uint256 indexed offerId,
        address indexed offeror,
        address indexed nftContract,
        uint256 tokenId,
        address currency,
        uint256 amount,
        uint64 expirationTime
    );

    event OfferAccepted(
        uint256 indexed offerId,
        address indexed seller,
        address indexed offeror,
        address nftContract,
        uint256 tokenId,
        address currency,
        uint256 amount
    );

    event OfferCancelled(uint256 indexed offerId);

    event CurrencyApprovalUpdated(address indexed currency, bool approved);

    // ============ Constructor ============

    constructor(
        address _feeRecipient,
        uint256 _platformFeeBps
    ) Ownable(msg.sender) EIP712("NFTOffers", "1") {
        feeRecipient = _feeRecipient;
        platformFeeBps = _platformFeeBps;
    }

    // ============ External Functions ============

    /**
     * @dev Create an offer for an NFT
     * Offeror must have approved this contract for the currency
     */
    function createOffer(
        OfferParameters calldata params
    ) external nonReentrant returns (uint256 offerId) {
        require(approvedCurrencies[params.currency], "Currency not approved");
        require(params.amount > 0, "Amount must be > 0");
        require(params.expirationTime > block.timestamp, "Already expired");

        // Verify offeror has sufficient balance and allowance
        require(
            CurrencyTransfer.balanceOf(params.currency, msg.sender) >= params.amount,
            "Insufficient balance"
        );
        require(
            CurrencyTransfer.allowanceOf(params.currency, msg.sender, address(this)) >= params.amount,
            "Insufficient allowance"
        );

        offerId = _nextOfferId++;
        
        offers[offerId] = Offer({
            offerId: offerId,
            offeror: msg.sender,
            nftContract: params.nftContract,
            tokenId: params.tokenId,
            currency: params.currency,
            amount: params.amount,
            expirationTime: params.expirationTime,
            accepted: false,
            cancelled: false
        });

        emit OfferCreated(
            offerId,
            msg.sender,
            params.nftContract,
            params.tokenId,
            params.currency,
            params.amount,
            params.expirationTime
        );
    }

    /**
     * @dev Accept an offer (NFT owner sells to offeror)
     */
    function acceptOffer(uint256 offerId) external nonReentrant {
        Offer storage offer = offers[offerId];
        require(!offer.accepted, "Already accepted");
        require(!offer.cancelled, "Offer cancelled");
        require(block.timestamp < offer.expirationTime, "Offer expired");

        // Verify caller owns the NFT
        IERC721 nft = IERC721(offer.nftContract);
        require(nft.ownerOf(offer.tokenId) == msg.sender, "Not NFT owner");
        require(
            nft.isApprovedForAll(msg.sender, address(this)) ||
            nft.getApproved(offer.tokenId) == address(this),
            "Not approved for transfer"
        );

        // Verify offeror still has funds
        require(
            CurrencyTransfer.balanceOf(offer.currency, offer.offeror) >= offer.amount,
            "Offeror insufficient balance"
        );
        require(
            CurrencyTransfer.allowanceOf(offer.currency, offer.offeror, address(this)) >= offer.amount,
            "Offeror insufficient allowance"
        );

        offer.accepted = true;

        // Calculate fees
        uint256 platformFee = (offer.amount * platformFeeBps) / 10000;
        uint256 sellerProceeds = offer.amount - platformFee;

        // Transfer payment from offeror to seller
        CurrencyTransfer.transferERC20(
            offer.currency,
            offer.offeror,
            msg.sender,
            sellerProceeds
        );

        // Transfer platform fee
        if (platformFee > 0) {
            CurrencyTransfer.transferERC20(
                offer.currency,
                offer.offeror,
                feeRecipient,
                platformFee
            );
        }

        // Transfer NFT to offeror
        nft.safeTransferFrom(msg.sender, offer.offeror, offer.tokenId);

        emit OfferAccepted(
            offerId,
            msg.sender,
            offer.offeror,
            offer.nftContract,
            offer.tokenId,
            offer.currency,
            offer.amount
        );
    }

    /**
     * @dev Cancel an offer
     */
    function cancelOffer(uint256 offerId) external nonReentrant {
        Offer storage offer = offers[offerId];
        require(!offer.accepted, "Already accepted");
        require(!offer.cancelled, "Already cancelled");
        require(offer.offeror == msg.sender, "Not offeror");

        offer.cancelled = true;

        emit OfferCancelled(offerId);
    }

    /**
     * @dev Accept an off-chain signed offer
     */
    function acceptSignedOffer(
        OfferParameters calldata params,
        bytes calldata signature,
        address offeror
    ) external nonReentrant {
        require(approvedCurrencies[params.currency], "Currency not approved");
        require(params.amount > 0, "Amount must be > 0");
        require(params.expirationTime > block.timestamp, "Offer expired");

        // Verify signature
        bytes32 structHash = keccak256(abi.encode(
            OFFER_TYPEHASH,
            params.nftContract,
            params.tokenId,
            params.currency,
            params.amount,
            params.expirationTime,
            nonces[offeror]
        ));
        bytes32 digest = _hashTypedDataV4(structHash);
        address signer = ECDSA.recover(digest, signature);
        require(signer == offeror, "Invalid signature");

        // Increment nonce
        nonces[offeror]++;

        // Verify caller owns the NFT
        IERC721 nft = IERC721(params.nftContract);
        require(nft.ownerOf(params.tokenId) == msg.sender, "Not NFT owner");
        require(
            nft.isApprovedForAll(msg.sender, address(this)) ||
            nft.getApproved(params.tokenId) == address(this),
            "Not approved for transfer"
        );

        // Calculate fees
        uint256 platformFee = (params.amount * platformFeeBps) / 10000;
        uint256 sellerProceeds = params.amount - platformFee;

        // Transfer payment
        CurrencyTransfer.transferERC20(
            params.currency,
            offeror,
            msg.sender,
            sellerProceeds
        );

        if (platformFee > 0) {
            CurrencyTransfer.transferERC20(
                params.currency,
                offeror,
                feeRecipient,
                platformFee
            );
        }

        // Transfer NFT
        nft.safeTransferFrom(msg.sender, offeror, params.tokenId);

        emit OfferAccepted(
            type(uint256).max, // Signed offer has no ID
            msg.sender,
            offeror,
            params.nftContract,
            params.tokenId,
            params.currency,
            params.amount
        );
    }

    // ============ View Functions ============

    function getOffer(uint256 offerId) external view returns (Offer memory) {
        return offers[offerId];
    }

    function isOfferValid(uint256 offerId) external view returns (bool) {
        Offer memory offer = offers[offerId];
        if (offer.accepted || offer.cancelled) return false;
        if (block.timestamp >= offer.expirationTime) return false;
        if (CurrencyTransfer.balanceOf(offer.currency, offer.offeror) < offer.amount) return false;
        if (CurrencyTransfer.allowanceOf(offer.currency, offer.offeror, address(this)) < offer.amount) return false;
        return true;
    }

    function totalOffers() external view returns (uint256) {
        return _nextOfferId;
    }

    function getNonce(address account) external view returns (uint256) {
        return nonces[account];
    }

    function DOMAIN_SEPARATOR() external view returns (bytes32) {
        return _domainSeparatorV4();
    }

    // ============ Admin Functions ============

    function setCurrencyApproval(address currency, bool approved) external onlyOwner {
        approvedCurrencies[currency] = approved;
        emit CurrencyApprovalUpdated(currency, approved);
    }

    function setPlatformFee(uint256 _platformFeeBps) external onlyOwner {
        require(_platformFeeBps <= 1000, "Fee too high");
        platformFeeBps = _platformFeeBps;
    }

    function setFeeRecipient(address _feeRecipient) external onlyOwner {
        require(_feeRecipient != address(0), "Invalid recipient");
        feeRecipient = _feeRecipient;
    }
}
