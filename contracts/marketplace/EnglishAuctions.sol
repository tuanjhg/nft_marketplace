// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC721/IERC721.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "../lib/CurrencyTransfer.sol";

/**
 * @title EnglishAuctions
 * @dev English auction system for NFTs with time buffer and bid increment
 */
contract EnglishAuctions is ReentrancyGuard, Ownable {
    using CurrencyTransfer for address;

    // ============ Structs ============

    struct Auction {
        uint256 auctionId;
        address seller;
        address nftContract;
        uint256 tokenId;
        address currency;
        uint256 minimumBidAmount;
        uint256 buyoutBidAmount;
        uint64 startTime;
        uint64 endTime;
        uint64 timeBufferInSeconds;
        uint64 bidBufferBps;
        address highestBidder;
        uint256 highestBid;
        bool settled;
    }

    struct AuctionParameters {
        address nftContract;
        uint256 tokenId;
        address currency;
        uint256 minimumBidAmount;
        uint256 buyoutBidAmount;
        uint64 startTime;
        uint64 endTime;
        uint64 timeBufferInSeconds;
        uint64 bidBufferBps;
    }

    // ============ State ============

    uint256 private _nextAuctionId;
    
    /// @dev auctionId => Auction
    mapping(uint256 => Auction) public auctions;
    
    /// @dev nftContract => tokenId => auctionId
    mapping(address => mapping(uint256 => uint256)) public nftToAuction;
    
    /// @dev Approved currencies for bidding
    mapping(address => bool) public approvedCurrencies;
    
    /// @dev Platform fee in basis points
    uint256 public platformFeeBps;
    
    /// @dev Platform fee recipient
    address public feeRecipient;

    // ============ Events ============

    event AuctionCreated(
        uint256 indexed auctionId,
        address indexed seller,
        address indexed nftContract,
        uint256 tokenId,
        address currency,
        uint256 minimumBidAmount,
        uint256 buyoutBidAmount,
        uint64 startTime,
        uint64 endTime
    );

    event NewBid(
        uint256 indexed auctionId,
        address indexed bidder,
        uint256 bidAmount,
        uint64 newEndTime
    );

    event AuctionClosed(
        uint256 indexed auctionId,
        address indexed winner,
        uint256 winningBid
    );

    event AuctionCancelled(uint256 indexed auctionId);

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
     * @dev Create a new auction - NFT is escrowed
     */
    function createAuction(
        AuctionParameters calldata params
    ) external nonReentrant returns (uint256 auctionId) {
        require(approvedCurrencies[params.currency], "Currency not approved");
        require(params.minimumBidAmount > 0, "Min bid must be > 0");
        require(params.buyoutBidAmount == 0 || params.buyoutBidAmount > params.minimumBidAmount, "Invalid buyout");
        require(params.endTime > params.startTime, "Invalid time range");
        require(params.endTime > block.timestamp, "End time in past");
        require(params.timeBufferInSeconds > 0, "Invalid time buffer");
        require(params.bidBufferBps > 0 && params.bidBufferBps <= 5000, "Invalid bid buffer");

        // Verify ownership
        IERC721 nft = IERC721(params.nftContract);
        require(nft.ownerOf(params.tokenId) == msg.sender, "Not NFT owner");

        // Escrow NFT
        nft.transferFrom(msg.sender, address(this), params.tokenId);

        auctionId = _nextAuctionId++;
        
        auctions[auctionId] = Auction({
            auctionId: auctionId,
            seller: msg.sender,
            nftContract: params.nftContract,
            tokenId: params.tokenId,
            currency: params.currency,
            minimumBidAmount: params.minimumBidAmount,
            buyoutBidAmount: params.buyoutBidAmount,
            startTime: params.startTime,
            endTime: params.endTime,
            timeBufferInSeconds: params.timeBufferInSeconds,
            bidBufferBps: params.bidBufferBps,
            highestBidder: address(0),
            highestBid: 0,
            settled: false
        });

        nftToAuction[params.nftContract][params.tokenId] = auctionId;

        emit AuctionCreated(
            auctionId,
            msg.sender,
            params.nftContract,
            params.tokenId,
            params.currency,
            params.minimumBidAmount,
            params.buyoutBidAmount,
            params.startTime,
            params.endTime
        );
    }

    /**
     * @dev Place a bid on an auction
     */
    function bidInAuction(
        uint256 auctionId,
        uint256 bidAmount
    ) external payable nonReentrant {
        Auction storage auction = auctions[auctionId];
        require(!auction.settled, "Auction settled");
        require(block.timestamp >= auction.startTime, "Auction not started");
        require(block.timestamp < auction.endTime, "Auction ended");

        // Validate bid amount
        uint256 minNextBid;
        if (auction.highestBid == 0) {
            minNextBid = auction.minimumBidAmount;
        } else {
            minNextBid = auction.highestBid + (auction.highestBid * auction.bidBufferBps) / 10000;
        }
        require(bidAmount >= minNextBid, "Bid too low");

        // Handle currency transfer
        if (auction.currency == CurrencyTransfer.NATIVE_TOKEN) {
            require(msg.value >= bidAmount, "Insufficient payment");
            
            // Refund previous bidder
            if (auction.highestBidder != address(0)) {
                (bool success, ) = auction.highestBidder.call{value: auction.highestBid}("");
                require(success, "Refund failed");
            }
            
            // Refund excess
            if (msg.value > bidAmount) {
                (bool success, ) = msg.sender.call{value: msg.value - bidAmount}("");
                require(success, "Excess refund failed");
            }
        } else {
            // Refund previous bidder
            if (auction.highestBidder != address(0)) {
                CurrencyTransfer.transferERC20(
                    auction.currency,
                    address(this),
                    auction.highestBidder,
                    auction.highestBid
                );
            }
            
            // Collect new bid
            CurrencyTransfer.transferERC20(
                auction.currency,
                msg.sender,
                address(this),
                bidAmount
            );
        }

        // Update auction state
        auction.highestBidder = msg.sender;
        auction.highestBid = bidAmount;

        // Extend auction if within time buffer
        uint64 newEndTime = auction.endTime;
        if (auction.endTime - block.timestamp < auction.timeBufferInSeconds) {
            newEndTime = uint64(block.timestamp) + auction.timeBufferInSeconds;
            auction.endTime = newEndTime;
        }

        emit NewBid(auctionId, msg.sender, bidAmount, newEndTime);

        // Check for buyout
        if (auction.buyoutBidAmount > 0 && bidAmount >= auction.buyoutBidAmount) {
            _settleAuction(auctionId);
        }
    }

    /**
     * @dev Collect auction tokens (winner collects NFT)
     */
    function collectAuctionTokens(uint256 auctionId) external nonReentrant {
        Auction storage auction = auctions[auctionId];
        require(!auction.settled, "Already settled");
        require(block.timestamp >= auction.endTime, "Auction not ended");
        require(auction.highestBidder != address(0), "No bids");

        _settleAuction(auctionId);
    }

    /**
     * @dev Collect auction payout (seller collects payment)
     * Note: Combined with collectAuctionTokens for simplicity
     */
    function collectAuctionPayout(uint256 auctionId) external nonReentrant {
        Auction storage auction = auctions[auctionId];
        require(!auction.settled, "Already settled");
        require(block.timestamp >= auction.endTime, "Auction not ended");
        require(auction.highestBidder != address(0), "No bids");
        require(msg.sender == auction.seller, "Not seller");

        _settleAuction(auctionId);
    }

    /**
     * @dev Cancel auction (only if no bids)
     */
    function cancelAuction(uint256 auctionId) external nonReentrant {
        Auction storage auction = auctions[auctionId];
        require(!auction.settled, "Already settled");
        require(auction.seller == msg.sender, "Not seller");
        require(auction.highestBidder == address(0), "Has bids");

        auction.settled = true;
        delete nftToAuction[auction.nftContract][auction.tokenId];

        // Return NFT to seller
        IERC721(auction.nftContract).transferFrom(
            address(this),
            auction.seller,
            auction.tokenId
        );

        emit AuctionCancelled(auctionId);
    }

    // ============ Internal Functions ============

    function _settleAuction(uint256 auctionId) internal {
        Auction storage auction = auctions[auctionId];
        auction.settled = true;
        delete nftToAuction[auction.nftContract][auction.tokenId];

        // Calculate fees
        uint256 platformFee = (auction.highestBid * platformFeeBps) / 10000;
        uint256 sellerProceeds = auction.highestBid - platformFee;

        // Transfer payment to seller
        if (auction.currency == CurrencyTransfer.NATIVE_TOKEN) {
            (bool successSeller, ) = auction.seller.call{value: sellerProceeds}("");
            require(successSeller, "Seller payment failed");
            
            if (platformFee > 0) {
                (bool successFee, ) = feeRecipient.call{value: platformFee}("");
                require(successFee, "Fee payment failed");
            }
        } else {
            CurrencyTransfer.transferERC20(
                auction.currency,
                address(this),
                auction.seller,
                sellerProceeds
            );
            
            if (platformFee > 0) {
                CurrencyTransfer.transferERC20(
                    auction.currency,
                    address(this),
                    feeRecipient,
                    platformFee
                );
            }
        }

        // Transfer NFT to winner
        IERC721(auction.nftContract).transferFrom(
            address(this),
            auction.highestBidder,
            auction.tokenId
        );

        emit AuctionClosed(auctionId, auction.highestBidder, auction.highestBid);
    }

    // ============ View Functions ============

    function getAuction(uint256 auctionId) external view returns (Auction memory) {
        return auctions[auctionId];
    }

    function isAuctionActive(uint256 auctionId) external view returns (bool) {
        Auction memory auction = auctions[auctionId];
        return !auction.settled && 
               block.timestamp >= auction.startTime && 
               block.timestamp < auction.endTime;
    }

    function getMinimumNextBid(uint256 auctionId) external view returns (uint256) {
        Auction memory auction = auctions[auctionId];
        if (auction.highestBid == 0) {
            return auction.minimumBidAmount;
        }
        return auction.highestBid + (auction.highestBid * auction.bidBufferBps) / 10000;
    }

    function totalAuctions() external view returns (uint256) {
        return _nextAuctionId;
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

    // Required for receiving NFTs
    function onERC721Received(
        address,
        address,
        uint256,
        bytes calldata
    ) external pure returns (bytes4) {
        return this.onERC721Received.selector;
    }
}
