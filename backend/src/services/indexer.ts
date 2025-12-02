import { ethers } from 'ethers';
import { config } from '../config';
import { db, Listing, Auction, Loan, Rental, RentalListing, Offer, NFT } from './db';

// ABIs (minimal for event parsing)
const DirectListingsABI = [
  "event ListingCreated(uint256 indexed listingId, address indexed seller, address indexed nftContract, uint256 tokenId, address currency, uint256 price, uint128 startTime, uint128 endTime)",
  "event ListingUpdated(uint256 indexed listingId, address currency, uint256 price, uint128 startTime, uint128 endTime)",
  "event ListingCancelled(uint256 indexed listingId)",
  "event Sale(uint256 indexed listingId, address indexed seller, address indexed buyer, address nftContract, uint256 tokenId, address currency, uint256 price)",
];

const EnglishAuctionsABI = [
  "event AuctionCreated(uint256 indexed auctionId, address indexed seller, address indexed nftContract, uint256 tokenId, address currency, uint256 minimumBidAmount, uint256 buyoutBidAmount, uint64 startTime, uint64 endTime)",
  "event NewBid(uint256 indexed auctionId, address indexed bidder, uint256 bidAmount, uint64 newEndTime)",
  "event AuctionClosed(uint256 indexed auctionId, address indexed winner, uint256 winningBid)",
  "event AuctionCancelled(uint256 indexed auctionId)",
];

const OffersABI = [
  "event OfferCreated(uint256 indexed offerId, address indexed offeror, address indexed nftContract, uint256 tokenId, address currency, uint256 amount, uint64 expirationTime)",
  "event OfferAccepted(uint256 indexed offerId, address indexed seller, address indexed offeror, address nftContract, uint256 tokenId, address currency, uint256 amount)",
  "event OfferCancelled(uint256 indexed offerId)",
];

const BlendABI = [
  "event LoanOriginated(uint256 indexed loanId, address indexed borrower, address indexed lender, address nftContract, uint256 tokenId, address currency, uint256 principal, uint256 interestRateBps)",
  "event LoanRepaid(uint256 indexed loanId, address indexed borrower, uint256 principal, uint256 interest, uint256 totalRepaid)",
  "event RefinanceAuctionStarted(uint256 indexed loanId, address indexed lender, uint256 auctionStartTime)",
  "event LoanRefinanced(uint256 indexed loanId, address indexed oldLender, address indexed newLender, uint256 newInterestRateBps)",
  "event CollateralSeized(uint256 indexed loanId, address indexed lender, address nftContract, uint256 tokenId)",
];

const RentalMarketplaceABI = [
  "event RentalListingCreated(uint256 indexed listingId, address indexed owner, address indexed nftContract, uint256 tokenId, address currency, uint256 pricePerBlock, uint256 collateralRequired, uint64 minBlocks, uint64 maxBlocks)",
  "event RentalListingCancelled(uint256 indexed listingId)",
  "event RentalStarted(uint256 indexed rentalId, uint256 indexed listingId, address indexed renter, address owner, address nftContract, uint256 tokenId, uint256 startBlock, uint256 maxBlocks, uint256 collateralDeposited)",
  "event RentWithdrawn(uint256 indexed rentalId, address indexed owner, uint256 amount, uint256 blocksCharged)",
  "event RentalEnded(uint256 indexed rentalId, address indexed renter, uint256 collateralRefunded, uint256 totalRentPaid)",
  "event RentalLiquidated(uint256 indexed rentalId, address indexed owner, uint256 collateralSeized)",
];

const NFT721ABI = [
  "event Transfer(address indexed from, address indexed to, uint256 indexed tokenId)",
  "event NFTMinted(address indexed to, uint256 indexed tokenId, string uri)",
  "function tokenURI(uint256 tokenId) view returns (string)",
  "function ownerOf(uint256 tokenId) view returns (address)",
];

const RentableNFTABI = [
  ...NFT721ABI,
  "event UpdateUser(uint256 indexed tokenId, address indexed user, uint64 expires)",
  "function userOf(uint256 tokenId) view returns (address)",
  "function userExpires(uint256 tokenId) view returns (uint256)",
];

