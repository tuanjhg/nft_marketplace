// Contract ABIs (simplified for frontend use)

export const ERC20_ABI = [
  'function name() view returns (string)',
  'function symbol() view returns (string)',
  'function decimals() view returns (uint8)',
  'function balanceOf(address) view returns (uint256)',
  'function allowance(address owner, address spender) view returns (uint256)',
  'function approve(address spender, uint256 amount) returns (bool)',
  'function transfer(address to, uint256 amount) returns (bool)',
  'event Transfer(address indexed from, address indexed to, uint256 value)',
  'event Approval(address indexed owner, address indexed spender, uint256 value)',
] as const;

export const ERC721_ABI = [
  'function name() view returns (string)',
  'function symbol() view returns (string)',
  'function tokenURI(uint256 tokenId) view returns (string)',
  'function ownerOf(uint256 tokenId) view returns (address)',
  'function balanceOf(address owner) view returns (uint256)',
  'function getApproved(uint256 tokenId) view returns (address)',
  'function isApprovedForAll(address owner, address operator) view returns (bool)',
  'function approve(address to, uint256 tokenId)',
  'function setApprovalForAll(address operator, bool approved)',
  'function transferFrom(address from, address to, uint256 tokenId)',
  'function safeTransferFrom(address from, address to, uint256 tokenId)',
  'event Transfer(address indexed from, address indexed to, uint256 indexed tokenId)',
  'event Approval(address indexed owner, address indexed approved, uint256 indexed tokenId)',
  'event ApprovalForAll(address indexed owner, address indexed operator, bool approved)',
] as const;

export const NFT721_ABI = [
  ...ERC721_ABI,
  'function safeMint(address to, string memory uri) returns (uint256)',
  'function batchMint(address to, string[] memory uris) returns (uint256[])',
  'function totalMinted() view returns (uint256)',
  'event NFTMinted(address indexed to, uint256 indexed tokenId, string uri)',
] as const;

export const RENTABLE_NFT_ABI = [
  ...NFT721_ABI,
  'function setUser(uint256 tokenId, address user, uint64 expires)',
  'function userOf(uint256 tokenId) view returns (address)',
  'function userExpires(uint256 tokenId) view returns (uint256)',
  'function getUserInfo(uint256 tokenId) view returns (address user, uint64 expires)',
  'function hasActiveUser(uint256 tokenId) view returns (bool)',
  'event UpdateUser(uint256 indexed tokenId, address indexed user, uint64 expires)',
] as const;

export const DIRECT_LISTINGS_ABI = [
  'function createListing((address nftContract, uint256 tokenId, address currency, uint256 price, uint128 startTime, uint128 endTime) params) returns (uint256 listingId)',
  'function updateListing(uint256 listingId, address currency, uint256 price, uint128 startTime, uint128 endTime)',
  'function cancelListing(uint256 listingId)',
  'function buyFromListing(uint256 listingId, address buyer) payable',
  'function getListing(uint256 listingId) view returns ((uint256 listingId, address seller, address nftContract, uint256 tokenId, address currency, uint256 price, uint128 startTime, uint128 endTime, bool active))',
  'function isListingValid(uint256 listingId) view returns (bool)',
  'function totalListings() view returns (uint256)',
  'function approvedCurrencies(address) view returns (bool)',
  'function platformFeeBps() view returns (uint256)',
  'event ListingCreated(uint256 indexed listingId, address indexed seller, address indexed nftContract, uint256 tokenId, address currency, uint256 price, uint128 startTime, uint128 endTime)',
  'event ListingCancelled(uint256 indexed listingId)',
  'event Sale(uint256 indexed listingId, address indexed seller, address indexed buyer, address nftContract, uint256 tokenId, address currency, uint256 price)',
] as const;

