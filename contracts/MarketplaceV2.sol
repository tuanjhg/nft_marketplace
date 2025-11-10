// SPDX-License-Identifier: MIT
pragma solidity ^0.8.4;

import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "./NFT.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";
import "@openzeppelin/contracts/utils/Counters.sol";

/**
 * @title MarketplaceV2
 * @dev Enhanced marketplace with ERC-20 listing fees and lazy minting support
 * 
 * New features:
 * - Support for ERC-20 tokens as listing fee payment
 * - Lazy minting: NFT is minted at the time of listing (not before)
 * - Backward compatible with native currency (MATIC) payments
 */
contract MarketplaceV2 is ReentrancyGuard {
    using Counters for Counters.Counter;
    using SafeERC20 for IERC20;

    Counters.Counter private _marketItemIds;
    Counters.Counter private _tokensSold;
    Counters.Counter private _tokensCanceled;

    address payable private owner;
    address private nftContract;

    // Listing fee configuration
    uint256 private listingFeeNative = 0.045 ether; // Fee in native currency (MATIC)
    
    // ERC-20 token configuration for listing fees
    address public listingFeeToken; // Address of ERC-20 token for fees (address(0) means native only)
    uint256 public listingFeeTokenAmount; // Amount of ERC-20 tokens required

    mapping(uint256 => MarketItem) private marketItemIdToMarketItem;

    struct MarketItem {
        uint256 marketItemId;
        address nftContractAddress;
        uint256 tokenId;
        address payable creator;
        address payable seller;
        address payable owner;
        uint256 price;
        bool sold;
        bool canceled;
        bool isLazyMinted; // True if this item was lazy minted
    }

    event MarketItemCreated(
        uint256 indexed marketItemId,
        address indexed nftContract,
        uint256 indexed tokenId,
        address creator,
        address seller,
        address owner,
        uint256 price,
        bool sold,
        bool canceled,
        bool isLazyMinted
    );

    event ListingFeeTokenUpdated(
        address indexed tokenAddress,
        uint256 amount
    );

    event LazyMinted(
        uint256 indexed marketItemId,
        uint256 indexed tokenId,
        address indexed creator,
        string tokenURI
    );

    constructor(address _nftContract) {
        owner = payable(msg.sender);
        nftContract = _nftContract;
    }

    /**
     * @dev Set or update the ERC-20 token used for listing fees
     * @param tokenAddress Address of ERC-20 token (address(0) to disable ERC-20 fees)
     * @param amount Amount of tokens required for listing fee
     */
    function setListingFeeToken(address tokenAddress, uint256 amount) external {
        require(msg.sender == owner, "Only owner can set listing fee token");
        listingFeeToken = tokenAddress;
        listingFeeTokenAmount = amount;
        emit ListingFeeTokenUpdated(tokenAddress, amount);
    }

    /**
     * @dev Update the native currency listing fee
     */
    function setListingFeeNative(uint256 fee) external {
        require(msg.sender == owner, "Only owner can set listing fee");
        listingFeeNative = fee;
    }

    function getListingFee() public view returns (uint256) {
        return listingFeeNative;
    }

    function getListingFeeToken() public view returns (address, uint256) {
        return (listingFeeToken, listingFeeTokenAmount);
    }

    /**
     * @dev Lazy mint and create market item in one transaction
     * The NFT is minted at listing time, saving gas for creators
     * @param tokenURI Metadata URI for the NFT
     * @param price Listing price in wei
     * @param payWithToken If true, pay listing fee with ERC-20 token; if false, use native currency
     */
    function lazyMintAndList(
        string memory tokenURI,
        uint256 price,
        bool payWithToken
    ) public payable nonReentrant returns (uint256) {
        require(price > 0, "Price must be at least 1 wei");
        
        // Collect listing fee
        if (payWithToken) {
            require(listingFeeToken != address(0), "ERC-20 listing fee not configured");
            IERC20(listingFeeToken).safeTransferFrom(msg.sender, owner, listingFeeTokenAmount);
        } else {
            require(msg.value == listingFeeNative, "Incorrect listing fee");
            payable(owner).transfer(msg.value);
        }

        // Mint the NFT
        uint256 tokenId = NFT(nftContract).mintToken(tokenURI);
        
        // Transfer NFT from creator to marketplace
        IERC721(nftContract).transferFrom(msg.sender, address(this), tokenId);

        // Create market item
        _marketItemIds.increment();
        uint256 marketItemId = _marketItemIds.current();

        marketItemIdToMarketItem[marketItemId] = MarketItem(
            marketItemId,
            nftContract,
            tokenId,
            payable(msg.sender),
            payable(msg.sender),
            payable(address(0)),
            price,
            false,
            false,
            true // isLazyMinted = true
        );

        emit LazyMinted(marketItemId, tokenId, msg.sender, tokenURI);
        emit MarketItemCreated(
            marketItemId,
            nftContract,
            tokenId,
            payable(msg.sender),
            payable(msg.sender),
            payable(address(0)),
            price,
            false,
            false,
            true
        );

        return marketItemId;
    }

    /**
     * @dev Creates a market item listing (traditional flow - NFT already minted)
     * @param nftContractAddress Address of the NFT contract
     * @param tokenId Token ID of the already-minted NFT
     * @param price Listing price in wei
     * @param payWithToken If true, pay listing fee with ERC-20; if false, use native currency
     */
    function createMarketItem(
        address nftContractAddress,
        uint256 tokenId,
        uint256 price,
        bool payWithToken
    ) public payable nonReentrant returns (uint256) {
        require(price > 0, "Price must be at least 1 wei");
        
        // Collect listing fee
        if (payWithToken) {
            require(listingFeeToken != address(0), "ERC-20 listing fee not configured");
            IERC20(listingFeeToken).safeTransferFrom(msg.sender, owner, listingFeeTokenAmount);
        } else {
            require(msg.value == listingFeeNative, "Incorrect listing fee");
            payable(owner).transfer(msg.value);
        }

        _marketItemIds.increment();
        uint256 marketItemId = _marketItemIds.current();

        address creator = NFT(nftContractAddress).getTokenCreatorById(tokenId);

        marketItemIdToMarketItem[marketItemId] = MarketItem(
            marketItemId,
            nftContractAddress,
            tokenId,
            payable(creator),
            payable(msg.sender),
            payable(address(0)),
            price,
            false,
            false,
            false // isLazyMinted = false
        );

        IERC721(nftContractAddress).transferFrom(msg.sender, address(this), tokenId);

        emit MarketItemCreated(
            marketItemId,
            nftContractAddress,
            tokenId,
            payable(creator),
            payable(msg.sender),
            payable(address(0)),
            price,
            false,
            false,
            false
        );

        return marketItemId;
    }

    /**
     * @dev Cancel a market item
     */
    function cancelMarketItem(address nftContractAddress, uint256 marketItemId) public payable nonReentrant {
        uint256 tokenId = marketItemIdToMarketItem[marketItemId].tokenId;
        require(tokenId > 0, "Market item has to exist");
        require(marketItemIdToMarketItem[marketItemId].seller == msg.sender, "You are not the seller");

        IERC721(nftContractAddress).transferFrom(address(this), msg.sender, tokenId);

        marketItemIdToMarketItem[marketItemId].owner = payable(msg.sender);
        marketItemIdToMarketItem[marketItemId].canceled = true;

        _tokensCanceled.increment();
    }

    /**
     * @dev Get Latest Market Item by the token id
     */
    function getLatestMarketItemByTokenId(uint256 tokenId) public view returns (MarketItem memory, bool) {
        uint256 itemsCount = _marketItemIds.current();

        for (uint256 i = itemsCount; i > 0; i--) {
            MarketItem memory item = marketItemIdToMarketItem[i];
            if (item.tokenId != tokenId) continue;
            return (item, true);
        }

        MarketItem memory emptyMarketItem;
        return (emptyMarketItem, false);
    }

    /**
     * @dev Creates a market sale by transfering msg.sender money to the seller and NFT token from the
     * marketplace to the msg.sender.
     */
    function createMarketSale(address nftContractAddress, uint256 marketItemId) public payable nonReentrant {
        uint256 price = marketItemIdToMarketItem[marketItemId].price;
        uint256 tokenId = marketItemIdToMarketItem[marketItemId].tokenId;
        require(msg.value == price, "Please submit the asking price");

        marketItemIdToMarketItem[marketItemId].owner = payable(msg.sender);
        marketItemIdToMarketItem[marketItemId].sold = true;

        marketItemIdToMarketItem[marketItemId].seller.transfer(msg.value);
        IERC721(nftContractAddress).transferFrom(address(this), msg.sender, tokenId);

        _tokensSold.increment();
    }

    /**
     * @dev Fetch non sold and non canceled market items
     */
    function fetchAvailableMarketItems() public view returns (MarketItem[] memory) {
        uint256 itemsCount = _marketItemIds.current();
        uint256 soldItemsCount = _tokensSold.current();
        uint256 canceledItemsCount = _tokensCanceled.current();
        uint256 availableItemsCount = itemsCount - soldItemsCount - canceledItemsCount;
        MarketItem[] memory marketItems = new MarketItem[](availableItemsCount);

        uint256 currentIndex = 0;
        for (uint256 i = 0; i < itemsCount; i++) {
            MarketItem memory item = marketItemIdToMarketItem[i + 1];
            if (item.owner != address(0)) continue;
            marketItems[currentIndex] = item;
            currentIndex += 1;
        }

        return marketItems;
    }

    /**
     * @dev Compare strings
     */
    function compareStrings(string memory a, string memory b) private pure returns (bool) {
        return (keccak256(abi.encodePacked((a))) == keccak256(abi.encodePacked((b))));
    }

    /**
     * @dev Get market item address by property
     */
    function getMarketItemAddressByProperty(MarketItem memory item, string memory property)
        private
        pure
        returns (address)
    {
        require(
            compareStrings(property, "seller") || compareStrings(property, "owner"),
            "Parameter must be 'seller' or 'owner'"
        );

        return compareStrings(property, "seller") ? item.seller : item.owner;
    }

    /**
     * @dev Fetch market items that are being listed by the msg.sender
     */
    function fetchSellingMarketItems() public view returns (MarketItem[] memory) {
        return fetchMarketItemsByAddressProperty("seller");
    }

    /**
     * @dev Fetch market items that are owned by the msg.sender
     */
    function fetchOwnedMarketItems() public view returns (MarketItem[] memory) {
        return fetchMarketItemsByAddressProperty("owner");
    }

    /**
     * @dev Fetch market items by address property
     */
    function fetchMarketItemsByAddressProperty(string memory _addressProperty)
        public
        view
        returns (MarketItem[] memory)
    {
        require(
            compareStrings(_addressProperty, "seller") || compareStrings(_addressProperty, "owner"),
            "Parameter must be 'seller' or 'owner'"
        );
        uint256 totalItemsCount = _marketItemIds.current();
        uint256 itemCount = 0;
        uint256 currentIndex = 0;

        for (uint256 i = 0; i < totalItemsCount; i++) {
            MarketItem storage item = marketItemIdToMarketItem[i + 1];
            address addressPropertyValue = getMarketItemAddressByProperty(item, _addressProperty);
            if (addressPropertyValue != msg.sender) continue;
            itemCount += 1;
        }

        MarketItem[] memory items = new MarketItem[](itemCount);

        for (uint256 i = 0; i < totalItemsCount; i++) {
            MarketItem storage item = marketItemIdToMarketItem[i + 1];
            address addressPropertyValue = getMarketItemAddressByProperty(item, _addressProperty);
            if (addressPropertyValue != msg.sender) continue;
            items[currentIndex] = item;
            currentIndex += 1;
        }

        return items;
    }
}
