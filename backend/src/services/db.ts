// In-memory database for indexed data

export interface Listing {
  listingId: string;
  seller: string;
  nftContract: string;
  tokenId: string;
  currency: string;
  price: string;
  startTime: number;
  endTime: number;
  active: boolean;
  createdAt: number;
}

export interface Auction {
  auctionId: string;
  seller: string;
  nftContract: string;
  tokenId: string;
  currency: string;
  minimumBidAmount: string;
  buyoutBidAmount: string;
  startTime: number;
  endTime: number;
  highestBidder: string;
  highestBid: string;
  settled: boolean;
  createdAt: number;
}

export interface Loan {
  loanId: string;
  borrower: string;
  lender: string;
  nftContract: string;
  tokenId: string;
  currency: string;
  principal: string;
  interestRateBps: number;
  startTime: number;
  auctionStartTime: number;
  state: 'Active' | 'Auction' | 'Repaid' | 'Defaulted';
  createdAt: number;
}

export interface Rental {
  rentalId: string;
  listingId: string;
  renter: string;
  owner: string;
  nftContract: string;
  tokenId: string;
  currency: string;
  pricePerBlock: string;
  startBlock: number;
  maxBlocks: number;
  collateralDeposited: string;
  rentWithdrawn: string;
  active: boolean;
  createdAt: number;
}

export interface RentalListing {
  listingId: string;
  owner: string;
  nftContract: string;
  tokenId: string;
  currency: string;
  pricePerBlock: string;
  collateralRequired: string;
  minBlocks: number;
  maxBlocks: number;
  active: boolean;
  createdAt: number;
}

export interface NFT {
  nftContract: string;
  tokenId: string;
  owner: string;
  tokenURI: string;
  name?: string;
  description?: string;
  image?: string;
  attributes?: any[];
  isRentable: boolean;
  user?: string;
  userExpires?: number;
}

export interface Offer {
  offerId: string;
  offeror: string;
  nftContract: string;
  tokenId: string;
  currency: string;
  amount: string;
  expirationTime: number;
  accepted: boolean;
  cancelled: boolean;
  createdAt: number;
}

class Database {
  // Marketplace
  listings: Map<string, Listing> = new Map();
  auctions: Map<string, Auction> = new Map();
  offers: Map<string, Offer> = new Map();
  
  // Lending
  loans: Map<string, Loan> = new Map();
  
  // Rental
  rentalListings: Map<string, RentalListing> = new Map();
  rentals: Map<string, Rental> = new Map();
  
  // NFTs
  nfts: Map<string, NFT> = new Map(); // key: `${contract}-${tokenId}`
  
  // Indexer state
  lastProcessedBlock: number = 0;

  // ============ Listings ============
  
  upsertListing(listing: Listing): void {
    this.listings.set(listing.listingId, listing);
  }

  getListing(listingId: string): Listing | undefined {
    return this.listings.get(listingId);
  }

  getAllListings(activeOnly: boolean = true): Listing[] {
    const all = Array.from(this.listings.values());
    if (activeOnly) {
      const now = Date.now() / 1000;
      return all.filter(l => l.active && l.endTime > now);
    }
    return all;
  }

  getListingsByOwner(owner: string): Listing[] {
    return Array.from(this.listings.values())
      .filter(l => l.seller.toLowerCase() === owner.toLowerCase());
  }

  // ============ Auctions ============
  
  upsertAuction(auction: Auction): void {
    this.auctions.set(auction.auctionId, auction);
  }

  getAuction(auctionId: string): Auction | undefined {
    return this.auctions.get(auctionId);
  }

  getAllAuctions(activeOnly: boolean = true): Auction[] {
    const all = Array.from(this.auctions.values());
    if (activeOnly) {
      const now = Date.now() / 1000;
      return all.filter(a => !a.settled && a.endTime > now);
    }
    return all;
  }

  // ============ Offers ============
  
