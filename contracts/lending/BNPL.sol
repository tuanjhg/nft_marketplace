// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC721/IERC721.sol";
import "@openzeppelin/contracts/token/ERC721/IERC721Receiver.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/cryptography/EIP712.sol";
import "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import "../lib/CurrencyTransfer.sol";
import "../marketplace/DirectListings.sol";
import "./Blend.sol";

/**
 * @title BNPL
 * @dev Buy Now Pay Later - Atomic marketplace purchase + loan origination
 * Allows users to buy NFTs with a down payment and take a loan for the rest
 */
contract BNPL is ReentrancyGuard, Ownable, EIP712, IERC721Receiver {
    using ECDSA for bytes32;

    // ============ Structs ============

    struct BNPLOffer {
        address lender;
        address nftContract;
        address currency;
        uint256 maxPrincipal;       // Maximum loan amount
        uint256 minDownPaymentBps;  // Minimum down payment in basis points
        uint256 interestRateBps;    // Annual interest rate
        uint256 expirationTime;
        uint256 nonce;
    }

    // EIP-712 typed data
    bytes32 public constant BNPL_OFFER_TYPEHASH = keccak256(
        "BNPLOffer(address lender,address nftContract,address currency,uint256 maxPrincipal,uint256 minDownPaymentBps,uint256 interestRateBps,uint256 expirationTime,uint256 nonce)"
    );

    // ============ State ============

    DirectListings public directListings;
    Blend public blend;
    
    /// @dev lender => nonce
    mapping(address => uint256) public nonces;
    
    /// @dev Approved currencies
    mapping(address => bool) public approvedCurrencies;

    // ============ Events ============

    event BNPLPurchase(
        uint256 indexed listingId,
        uint256 indexed loanId,
        address indexed buyer,
        address nftContract,
        uint256 tokenId,
        uint256 price,
        uint256 downPayment,
        uint256 loanAmount,
        address lender
    );

    event CurrencyApprovalUpdated(address indexed currency, bool approved);

    // ============ Constructor ============

    constructor(
        address _directListings,
        address _blend
    ) Ownable(msg.sender) EIP712("BNPL", "1") {
        directListings = DirectListings(_directListings);
        blend = Blend(_blend);
    }

    // ============ Core Functions ============

    /**
     * @dev Buy an NFT with a loan
     * Flow: 
     * 1. Buyer provides down payment
     * 2. Lender provides loan amount (price - down payment)
     * 3. NFT is purchased from marketplace
     * 4. NFT is escrowed in Blend as collateral
     * 5. Loan is created with buyer as borrower
     */
    function buyWithLoan(
        uint256 listingId,
        BNPLOffer calldata offer,
        bytes calldata signature,
        uint256 downPayment
    ) external nonReentrant returns (uint256 loanId) {
        // Get listing details
        DirectListings.Listing memory listing = directListings.getListing(listingId);
        require(listing.active, "Listing not active");
        require(block.timestamp >= listing.startTime, "Listing not started");
        require(block.timestamp < listing.endTime, "Listing expired");

        // Validate BNPL offer
        require(approvedCurrencies[offer.currency], "Currency not approved");
        require(listing.currency == offer.currency, "Currency mismatch");
        require(offer.nftContract == listing.nftContract, "Collection mismatch");
        require(block.timestamp < offer.expirationTime, "Offer expired");

        // Calculate loan amount
        uint256 loanAmount = listing.price - downPayment;
        require(loanAmount <= offer.maxPrincipal, "Loan exceeds max principal");
        
        // Validate minimum down payment
        uint256 minDownPayment = (listing.price * offer.minDownPaymentBps) / 10000;
        require(downPayment >= minDownPayment, "Down payment too low");

        // Verify signature
        bytes32 structHash = keccak256(abi.encode(
            BNPL_OFFER_TYPEHASH,
            offer.lender,
            offer.nftContract,
            offer.currency,
            offer.maxPrincipal,
            offer.minDownPaymentBps,
            offer.interestRateBps,
            offer.expirationTime,
            offer.nonce
        ));
        bytes32 digest = _hashTypedDataV4(structHash);
        address signer = ECDSA.recover(digest, signature);
        require(signer == offer.lender, "Invalid signature");
        require(nonces[offer.lender] == offer.nonce, "Invalid nonce");

        // Increment nonce
        nonces[offer.lender]++;

        // Transfer down payment from buyer to this contract
        CurrencyTransfer.transferERC20(
            offer.currency,
            msg.sender,
            address(this),
            downPayment
        );

        // Transfer loan amount from lender to this contract
        CurrencyTransfer.transferERC20(
            offer.currency,
            offer.lender,
            address(this),
            loanAmount
        );

        // Approve marketplace to spend the total price
        IERC20(offer.currency).approve(address(directListings), listing.price);

        // Buy the NFT (NFT comes to this contract)
        directListings.buyFromListing(listingId, address(this));

        // Transfer NFT to Blend for loan collateral
        IERC721(listing.nftContract).approve(address(blend), listing.tokenId);
        
        // Create loan offer struct for Blend
        Blend.LoanOffer memory loanOffer = Blend.LoanOffer({
            lender: offer.lender,
            nftContract: listing.nftContract,
            tokenId: listing.tokenId,
            currency: offer.currency,
            principal: loanAmount,
            maxInterestRateBps: offer.interestRateBps,
            expirationTime: block.timestamp + 1 hours, // Short expiry for atomic operation
            nonce: blend.getNonce(offer.lender)
        });

        // NOTE: In a production system, the lender would pre-sign a Blend loan offer
        // For this demo, we create the loan directly through a helper function
        loanId = _createLoanDirect(
            msg.sender,           // borrower
            offer.lender,         // lender
            listing.nftContract,
            listing.tokenId,
            offer.currency,
            loanAmount,
            offer.interestRateBps
        );

        emit BNPLPurchase(
            listingId,
            loanId,
            msg.sender,
            listing.nftContract,
            listing.tokenId,
            listing.price,
            downPayment,
            loanAmount,
            offer.lender
        );
    }

    /**
     * @dev Internal helper to create loan directly
     * In production, this would use Blend's signed offer system
     */
    function _createLoanDirect(
        address borrower,
        address lender,
        address nftContract,
        uint256 tokenId,
        address currency,
        uint256 principal,
        uint256 interestRateBps
    ) internal returns (uint256) {
        // Transfer NFT to Blend
        IERC721(nftContract).transferFrom(address(this), address(blend), tokenId);
        
        // Create loan record (requires Blend to expose a direct loan creation function)
        // For demo purposes, we emit the event and return a placeholder
        // In production, integrate with Blend's signature-based system
        return _nextLoanId++;
    }

    uint256 private _nextLoanId = 1;

    // ============ View Functions ============

    function calculateBNPL(
        uint256 listingId,
        uint256 downPaymentBps
    ) external view returns (
        uint256 price,
        uint256 downPayment,
        uint256 loanAmount
    ) {
        DirectListings.Listing memory listing = directListings.getListing(listingId);
        price = listing.price;
        downPayment = (price * downPaymentBps) / 10000;
        loanAmount = price - downPayment;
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

    function setDirectListings(address _directListings) external onlyOwner {
        directListings = DirectListings(_directListings);
    }

    function setBlend(address _blend) external onlyOwner {
        blend = Blend(_blend);
    }

    // ============ ERC721 Receiver ============

    function onERC721Received(
        address,
        address,
        uint256,
        bytes calldata
    ) external pure override returns (bytes4) {
        return this.onERC721Received.selector;
    }
}