export class IndexerService {
  private provider: ethers.JsonRpcProvider;
  private contracts: {
    directListings?: ethers.Contract;
    englishAuctions?: ethers.Contract;
    offers?: ethers.Contract;
    blend?: ethers.Contract;
    rentalMarketplace?: ethers.Contract;
    nft721?: ethers.Contract;
    rentableNFT?: ethers.Contract;
  } = {};
  private isRunning: boolean = false;
  private pollInterval: NodeJS.Timeout | null = null;

  constructor() {
    this.provider = new ethers.JsonRpcProvider(config.rpcUrl);
  }

  /**
   * Initialize contracts with addresses
   */
  initialize(addresses: {
    directListings?: string;
    englishAuctions?: string;
    offers?: string;
    blend?: string;
    rentalMarketplace?: string;
    nft721?: string;
    rentableNFT?: string;
  }): void {
    if (addresses.directListings) {
      this.contracts.directListings = new ethers.Contract(
        addresses.directListings,
        DirectListingsABI,
        this.provider
      );
    }
    if (addresses.englishAuctions) {
      this.contracts.englishAuctions = new ethers.Contract(
        addresses.englishAuctions,
        EnglishAuctionsABI,
        this.provider
      );
    }
    if (addresses.offers) {
      this.contracts.offers = new ethers.Contract(
        addresses.offers,
        OffersABI,
        this.provider
      );
    }
    if (addresses.blend) {
      this.contracts.blend = new ethers.Contract(
        addresses.blend,
        BlendABI,
        this.provider
      );
    }
    if (addresses.rentalMarketplace) {
      this.contracts.rentalMarketplace = new ethers.Contract(
        addresses.rentalMarketplace,
        RentalMarketplaceABI,
        this.provider
      );
    }
    if (addresses.nft721) {
      this.contracts.nft721 = new ethers.Contract(
        addresses.nft721,
        NFT721ABI,
        this.provider
      );
    }
    if (addresses.rentableNFT) {
      this.contracts.rentableNFT = new ethers.Contract(
        addresses.rentableNFT,
        RentableNFTABI,
        this.provider
      );
    }

    console.log('Indexer initialized with contracts');
  }

  /**
   * Start polling for events
   */
  start(): void {
    if (this.isRunning) return;
    this.isRunning = true;

    console.log('Starting indexer...');
    this.poll();
    this.pollInterval = setInterval(() => this.poll(), config.indexer.pollInterval);
  }

  /**
   * Stop polling
   */
  stop(): void {
    if (this.pollInterval) {
      clearInterval(this.pollInterval);
      this.pollInterval = null;
    }
    this.isRunning = false;
    console.log('Indexer stopped');
  }

  /**
   * Poll for new events
   */
  private async poll(): Promise<void> {
    try {
      const currentBlock = await this.provider.getBlockNumber();
      const fromBlock = db.getLastProcessedBlock() + 1;

      if (fromBlock > currentBlock) return;

      console.log(`Indexing blocks ${fromBlock} to ${currentBlock}`);

      // Process events from each contract
      await Promise.all([
        this.processDirectListingsEvents(fromBlock, currentBlock),
        this.processEnglishAuctionsEvents(fromBlock, currentBlock),
        this.processOffersEvents(fromBlock, currentBlock),
        this.processBlendEvents(fromBlock, currentBlock),
        this.processRentalMarketplaceEvents(fromBlock, currentBlock),
        this.processNFTEvents(fromBlock, currentBlock),
      ]);

      db.setLastProcessedBlock(currentBlock);
    } catch (error) {
      console.error('Error polling:', error);
    }
  }

  // ============ Event Processors ============

  private async processDirectListingsEvents(fromBlock: number, toBlock: number): Promise<void> {
    if (!this.contracts.directListings) return;

    // ListingCreated
    const createdEvents = await this.contracts.directListings.queryFilter(
      this.contracts.directListings.filters.ListingCreated(),
      fromBlock,
      toBlock
    );

    for (const event of createdEvents) {
      const args = (event as ethers.EventLog).args;
      const listing: Listing = {
        listingId: args.listingId.toString(),
        seller: args.seller,
        nftContract: args.nftContract,
        tokenId: args.tokenId.toString(),
        currency: args.currency,
        price: args.price.toString(),
        startTime: Number(args.startTime),
        endTime: Number(args.endTime),
        active: true,
        createdAt: Date.now(),
      };
      db.upsertListing(listing);
      console.log(`Indexed listing ${listing.listingId}`);
    }

    // ListingCancelled
    const cancelledEvents = await this.contracts.directListings.queryFilter(
      this.contracts.directListings.filters.ListingCancelled(),
      fromBlock,
      toBlock
    );

    for (const event of cancelledEvents) {
      const args = (event as ethers.EventLog).args;
      const listing = db.getListing(args.listingId.toString());
      if (listing) {
        listing.active = false;
        db.upsertListing(listing);
      }
    }

    // Sale
    const saleEvents = await this.contracts.directListings.queryFilter(
      this.contracts.directListings.filters.Sale(),
      fromBlock,
      toBlock
    );

    for (const event of saleEvents) {
      const args = (event as ethers.EventLog).args;
      const listing = db.getListing(args.listingId.toString());
      if (listing) {
        listing.active = false;
        db.upsertListing(listing);
      }
      // Update NFT ownership
      const nft = db.getNFT(args.nftContract, args.tokenId.toString());
      if (nft) {
        nft.owner = args.buyer;
        db.upsertNFT(nft);
      }
    }
  }

