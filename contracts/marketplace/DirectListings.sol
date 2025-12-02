// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC721/IERC721.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "../lib/CurrencyTransfer.sol";

/**
 * @title DirectListings
 * @dev Fixed-price NFT listings with multi-currency support
 */
contract DirectListings is ReentrancyGuard, Ownable {
    using CurrencyTransfer for address;

    // ============ Structs ============

    struct Listing {
        uint256 listingId;
        address seller;
        address nftContract;
        uint256 tokenId;
        address currency;
        uint256 price;
        uint128 startTime;
        uint128 endTime;
        bool active;
    }

    struct ListingParameters {
        address nftContract;
        uint256 tokenId;
        address currency;
        uint256 price;
        uint128 startTime;
        uint128 endTime;
    }

    // ============ State ============

    uint256 private _nextListingId;
    
    /// @dev listingId => Listing
    mapping(uint256 => Listing) public listings;
    
    /// @dev nftContract => tokenId => listingId (for quick lookup)
    mapping(address => mapping(uint256 => uint256)) public nftToListing;
    
    /// @dev Approved currencies for trading
    mapping(address => bool) public approvedCurrencies;
    
    /// @dev Platform fee in basis points (e.g., 250 = 2.5%)
    uint256 public platformFeeBps;
    
    /// @dev Platform fee recipient
    address public feeRecipient;

    // ============ Events ============

    event ListingCreated(
        uint256 indexed listingId,
        address indexed seller,
        address indexed nftContract,
        uint256 tokenId,
        address currency,
        uint256 price,
        uint128 startTime,
        uint128 endTime
    );

    event ListingUpdated(
        uint256 indexed listingId,
        address currency,
        uint256 price,
        uint128 startTime,
        uint128 endTime
    );

    event ListingCancelled(uint256 indexed listingId);

    event Sale(
        uint256 indexed listingId,
        address indexed seller,
        address indexed buyer,
        address nftContract,
        uint256 tokenId,
        address currency,
        uint256 price
    );

    event CurrencyApprovalUpdated(address indexed currency, bool approved);

    // ============ Constructor ============

    constructor(
        address _feeRecipient,
        uint256 _platformFeeBps
    ) Ownable(msg.sender) {
        feeRecipient = _feeRecipient;
        platformFeeBps = _platformFeeBps;
    }

    // ============ External Functions ============

    /**
     * @dev Create a new listing
     */
    function createListing(
        ListingParameters calldata params
    ) external nonReentrant returns (uint256 listingId) {
        require(approvedCurrencies[params.currency], "Currency not approved");
        require(params.price > 0, "Price must be > 0");
        require(params.endTime > params.startTime, "Invalid time range");
        require(params.endTime > block.timestamp, "End time in past");

        // Verify ownership and approval
        IERC721 nft = IERC721(params.nftContract);
        require(nft.ownerOf(params.tokenId) == msg.sender, "Not NFT owner");
        require(
            nft.isApprovedForAll(msg.sender, address(this)) ||
            nft.getApproved(params.tokenId) == address(this),
            "Not approved for transfer"
        );

        listingId = _nextListingId++;
        
        listings[listingId] = Listing({
            listingId: listingId,
            seller: msg.sender,
            nftContract: params.nftContract,
            tokenId: params.tokenId,
            currency: params.currency,
            price: params.price,
            startTime: params.startTime,
            endTime: params.endTime,
            active: true
        });

        nftToListing[params.nftContract][params.tokenId] = listingId;

        emit ListingCreated(
            listingId,
            msg.sender,
            params.nftContract,
            params.tokenId,
            params.currency,
            params.price,
            params.startTime,
            params.endTime
        );
    }

    /**
     * @dev Update an existing listing
     */
    function updateListing(
        uint256 listingId,
        address currency,
        uint256 price,
        uint128 startTime,
        uint128 endTime
    ) external nonReentrant {
        Listing storage listing = listings[listingId];
        require(listing.active, "Listing not active");
        require(listing.seller == msg.sender, "Not seller");
        require(approvedCurrencies[currency], "Currency not approved");
        require(price > 0, "Price must be > 0");
        require(endTime > startTime, "Invalid time range");

        listing.currency = currency;
        listing.price = price;
        listing.startTime = startTime;
        listing.endTime = endTime;

        emit ListingUpdated(listingId, currency, price, startTime, endTime);
    }

    /**
     * @dev Cancel a listing
     */
    function cancelListing(uint256 listingId) external nonReentrant {
        Listing storage listing = listings[listingId];
        require(listing.active, "Listing not active");
        require(listing.seller == msg.sender, "Not seller");

        listing.active = false;
        delete nftToListing[listing.nftContract][listing.tokenId];

        emit ListingCancelled(listingId);
    }

    /**
     * @dev Buy an NFT from a listing
     */
    function buyFromListing(
        uint256 listingId,
        address buyer
    ) external payable nonReentrant {
        Listing storage listing = listings[listingId];
        require(listing.active, "Listing not active");
        require(block.timestamp >= listing.startTime, "Listing not started");
        require(block.timestamp < listing.endTime, "Listing expired");

        address actualBuyer = buyer == address(0) ? msg.sender : buyer;
        require(actualBuyer != listing.seller, "Cannot buy own listing");

        // Mark as inactive first (reentrancy protection)
        listing.active = false;
        delete nftToListing[listing.nftContract][listing.tokenId];

        // Calculate fees
        uint256 platformFee = (listing.price * platformFeeBps) / 10000;
        uint256 sellerProceeds = listing.price - platformFee;

        // Transfer payment
        if (listing.currency == CurrencyTransfer.NATIVE_TOKEN) {
            require(msg.value >= listing.price, "Insufficient payment");
            
            // Transfer to seller
            (bool successSeller, ) = listing.seller.call{value: sellerProceeds}("");
            require(successSeller, "Seller payment failed");
            
            // Transfer platform fee
            if (platformFee > 0) {
                (bool successFee, ) = feeRecipient.call{value: platformFee}("");
                require(successFee, "Fee payment failed");
            }
            
            // Refund excess
            if (msg.value > listing.price) {
                (bool successRefund, ) = msg.sender.call{value: msg.value - listing.price}("");
                require(successRefund, "Refund failed");
            }
        } else {
            // ERC20 payment
            CurrencyTransfer.transferERC20(
                listing.currency,
                msg.sender,
                listing.seller,
                sellerProceeds
            );
            
            if (platformFee > 0) {
                CurrencyTransfer.transferERC20(
                    listing.currency,
                    msg.sender,
                    feeRecipient,
                    platformFee
                );
            }
        }

        // Transfer NFT
        IERC721(listing.nftContract).safeTransferFrom(
            listing.seller,
            actualBuyer,
            listing.tokenId
        );

        emit Sale(
            listingId,
            listing.seller,
            actualBuyer,
            listing.nftContract,
            listing.tokenId,
            listing.currency,
            listing.price
        );
    }

    // ============ View Functions ============

    /**
     * @dev Get listing by ID
     */
    function getListing(uint256 listingId) external view returns (Listing memory) {
        return listings[listingId];
    }

    /**
     * @dev Check if a listing is valid for purchase
     */
    function isListingValid(uint256 listingId) external view returns (bool) {
        Listing memory listing = listings[listingId];
        if (!listing.active) return false;
        if (block.timestamp < listing.startTime) return false;
        if (block.timestamp >= listing.endTime) return false;
        
        // Check NFT ownership and approval
        IERC721 nft = IERC721(listing.nftContract);
        if (nft.ownerOf(listing.tokenId) != listing.seller) return false;
        if (!nft.isApprovedForAll(listing.seller, address(this)) &&
            nft.getApproved(listing.tokenId) != address(this)) return false;
        
        return true;
    }

    /**
     * @dev Get total listings created
     */
    function totalListings() external view returns (uint256) {
        return _nextListingId;
    }

    // ============ Admin Functions ============

    /**
     * @dev Set currency approval
     */
    function setCurrencyApproval(address currency, bool approved) external onlyOwner {
        approvedCurrencies[currency] = approved;
        emit CurrencyApprovalUpdated(currency, approved);
    }

    /**
     * @dev Set platform fee
     */
    function setPlatformFee(uint256 _platformFeeBps) external onlyOwner {
        require(_platformFeeBps <= 1000, "Fee too high"); // Max 10%
        platformFeeBps = _platformFeeBps;
    }

    /**
     * @dev Set fee recipient
     */
    function setFeeRecipient(address _feeRecipient) external onlyOwner {
        require(_feeRecipient != address(0), "Invalid recipient");
        feeRecipient = _feeRecipient;
    }
}