export const ENGLISH_AUCTIONS_ABI = [
  'function createAuction((address nftContract, uint256 tokenId, address currency, uint256 minimumBidAmount, uint256 buyoutBidAmount, uint64 startTime, uint64 endTime, uint64 timeBufferInSeconds, uint64 bidBufferBps) params) returns (uint256 auctionId)',
  'function bidInAuction(uint256 auctionId, uint256 bidAmount) payable',
  'function collectAuctionTokens(uint256 auctionId)',
  'function collectAuctionPayout(uint256 auctionId)',
  'function cancelAuction(uint256 auctionId)',
  'function getAuction(uint256 auctionId) view returns ((uint256 auctionId, address seller, address nftContract, uint256 tokenId, address currency, uint256 minimumBidAmount, uint256 buyoutBidAmount, uint64 startTime, uint64 endTime, uint64 timeBufferInSeconds, uint64 bidBufferBps, address highestBidder, uint256 highestBid, bool settled))',
  'function isAuctionActive(uint256 auctionId) view returns (bool)',
  'function getMinimumNextBid(uint256 auctionId) view returns (uint256)',
  'event AuctionCreated(uint256 indexed auctionId, address indexed seller, address indexed nftContract, uint256 tokenId, address currency, uint256 minimumBidAmount, uint256 buyoutBidAmount, uint64 startTime, uint64 endTime)',
  'event NewBid(uint256 indexed auctionId, address indexed bidder, uint256 bidAmount, uint64 newEndTime)',
  'event AuctionClosed(uint256 indexed auctionId, address indexed winner, uint256 winningBid)',
] as const;

export const BLEND_ABI = [
  'function originateLoan((address lender, address nftContract, uint256 tokenId, address currency, uint256 principal, uint256 maxInterestRateBps, uint256 expirationTime, uint256 nonce) offer, bytes signature, uint256 tokenId) returns (uint256 loanId)',
  'function repayLoan(uint256 loanId)',
  'function startRefinanceAuction(uint256 loanId)',
  'function refinance(uint256 loanId, uint256 newInterestRateBps)',
  'function seizeCollateral(uint256 loanId)',
  'function calculateOwed(uint256 loanId) view returns (uint256 principal, uint256 interest)',
  'function getCurrentAuctionRate(uint256 loanId) view returns (uint256)',
  'function getLoan(uint256 loanId) view returns ((uint256 loanId, address borrower, address lender, address nftContract, uint256 tokenId, address currency, uint256 principal, uint256 interestRateBps, uint256 startTime, uint256 auctionStartTime, uint8 state))',
  'function getLoanHealth(uint256 loanId) view returns (bool isActive, bool inAuction, uint256 auctionTimeRemaining, uint256 currentOwed, uint256 currentAuctionRate)',
  'function AUCTION_DURATION() view returns (uint256)',
  'function getNonce(address account) view returns (uint256)',
  'function DOMAIN_SEPARATOR() view returns (bytes32)',
  'event LoanOriginated(uint256 indexed loanId, address indexed borrower, address indexed lender, address nftContract, uint256 tokenId, address currency, uint256 principal, uint256 interestRateBps)',
  'event LoanRepaid(uint256 indexed loanId, address indexed borrower, uint256 principal, uint256 interest, uint256 totalRepaid)',
  'event RefinanceAuctionStarted(uint256 indexed loanId, address indexed lender, uint256 auctionStartTime)',
  'event LoanRefinanced(uint256 indexed loanId, address indexed oldLender, address indexed newLender, uint256 newInterestRateBps)',
  'event CollateralSeized(uint256 indexed loanId, address indexed lender, address nftContract, uint256 tokenId)',
] as const;

export const RENTAL_MARKETPLACE_ABI = [
  'function listForRent(address nftContract, uint256 tokenId, address currency, uint256 pricePerBlock, uint256 collateralRequired, uint64 minBlocks, uint64 maxBlocks) returns (uint256 listingId)',
  'function cancelListing(uint256 listingId)',
  'function rent(uint256 listingId, uint64 numBlocks) returns (uint256 rentalId)',
  'function withdrawAccruedRent(uint256 rentalId)',
  'function endRental(uint256 rentalId)',
  'function liquidateRental(uint256 rentalId)',
  'function getListing(uint256 listingId) view returns ((uint256 listingId, address owner, address nftContract, uint256 tokenId, address currency, uint256 pricePerBlock, uint256 collateralRequired, uint64 minBlocks, uint64 maxBlocks, bool active))',
  'function getRental(uint256 rentalId) view returns ((uint256 rentalId, uint256 listingId, address renter, address owner, address nftContract, uint256 tokenId, address currency, uint256 pricePerBlock, uint256 startBlock, uint256 maxBlocks, uint256 collateralDeposited, uint256 rentWithdrawn, bool active))',
  'function getRentalStatus(uint256 rentalId) view returns (bool isActive, uint256 blocksElapsed, uint256 blocksRemaining, uint256 totalRentAccrued, uint256 rentWithdrawn, uint256 collateralRemaining, bool canLiquidate)',
  'function calculateCollateral(uint256 listingId, uint64 numBlocks) view returns (uint256 totalCollateral, uint256 maxRent, uint256 securityDeposit)',
  'event RentalListingCreated(uint256 indexed listingId, address indexed owner, address indexed nftContract, uint256 tokenId, address currency, uint256 pricePerBlock, uint256 collateralRequired, uint64 minBlocks, uint64 maxBlocks)',
  'event RentalStarted(uint256 indexed rentalId, uint256 indexed listingId, address indexed renter, address owner, address nftContract, uint256 tokenId, uint256 startBlock, uint256 maxBlocks, uint256 collateralDeposited)',
  'event RentalEnded(uint256 indexed rentalId, address indexed renter, uint256 collateralRefunded, uint256 totalRentPaid)',
] as const;