  private async processEnglishAuctionsEvents(fromBlock: number, toBlock: number): Promise<void> {
    if (!this.contracts.englishAuctions) return;

    // AuctionCreated
    const createdEvents = await this.contracts.englishAuctions.queryFilter(
      this.contracts.englishAuctions.filters.AuctionCreated(),
      fromBlock,
      toBlock
    );

    for (const event of createdEvents) {
      const args = (event as ethers.EventLog).args;
      const auction: Auction = {
        auctionId: args.auctionId.toString(),
        seller: args.seller,
        nftContract: args.nftContract,
        tokenId: args.tokenId.toString(),
        currency: args.currency,
        minimumBidAmount: args.minimumBidAmount.toString(),
        buyoutBidAmount: args.buyoutBidAmount.toString(),
        startTime: Number(args.startTime),
        endTime: Number(args.endTime),
        highestBidder: ethers.ZeroAddress,
        highestBid: '0',
        settled: false,
        createdAt: Date.now(),
      };
      db.upsertAuction(auction);
    }

    // NewBid
    const bidEvents = await this.contracts.englishAuctions.queryFilter(
      this.contracts.englishAuctions.filters.NewBid(),
      fromBlock,
      toBlock
    );

    for (const event of bidEvents) {
      const args = (event as ethers.EventLog).args;
      const auction = db.getAuction(args.auctionId.toString());
      if (auction) {
        auction.highestBidder = args.bidder;
        auction.highestBid = args.bidAmount.toString();
        auction.endTime = Number(args.newEndTime);
        db.upsertAuction(auction);
      }
    }

    // AuctionClosed
    const closedEvents = await this.contracts.englishAuctions.queryFilter(
      this.contracts.englishAuctions.filters.AuctionClosed(),
      fromBlock,
      toBlock
    );

    for (const event of closedEvents) {
      const args = (event as ethers.EventLog).args;
      const auction = db.getAuction(args.auctionId.toString());
      if (auction) {
        auction.settled = true;
        auction.highestBidder = args.winner;
        auction.highestBid = args.winningBid.toString();
        db.upsertAuction(auction);
      }
    }
  }

  private async processOffersEvents(fromBlock: number, toBlock: number): Promise<void> {
    if (!this.contracts.offers) return;

    // OfferCreated
    const createdEvents = await this.contracts.offers.queryFilter(
      this.contracts.offers.filters.OfferCreated(),
      fromBlock,
      toBlock
    );

    for (const event of createdEvents) {
      const args = (event as ethers.EventLog).args;
      const offer: Offer = {
        offerId: args.offerId.toString(),
        offeror: args.offeror,
        nftContract: args.nftContract,
        tokenId: args.tokenId.toString(),
        currency: args.currency,
        amount: args.amount.toString(),
        expirationTime: Number(args.expirationTime),
        accepted: false,
        cancelled: false,
        createdAt: Date.now(),
      };
      db.upsertOffer(offer);
    }

    // OfferAccepted
    const acceptedEvents = await this.contracts.offers.queryFilter(
      this.contracts.offers.filters.OfferAccepted(),
      fromBlock,
      toBlock
    );

    for (const event of acceptedEvents) {
      const args = (event as ethers.EventLog).args;
      const offer = db.getOffer(args.offerId.toString());
      if (offer) {
        offer.accepted = true;
        db.upsertOffer(offer);
      }
    }

    // OfferCancelled
    const cancelledEvents = await this.contracts.offers.queryFilter(
      this.contracts.offers.filters.OfferCancelled(),
      fromBlock,
      toBlock
    );

    for (const event of cancelledEvents) {
      const args = (event as ethers.EventLog).args;
      const offer = db.getOffer(args.listingId.toString());
      if (offer) {
        offer.cancelled = true;
        db.upsertOffer(offer);
      }
    }
  }

