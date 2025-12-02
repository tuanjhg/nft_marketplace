import { API_BASE_URL } from './contracts';

// Types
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
  attributes?: Array<{ trait_type: string; value: string | number }>;
  isRentable: boolean;
  user?: string;
  userExpires?: number;
}

export interface NFTMetadata {
  name: string;
  description: string;
  image: string;
  external_url?: string;
  attributes?: Array<{ trait_type: string; value: string | number }>;
}

// API Functions
async function fetchAPI<T>(endpoint: string): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${endpoint}`);
  if (!res.ok) {
    throw new Error(`API error: ${res.status}`);
  }
  return res.json();
}

async function postAPI<T>(endpoint: string, data: unknown): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${endpoint}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    throw new Error(`API error: ${res.status}`);
  }
  return res.json();
}

// Listings
export async function fetchListings(activeOnly = true): Promise<{ listings: Listing[]; count: number }> {
  return fetchAPI(`/listings?active=${activeOnly}`);
}

export async function fetchListing(id: string): Promise<Listing> {
  return fetchAPI(`/listings/${id}`);
}

export async function fetchListingsByOwner(address: string): Promise<{ listings: Listing[]; count: number }> {
  return fetchAPI(`/listings/seller/${address}`);
}

// Auctions
export async function fetchAuctions(activeOnly = true): Promise<{ auctions: Auction[]; count: number }> {
  return fetchAPI(`/auctions?active=${activeOnly}`);
}

export async function fetchAuction(id: string): Promise<Auction> {
  return fetchAPI(`/auctions/${id}`);
}

// Loans
export async function fetchLoans(activeOnly = true): Promise<{ loans: Loan[]; count: number }> {
  return fetchAPI(`/loans?active=${activeOnly}`);
}

export async function fetchLoan(id: string): Promise<Loan> {
  return fetchAPI(`/loans/${id}`);
}

export async function fetchLoansByBorrower(address: string): Promise<{ loans: Loan[]; count: number }> {
  return fetchAPI(`/loans/borrower/${address}`);
}

export async function fetchLoansByLender(address: string): Promise<{ loans: Loan[]; count: number }> {
  return fetchAPI(`/loans/lender/${address}`);
}

// Rentals
export async function fetchRentalListings(activeOnly = true): Promise<{ listings: RentalListing[]; count: number }> {
  return fetchAPI(`/rentals/listings?active=${activeOnly}`);
}

export async function fetchRentals(activeOnly = true): Promise<{ rentals: Rental[]; count: number }> {
  return fetchAPI(`/rentals?active=${activeOnly}`);
}

export async function fetchRentalsByRenter(address: string): Promise<{ rentals: Rental[]; count: number }> {
  return fetchAPI(`/rentals/renter/${address}`);
}

export async function fetchRentalsByOwner(address: string): Promise<{ rentals: Rental[]; count: number }> {
  return fetchAPI(`/rentals/owner/${address}`);
}

// NFTs
export async function fetchNFTs(): Promise<{ nfts: NFT[]; count: number }> {
  return fetchAPI('/nfts');
}

export async function fetchNFTsByOwner(address: string): Promise<{ nfts: NFT[]; count: number }> {
  return fetchAPI(`/nfts/owner/${address}`);
}

export async function fetchNFT(contract: string, tokenId: string): Promise<NFT> {
  return fetchAPI(`/nfts/${contract}/${tokenId}`);
}

// Metadata (Mock IPFS)
export async function uploadMetadata(metadata: NFTMetadata): Promise<{ uri: string; cid: string }> {
  return postAPI('/metadata', metadata);
}

export async function fetchMetadata(cid: string): Promise<NFTMetadata> {
  return fetchAPI(`/metadata/${cid}`);
}

// Health & Stats
export async function fetchHealth(): Promise<{ status: string; lastBlock: number; timestamp: number }> {
  return fetchAPI('/health');
}

export async function fetchStats(): Promise<{
  listings: number;
  auctions: number;
  loans: number;
  rentals: number;
  rentalListings: number;
  nfts: number;
  lastBlock: number;
}> {
  return fetchAPI('/stats');
}

// Configure backend with contract addresses
export async function configureContracts(addresses: Record<string, string>): Promise<{ status: string }> {
  return postAPI('/config/contracts', addresses);
}
