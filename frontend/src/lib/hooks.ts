'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  fetchListings,
  fetchAuctions,
  fetchLoans,
  fetchRentalListings,
  fetchRentals,
  fetchNFTs,
  fetchNFTsByOwner,
  fetchStats,
  fetchLoansByBorrower,
  fetchLoansByLender,
  fetchRentalsByRenter,
  fetchRentalsByOwner,
  fetchListingsByOwner,
  Listing,
  Auction,
  Loan,
  Rental,
  RentalListing,
  NFT,
} from './api';

const POLL_INTERVAL = 3000; // 3 seconds

// Hook for manual refresh
export function useRefresh() {
  const queryClient = useQueryClient();
  
  return {
    refreshAll: () => {
      queryClient.invalidateQueries();
    },
    refreshListings: () => {
      queryClient.invalidateQueries({ queryKey: ['listings'] });
    },
    refreshAuctions: () => {
      queryClient.invalidateQueries({ queryKey: ['auctions'] });
    },
    refreshLoans: () => {
      queryClient.invalidateQueries({ queryKey: ['loans'] });
    },
    refreshRentals: () => {
      queryClient.invalidateQueries({ queryKey: ['rentals'] });
    },
    refreshNFTs: () => {
      queryClient.invalidateQueries({ queryKey: ['nfts'] });
    },
  };
}

// Listings
export function useListings(activeOnly = true) {
  return useQuery({
    queryKey: ['listings', activeOnly],
    queryFn: () => fetchListings(activeOnly),
    refetchInterval: POLL_INTERVAL,
    select: (data) => data.listings,
  });
}

export function useListingsByOwner(address: string | undefined) {
  return useQuery({
    queryKey: ['listings', 'owner', address],
    queryFn: () => fetchListingsByOwner(address!),
    enabled: !!address,
    refetchInterval: POLL_INTERVAL,
    select: (data) => data.listings,
  });
}

// Auctions
export function useAuctions(activeOnly = true) {
  return useQuery({
    queryKey: ['auctions', activeOnly],
    queryFn: () => fetchAuctions(activeOnly),
    refetchInterval: POLL_INTERVAL,
    select: (data) => data.auctions,
  });
}

// Loans
export function useLoans(activeOnly = true) {
  return useQuery({
    queryKey: ['loans', activeOnly],
    queryFn: () => fetchLoans(activeOnly),
    refetchInterval: POLL_INTERVAL,
    select: (data) => data.loans,
  });
}

export function useLoansByBorrower(address: string | undefined) {
  return useQuery({
    queryKey: ['loans', 'borrower', address],
    queryFn: () => fetchLoansByBorrower(address!),
    enabled: !!address,
    refetchInterval: POLL_INTERVAL,
    select: (data) => data.loans,
  });
}

export function useLoansByLender(address: string | undefined) {
  return useQuery({
    queryKey: ['loans', 'lender', address],
    queryFn: () => fetchLoansByLender(address!),
    enabled: !!address,
    refetchInterval: POLL_INTERVAL,
    select: (data) => data.loans,
  });
}

// Rental Listings
export function useRentalListings(activeOnly = true) {
  return useQuery({
    queryKey: ['rentalListings', activeOnly],
    queryFn: () => fetchRentalListings(activeOnly),
    refetchInterval: POLL_INTERVAL,
    select: (data) => data.listings,
  });
}

// Rentals - returns both listings and active rentals
export function useRentals(activeOnly = true) {
  return useQuery({
    queryKey: ['rentals', activeOnly],
    queryFn: async () => {
      const [listingsRes, rentalsRes] = await Promise.all([
        fetchRentalListings(activeOnly),
        fetchRentals(activeOnly),
      ]);
      return {
        listings: listingsRes.listings,
        activeRentals: rentalsRes.rentals,
      };
    },
    refetchInterval: POLL_INTERVAL,
  });
}

export function useRentalsByRenter(address: string | undefined) {
  return useQuery({
    queryKey: ['rentals', 'renter', address],
    queryFn: () => fetchRentalsByRenter(address!),
    enabled: !!address,
    refetchInterval: POLL_INTERVAL,
    select: (data) => data.rentals,
  });
}

export function useRentalsByOwner(address: string | undefined) {
  return useQuery({
    queryKey: ['rentals', 'owner', address],
    queryFn: () => fetchRentalsByOwner(address!),
    enabled: !!address,
    refetchInterval: POLL_INTERVAL,
    select: (data) => data.rentals,
  });
}

// NFTs
export function useNFTs() {
  return useQuery({
    queryKey: ['nfts'],
    queryFn: fetchNFTs,
    refetchInterval: POLL_INTERVAL,
    select: (data) => data.nfts,
  });
}

export function useNFTsByOwner(address: string | undefined) {
  return useQuery({
    queryKey: ['nfts', 'owner', address],
    queryFn: () => fetchNFTsByOwner(address!),
    enabled: !!address,
    refetchInterval: POLL_INTERVAL,
    select: (data) => data.nfts,
  });
}

// Alias for useNFTsByOwner for cleaner API
export function useMyNFTs(address: string | undefined) {
  return useNFTsByOwner(address);
}

// Stats
export function useStats() {
  return useQuery({
    queryKey: ['stats'],
    queryFn: fetchStats,
    refetchInterval: POLL_INTERVAL,
  });
}