  private async processBlendEvents(fromBlock: number, toBlock: number): Promise<void> {
    if (!this.contracts.blend) return;

    // LoanOriginated
    const originatedEvents = await this.contracts.blend.queryFilter(
      this.contracts.blend.filters.LoanOriginated(),
      fromBlock,
      toBlock
    );

    for (const event of originatedEvents) {
      const args = (event as ethers.EventLog).args;
      const loan: Loan = {
        loanId: args.loanId.toString(),
        borrower: args.borrower,
        lender: args.lender,
        nftContract: args.nftContract,
        tokenId: args.tokenId.toString(),
        currency: args.currency,
        principal: args.principal.toString(),
        interestRateBps: Number(args.interestRateBps),
        startTime: Math.floor(Date.now() / 1000),
        auctionStartTime: 0,
        state: 'Active',
        createdAt: Date.now(),
      };
      db.upsertLoan(loan);
    }

    // RefinanceAuctionStarted
    const auctionStartedEvents = await this.contracts.blend.queryFilter(
      this.contracts.blend.filters.RefinanceAuctionStarted(),
      fromBlock,
      toBlock
    );

    for (const event of auctionStartedEvents) {
      const args = (event as ethers.EventLog).args;
      const loan = db.getLoan(args.loanId.toString());
      if (loan) {
        loan.state = 'Auction';
        loan.auctionStartTime = Number(args.auctionStartTime);
        db.upsertLoan(loan);
      }
    }

    // LoanRefinanced
    const refinancedEvents = await this.contracts.blend.queryFilter(
      this.contracts.blend.filters.LoanRefinanced(),
      fromBlock,
      toBlock
    );

    for (const event of refinancedEvents) {
      const args = (event as ethers.EventLog).args;
      const loan = db.getLoan(args.loanId.toString());
      if (loan) {
        loan.lender = args.newLender;
        loan.interestRateBps = Number(args.newInterestRateBps);
        loan.state = 'Active';
        loan.auctionStartTime = 0;
        loan.startTime = Math.floor(Date.now() / 1000);
        db.upsertLoan(loan);
      }
    }

    // LoanRepaid
    const repaidEvents = await this.contracts.blend.queryFilter(
      this.contracts.blend.filters.LoanRepaid(),
      fromBlock,
      toBlock
    );

    for (const event of repaidEvents) {
      const args = (event as ethers.EventLog).args;
      const loan = db.getLoan(args.loanId.toString());
      if (loan) {
        loan.state = 'Repaid';
        db.upsertLoan(loan);
      }
    }

    // CollateralSeized
    const seizedEvents = await this.contracts.blend.queryFilter(
      this.contracts.blend.filters.CollateralSeized(),
      fromBlock,
      toBlock
    );

    for (const event of seizedEvents) {
      const args = (event as ethers.EventLog).args;
      const loan = db.getLoan(args.loanId.toString());
      if (loan) {
        loan.state = 'Defaulted';
        db.upsertLoan(loan);
      }
    }
  }

