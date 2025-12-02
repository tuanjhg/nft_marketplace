// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC721/IERC721.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "../lib/CurrencyTransfer.sol";
import "../tokens/RentableNFT.sol";

/**
 * @title RentalMarketplace
 * @dev NFT rental marketplace with per-block billing and collateral system
 * Uses ERC-4907 for separating user (renter) from owner
 */
contract RentalMarketplace is ReentrancyGuard, Ownable {

    // ============ Structs ============

    struct RentalListing {
        uint256 listingId;
        address owner;
        address nftContract;
        uint256 tokenId;
        address currency;
        uint256 pricePerBlock;
        uint256 collateralRequired;
        uint64 minBlocks;
        uint64 maxBlocks;
        bool active;
    }

    struct ActiveRental {
        uint256 rentalId;
        uint256 listingId;
        address renter;
        address owner;
        address nftContract;
        uint256 tokenId;
        address currency;
        uint256 pricePerBlock;
        uint256 startBlock;
        uint256 maxBlocks;
        uint256 collateralDeposited;
        uint256 rentWithdrawn;  // Amount of rent already withdrawn by owner
        bool active;
    }

    // ============ State ============

    uint256 private _nextListingId;
    uint256 private _nextRentalId;
    
    /// @dev listingId => RentalListing
    mapping(uint256 => RentalListing) public listings;
    
    /// @dev rentalId => ActiveRental
    mapping(uint256 => ActiveRental) public rentals;
    
    /// @dev nftContract => tokenId => listingId
    mapping(address => mapping(uint256 => uint256)) public nftToListing;
    
    /// @dev nftContract => tokenId => rentalId
    mapping(address => mapping(uint256 => uint256)) public nftToRental;
    
    /// @dev Approved currencies
    mapping(address => bool) public approvedCurrencies;
    
    /// @dev Platform fee in basis points
    uint256 public platformFeeBps;
    
    /// @dev Platform fee recipient
    address public feeRecipient;

    // ============ Events ============

    event RentalListingCreated(
        uint256 indexed listingId,
        address indexed owner,
        address indexed nftContract,
        uint256 tokenId,
        address currency,
        uint256 pricePerBlock,
        uint256 collateralRequired,
        uint64 minBlocks,
        uint64 maxBlocks
    );

    event RentalListingCancelled(uint256 indexed listingId);

    event RentalStarted(
        uint256 indexed rentalId,
        uint256 indexed listingId,
        address indexed renter,
        address owner,
        address nftContract,
        uint256 tokenId,
        uint256 startBlock,
        uint256 maxBlocks,
        uint256 collateralDeposited
    );

    event RentWithdrawn(
        uint256 indexed rentalId,
        address indexed owner,
        uint256 amount,
        uint256 blocksCharged
    );

    event RentalEnded(
        uint256 indexed rentalId,
        address indexed renter,
        uint256 collateralRefunded,
        uint256 totalRentPaid
    );

    event RentalLiquidated(
        uint256 indexed rentalId,
        address indexed owner,
        uint256 collateralSeized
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

    // ============ Listing Functions ============

    /**
     * @dev List an ERC-4907 NFT for rent
     */
    function listForRent(
        address nftContract,
        uint256 tokenId,
        address currency,
        uint256 pricePerBlock,
        uint256 collateralRequired,
        uint64 minBlocks,
        uint64 maxBlocks
    ) external nonReentrant returns (uint256 listingId) {
        require(approvedCurrencies[currency], "Currency not approved");
        require(pricePerBlock > 0, "Price must be > 0");
        require(maxBlocks >= minBlocks, "Invalid block range");
        require(minBlocks > 0, "Min blocks must be > 0");

        // Verify ownership and that it's a rentable NFT
        RentableNFT nft = RentableNFT(nftContract);
        require(nft.ownerOf(tokenId) == msg.sender, "Not NFT owner");
        require(
            nft.isApprovedForAll(msg.sender, address(this)) ||
            nft.getApproved(tokenId) == address(this),
            "Not approved for transfer"
        );

        // Check no active rental
        require(nftToRental[nftContract][tokenId] == 0, "NFT already rented");

        listingId = _nextListingId++;
        
        listings[listingId] = RentalListing({
            listingId: listingId,
            owner: msg.sender,
            nftContract: nftContract,
            tokenId: tokenId,
            currency: currency,
            pricePerBlock: pricePerBlock,
            collateralRequired: collateralRequired,
            minBlocks: minBlocks,
            maxBlocks: maxBlocks,
            active: true
        });

        nftToListing[nftContract][tokenId] = listingId;

        emit RentalListingCreated(
            listingId,
            msg.sender,
            nftContract,
            tokenId,
            currency,
            pricePerBlock,
            collateralRequired,
            minBlocks,
            maxBlocks
        );
    }

    /**
     * @dev Cancel a rental listing
     */
    function cancelListing(uint256 listingId) external nonReentrant {
        RentalListing storage listing = listings[listingId];
        require(listing.active, "Listing not active");
        require(listing.owner == msg.sender, "Not owner");
        require(nftToRental[listing.nftContract][listing.tokenId] == 0, "NFT currently rented");

        listing.active = false;
        delete nftToListing[listing.nftContract][listing.tokenId];

        emit RentalListingCancelled(listingId);
    }

    // ============ Rental Functions ============

    /**
     * @dev Rent an NFT
     * Renter deposits collateral, owner keeps NFT but renter gets "user" role
     */
    function rent(
        uint256 listingId,
        uint64 numBlocks
    ) external nonReentrant returns (uint256 rentalId) {
        RentalListing storage listing = listings[listingId];
        require(listing.active, "Listing not active");
        require(numBlocks >= listing.minBlocks, "Below min blocks");
        require(numBlocks <= listing.maxBlocks, "Exceeds max blocks");

        // Verify owner still owns the NFT
        RentableNFT nft = RentableNFT(listing.nftContract);
        require(nft.ownerOf(listing.tokenId) == listing.owner, "Owner changed");

        // Check no active rental
        require(nftToRental[listing.nftContract][listing.tokenId] == 0, "Already rented");

        // Calculate required collateral (covers max rent + security deposit)
        uint256 maxRent = listing.pricePerBlock * numBlocks;
        uint256 totalCollateral = maxRent + listing.collateralRequired;

        rentalId = ++_nextRentalId; // Start from 1 so 0 means no rental

        rentals[rentalId] = ActiveRental({
            rentalId: rentalId,
            listingId: listingId,
            renter: msg.sender,
            owner: listing.owner,
            nftContract: listing.nftContract,
            tokenId: listing.tokenId,
            currency: listing.currency,
            pricePerBlock: listing.pricePerBlock,
            startBlock: block.number,
            maxBlocks: numBlocks,
            collateralDeposited: totalCollateral,
            rentWithdrawn: 0,
            active: true
        });

        nftToRental[listing.nftContract][listing.tokenId] = rentalId;

        // Deactivate listing during rental
        listing.active = false;

        // Transfer collateral from renter
        CurrencyTransfer.transferERC20(
            listing.currency,
            msg.sender,
            address(this),
            totalCollateral
        );

        // Set renter as "user" of the NFT (ERC-4907)
        uint64 expiresTimestamp = uint64(block.timestamp + (numBlocks * 12)); // Assume 12s blocks
        nft.setUser(listing.tokenId, msg.sender, expiresTimestamp);

        emit RentalStarted(
            rentalId,
            listingId,
            msg.sender,
            listing.owner,
            listing.nftContract,
            listing.tokenId,
            block.number,
            numBlocks,
            totalCollateral
        );
    }

    /**
     * @dev Owner withdraws accrued rent from renter's collateral
     */
    function withdrawAccruedRent(uint256 rentalId) external nonReentrant {
        ActiveRental storage rental = rentals[rentalId];
        require(rental.active, "Rental not active");
        require(rental.owner == msg.sender, "Not owner");

        // Calculate accrued rent
        uint256 blocksElapsed = block.number - rental.startBlock;
        if (blocksElapsed > rental.maxBlocks) {
            blocksElapsed = rental.maxBlocks;
        }

        uint256 totalAccruedRent = blocksElapsed * rental.pricePerBlock;
        uint256 withdrawable = totalAccruedRent - rental.rentWithdrawn;

        require(withdrawable > 0, "Nothing to withdraw");

        // Update withdrawn amount
        rental.rentWithdrawn += withdrawable;

        // Calculate platform fee
        uint256 platformFee = (withdrawable * platformFeeBps) / 10000;
        uint256 ownerProceeds = withdrawable - platformFee;

        // Transfer to owner
        CurrencyTransfer.transferERC20(
            rental.currency,
            address(this),
            rental.owner,
            ownerProceeds
        );

        // Transfer platform fee
        if (platformFee > 0) {
            CurrencyTransfer.transferERC20(
                rental.currency,
                address(this),
                feeRecipient,
                platformFee
            );
        }

        emit RentWithdrawn(rentalId, msg.sender, withdrawable, blocksElapsed);
    }

    /**
     * @dev End a rental (renter or owner can call)
     * Renter gets back unused collateral
     */
    function endRental(uint256 rentalId) external nonReentrant {
        ActiveRental storage rental = rentals[rentalId];
        require(rental.active, "Rental not active");
        require(
            rental.renter == msg.sender || rental.owner == msg.sender,
            "Not renter or owner"
        );

        // Calculate final rent owed
        uint256 blocksElapsed = block.number - rental.startBlock;
        if (blocksElapsed > rental.maxBlocks) {
            blocksElapsed = rental.maxBlocks;
        }

        uint256 totalRentOwed = blocksElapsed * rental.pricePerBlock;
        uint256 remainingRent = totalRentOwed - rental.rentWithdrawn;

        // Calculate refund
        uint256 collateralRefund = rental.collateralDeposited - totalRentOwed;

        // Mark as inactive
        rental.active = false;
        delete nftToRental[rental.nftContract][rental.tokenId];

        // Re-activate listing
        RentalListing storage listing = listings[rental.listingId];
        listing.active = true;
        nftToListing[listing.nftContract][listing.tokenId] = listing.listingId;

        // Clear user role
        RentableNFT nft = RentableNFT(rental.nftContract);
        // Only owner can clear user, check if still owns it
        if (nft.ownerOf(rental.tokenId) == rental.owner) {
            try nft.setUser(rental.tokenId, address(0), 0) {} catch {}
        }

        // Pay remaining rent to owner (minus platform fee)
        if (remainingRent > 0) {
            uint256 platformFee = (remainingRent * platformFeeBps) / 10000;
            uint256 ownerProceeds = remainingRent - platformFee;

            CurrencyTransfer.transferERC20(
                rental.currency,
                address(this),
                rental.owner,
                ownerProceeds
            );

            if (platformFee > 0) {
                CurrencyTransfer.transferERC20(
                    rental.currency,
                    address(this),
                    feeRecipient,
                    platformFee
                );
            }
        }

        // Refund collateral to renter
        if (collateralRefund > 0) {
            CurrencyTransfer.transferERC20(
                rental.currency,
                address(this),
                rental.renter,
                collateralRefund
            );
        }

        emit RentalEnded(rentalId, rental.renter, collateralRefund, totalRentOwed);
    }

    /**
     * @dev Liquidate a rental when collateral is depleted
     * Can be called by anyone after maxBlocks have passed
     */
    function liquidateRental(uint256 rentalId) external nonReentrant {
        ActiveRental storage rental = rentals[rentalId];
        require(rental.active, "Rental not active");

        uint256 blocksElapsed = block.number - rental.startBlock;
        require(blocksElapsed >= rental.maxBlocks, "Rental not expired");

        // Calculate total rent (capped at max)
        uint256 totalRentOwed = rental.maxBlocks * rental.pricePerBlock;
        uint256 remainingRent = totalRentOwed - rental.rentWithdrawn;

        // All remaining collateral goes to owner
        uint256 remainingCollateral = rental.collateralDeposited - rental.rentWithdrawn;

        // Mark as inactive
        rental.active = false;
        delete nftToRental[rental.nftContract][rental.tokenId];

        // Re-activate listing
        RentalListing storage listing = listings[rental.listingId];
        listing.active = true;
        nftToListing[listing.nftContract][listing.tokenId] = listing.listingId;

        // Clear user role
        RentableNFT nft = RentableNFT(rental.nftContract);
        if (nft.ownerOf(rental.tokenId) == rental.owner) {
            try nft.setUser(rental.tokenId, address(0), 0) {} catch {}
        }

        // Transfer remaining collateral to owner (minus platform fee on rent portion)
        if (remainingCollateral > 0) {
            uint256 platformFee = (remainingRent * platformFeeBps) / 10000;
            uint256 ownerProceeds = remainingCollateral - platformFee;

            CurrencyTransfer.transferERC20(
                rental.currency,
                address(this),
                rental.owner,
                ownerProceeds
            );

            if (platformFee > 0) {
                CurrencyTransfer.transferERC20(
                    rental.currency,
                    address(this),
                    feeRecipient,
                    platformFee
                );
            }
        }

        emit RentalLiquidated(rentalId, rental.owner, remainingCollateral);
    }

    // ============ View Functions ============

    function getListing(uint256 listingId) external view returns (RentalListing memory) {
        return listings[listingId];
    }

    function getRental(uint256 rentalId) external view returns (ActiveRental memory) {
        return rentals[rentalId];
    }

    /**
     * @dev Get rental status including collateral health
     */
    function getRentalStatus(uint256 rentalId) external view returns (
        bool isActive,
        uint256 blocksElapsed,
        uint256 blocksRemaining,
        uint256 totalRentAccrued,
        uint256 rentWithdrawn,
        uint256 collateralRemaining,
        bool canLiquidate
    ) {
        ActiveRental memory rental = rentals[rentalId];
        isActive = rental.active;
        
        if (isActive) {
            blocksElapsed = block.number - rental.startBlock;
            if (blocksElapsed > rental.maxBlocks) {
                blocksElapsed = rental.maxBlocks;
                blocksRemaining = 0;
            } else {
                blocksRemaining = rental.maxBlocks - blocksElapsed;
            }
            
            totalRentAccrued = blocksElapsed * rental.pricePerBlock;
            rentWithdrawn = rental.rentWithdrawn;
            collateralRemaining = rental.collateralDeposited - totalRentAccrued;
            canLiquidate = blocksElapsed >= rental.maxBlocks;
        }
    }

    /**
     * @dev Calculate required collateral for a rental
     */
    function calculateCollateral(
        uint256 listingId,
        uint64 numBlocks
    ) external view returns (uint256 totalCollateral, uint256 maxRent, uint256 securityDeposit) {
        RentalListing memory listing = listings[listingId];
        maxRent = listing.pricePerBlock * numBlocks;
        securityDeposit = listing.collateralRequired;
        totalCollateral = maxRent + securityDeposit;
    }

    function totalListings() external view returns (uint256) {
        return _nextListingId;
    }

    function totalRentals() external view returns (uint256) {
        return _nextRentalId;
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