export const MOCK_TOKEN_ABI = [
  ...ERC20_ABI,
  'function mint(address to, uint256 amount)',
] as const;

// Combined Marketplace ABI (used by MarketplaceV3 router)
export const MARKETPLACE_ABI = [
  // DirectListings functions
  'function createListing((address assetContract, uint256 tokenId, address currency, uint256 pricePerToken, uint128 startTimestamp, uint128 endTimestamp) params) returns (uint256 listingId)',
  'function updateListing(uint256 listingId, (address assetContract, uint256 tokenId, address currency, uint256 pricePerToken, uint128 startTimestamp, uint128 endTimestamp) params)',
  'function cancelDirectListing(uint256 listingId)',
  'function buyFromListing(uint256 listingId, address buyFor) payable',
  // EnglishAuctions functions  
  'function createAuction((address assetContract, uint256 tokenId, address currency, uint256 minimumBidAmount, uint256 buyoutBidAmount, uint64 startTimestamp, uint64 endTimestamp) params) returns (uint256 auctionId)',
  'function bidInAuction(uint256 auctionId, uint256 bidAmount) payable',
  'function collectAuctionPayout(uint256 auctionId)',
  'function collectAuctionTokens(uint256 auctionId)',
  'function cancelAuction(uint256 auctionId)',
  // View functions
  'function getListing(uint256 listingId) view returns ((uint256 listingId, address listingCreator, address assetContract, uint256 tokenId, address currency, uint256 pricePerToken, uint128 startTimestamp, uint128 endTimestamp, bool status))',
  'function getAuction(uint256 auctionId) view returns ((uint256 auctionId, address auctionCreator, address assetContract, uint256 tokenId, address currency, uint256 minimumBidAmount, uint256 buyoutBidAmount, uint64 startTimestamp, uint64 endTimestamp, address highestBidder, uint256 highestBid, bool status))',
  // Events
  'event NewListing(address indexed listingCreator, uint256 indexed listingId, address indexed assetContract, (uint256 listingId, address listingCreator, address assetContract, uint256 tokenId, address currency, uint256 pricePerToken, uint128 startTimestamp, uint128 endTimestamp, bool status) listing)',
  'event NewSale(address indexed listingCreator, uint256 indexed listingId, address indexed assetContract, uint256 tokenId, address buyer, uint256 totalPricePaid)',
  'event NewAuction(address indexed auctionCreator, uint256 indexed auctionId, address indexed assetContract)',
  'event NewBid(uint256 indexed auctionId, address indexed bidder, uint256 bidAmount)',
  'event AuctionClosed(uint256 indexed auctionId, address indexed closer, bool cancelled, address auctionCreator, address winningBidder)',
] as const;

export const BNPL_ABI = [
  'function buyWithLoan(uint256 listingId, uint256 downPayment, uint256 interestRateBps) returns (uint256 loanId)',
  'function calculateBNPL(uint256 listingId, uint256 downPayment) view returns (uint256 totalPrice, uint256 loanAmount, uint256 minDownPayment)',
  'event BNPLPurchase(uint256 indexed loanId, uint256 indexed listingId, address indexed buyer, uint256 totalPrice, uint256 downPayment, uint256 loanAmount)',
] as const;