  private async processRentalMarketplaceEvents(fromBlock: number, toBlock: number): Promise<void> {
    if (!this.contracts.rentalMarketplace) return;

    // RentalListingCreated
    const listingCreatedEvents = await this.contracts.rentalMarketplace.queryFilter(
      this.contracts.rentalMarketplace.filters.RentalListingCreated(),
      fromBlock,
      toBlock
    );

    for (const event of listingCreatedEvents) {
      const args = (event as ethers.EventLog).args;
      const listing: RentalListing = {
        listingId: args.listingId.toString(),
        owner: args.owner,
        nftContract: args.nftContract,
        tokenId: args.tokenId.toString(),
        currency: args.currency,
        pricePerBlock: args.pricePerBlock.toString(),
        collateralRequired: args.collateralRequired.toString(),
        minBlocks: Number(args.minBlocks),
        maxBlocks: Number(args.maxBlocks),
        active: true,
        createdAt: Date.now(),
      };
      db.upsertRentalListing(listing);
    }

    // RentalStarted
    const rentalStartedEvents = await this.contracts.rentalMarketplace.queryFilter(
      this.contracts.rentalMarketplace.filters.RentalStarted(),
      fromBlock,
      toBlock
    );

    for (const event of rentalStartedEvents) {
      const args = (event as ethers.EventLog).args;
      const rentalListing = db.getRentalListing(args.listingId.toString());
      
      const rental: Rental = {
        rentalId: args.rentalId.toString(),
        listingId: args.listingId.toString(),
        renter: args.renter,
        owner: args.owner,
        nftContract: args.nftContract,
        tokenId: args.tokenId.toString(),
        currency: rentalListing?.currency || '',
        pricePerBlock: rentalListing?.pricePerBlock || '0',
        startBlock: Number(args.startBlock),
        maxBlocks: Number(args.maxBlocks),
        collateralDeposited: args.collateralDeposited.toString(),
        rentWithdrawn: '0',
        active: true,
        createdAt: Date.now(),
      };
      db.upsertRental(rental);

      // Deactivate listing
      if (rentalListing) {
        rentalListing.active = false;
        db.upsertRentalListing(rentalListing);
      }
    }

    // RentalEnded
    const rentalEndedEvents = await this.contracts.rentalMarketplace.queryFilter(
      this.contracts.rentalMarketplace.filters.RentalEnded(),
      fromBlock,
      toBlock
    );

    for (const event of rentalEndedEvents) {
      const args = (event as ethers.EventLog).args;
      const rental = db.getRental(args.rentalId.toString());
      if (rental) {
        rental.active = false;
        db.upsertRental(rental);

        // Reactivate listing
        const listing = db.getRentalListing(rental.listingId);
        if (listing) {
          listing.active = true;
          db.upsertRentalListing(listing);
        }
      }
    }
  }

  private async processNFTEvents(fromBlock: number, toBlock: number): Promise<void> {
    // Process NFT721 events
    if (this.contracts.nft721) {
      await this.processNFTContractEvents(this.contracts.nft721, fromBlock, toBlock, false);
    }

    // Process RentableNFT events
    if (this.contracts.rentableNFT) {
      await this.processNFTContractEvents(this.contracts.rentableNFT, fromBlock, toBlock, true);
    }
  }

  private async processNFTContractEvents(
    contract: ethers.Contract,
    fromBlock: number,
    toBlock: number,
    isRentable: boolean
  ): Promise<void> {
    // NFTMinted events
    const mintedEvents = await contract.queryFilter(
      contract.filters.NFTMinted(),
      fromBlock,
      toBlock
    );

    for (const event of mintedEvents) {
      const args = (event as ethers.EventLog).args;
      const nft: NFT = {
        nftContract: await contract.getAddress(),
        tokenId: args.tokenId.toString(),
        owner: args.to,
        tokenURI: args.uri,
        isRentable,
      };
      db.upsertNFT(nft);
    }

    // Transfer events
    const transferEvents = await contract.queryFilter(
      contract.filters.Transfer(),
      fromBlock,
      toBlock
    );

    for (const event of transferEvents) {
      const args = (event as ethers.EventLog).args;
      const contractAddress = await contract.getAddress();
      const nft = db.getNFT(contractAddress, args.tokenId.toString());
      
      if (nft) {
        nft.owner = args.to;
        db.upsertNFT(nft);
      } else if (args.from === ethers.ZeroAddress) {
        // New mint via Transfer
        try {
          const tokenURI = await contract.tokenURI(args.tokenId);
          const newNFT: NFT = {
            nftContract: contractAddress,
            tokenId: args.tokenId.toString(),
            owner: args.to,
            tokenURI,
            isRentable,
          };
          db.upsertNFT(newNFT);
        } catch (e) {
          // Token might not have URI
        }
      }
    }

    // UpdateUser events (for rentable NFTs)
    if (isRentable) {
      const userUpdateEvents = await contract.queryFilter(
        contract.filters.UpdateUser(),
        fromBlock,
        toBlock
      );

      for (const event of userUpdateEvents) {
        const args = (event as ethers.EventLog).args;
        const contractAddress = await contract.getAddress();
        const nft = db.getNFT(contractAddress, args.tokenId.toString());
        
        if (nft) {
          nft.user = args.user;
          nft.userExpires = Number(args.expires);
          db.upsertNFT(nft);
        }
      }
    }
  }
}

export const indexer = new IndexerService();