  upsertOffer(offer: Offer): void {
    this.offers.set(offer.offerId, offer);
  }

  getOffer(offerId: string): Offer | undefined {
    return this.offers.get(offerId);
  }

  getOffersByNFT(nftContract: string, tokenId: string): Offer[] {
    return Array.from(this.offers.values())
      .filter(o => 
        o.nftContract.toLowerCase() === nftContract.toLowerCase() &&
        o.tokenId === tokenId &&
        !o.accepted &&
        !o.cancelled
      );
  }

  // ============ Loans ============
  
  upsertLoan(loan: Loan): void {
    this.loans.set(loan.loanId, loan);
  }

  getLoan(loanId: string): Loan | undefined {
    return this.loans.get(loanId);
  }

  getAllLoans(activeOnly: boolean = true): Loan[] {
    const all = Array.from(this.loans.values());
    if (activeOnly) {
      return all.filter(l => l.state === 'Active' || l.state === 'Auction');
    }
    return all;
  }

  getLoansByBorrower(borrower: string): Loan[] {
    return Array.from(this.loans.values())
      .filter(l => l.borrower.toLowerCase() === borrower.toLowerCase());
  }

  getLoansByLender(lender: string): Loan[] {
    return Array.from(this.loans.values())
      .filter(l => l.lender.toLowerCase() === lender.toLowerCase());
  }

  getLoanByNFT(nftContract: string, tokenId: string): Loan | undefined {
    return Array.from(this.loans.values())
      .find(l => 
        l.nftContract.toLowerCase() === nftContract.toLowerCase() &&
        l.tokenId === tokenId &&
        (l.state === 'Active' || l.state === 'Auction')
      );
  }

  // ============ Rental Listings ============
  
  upsertRentalListing(listing: RentalListing): void {
    this.rentalListings.set(listing.listingId, listing);
  }

  getRentalListing(listingId: string): RentalListing | undefined {
    return this.rentalListings.get(listingId);
  }

  getAllRentalListings(activeOnly: boolean = true): RentalListing[] {
    const all = Array.from(this.rentalListings.values());
    if (activeOnly) {
      return all.filter(l => l.active);
    }
    return all;
  }

  // ============ Rentals ============
  
  upsertRental(rental: Rental): void {
    this.rentals.set(rental.rentalId, rental);
  }

  getRental(rentalId: string): Rental | undefined {
    return this.rentals.get(rentalId);
  }

  getAllRentals(activeOnly: boolean = true): Rental[] {
    const all = Array.from(this.rentals.values());
    if (activeOnly) {
      return all.filter(r => r.active);
    }
    return all;
  }

  getRentalsByRenter(renter: string): Rental[] {
    return Array.from(this.rentals.values())
      .filter(r => r.renter.toLowerCase() === renter.toLowerCase());
  }

  getRentalsByOwner(owner: string): Rental[] {
    return Array.from(this.rentals.values())
      .filter(r => r.owner.toLowerCase() === owner.toLowerCase());
  }

  // ============ NFTs ============
  
  upsertNFT(nft: NFT): void {
    const key = `${nft.nftContract.toLowerCase()}-${nft.tokenId}`;
    this.nfts.set(key, nft);
  }

  getNFT(nftContract: string, tokenId: string): NFT | undefined {
    const key = `${nftContract.toLowerCase()}-${tokenId}`;
    return this.nfts.get(key);
  }

  getNFTsByOwner(owner: string): NFT[] {
    return Array.from(this.nfts.values())
      .filter(n => n.owner.toLowerCase() === owner.toLowerCase());
  }

  getAllNFTs(): NFT[] {
    return Array.from(this.nfts.values());
  }

  // ============ Indexer State ============
  
  setLastProcessedBlock(block: number): void {
    this.lastProcessedBlock = block;
  }

  getLastProcessedBlock(): number {
    return this.lastProcessedBlock;
  }
}

export const db = new Database();
