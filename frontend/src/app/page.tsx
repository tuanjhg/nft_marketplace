'use client';

import { useState } from 'react';
import { useListings, useAuctions, useNFTs } from '@/lib/hooks';
import { NFTCard } from '@/components/NFTCard';
import { Modal, TransactionButton, ApproveButton, AuctionCountdown } from '@/components';
import { MARKETPLACE_ABI, ERC20_ABI } from '@/lib/abis';
import { CONTRACT_ADDRESSES, formatCurrency, getCurrencyAddress } from '@/lib/contracts';
import { useAccount, useReadContract } from 'wagmi';
import { Address, parseUnits } from 'viem';

type Tab = 'listings' | 'auctions' | 'all';

export default function HomePage() {
  const [activeTab, setActiveTab] = useState<Tab>('listings');
  const [selectedListing, setSelectedListing] = useState<any>(null);
  const [selectedAuction, setSelectedAuction] = useState<any>(null);
  const [bidAmount, setBidAmount] = useState('');

  const { data: listings, isLoading: listingsLoading, refetch: refetchListings } = useListings();
  const { data: auctions, isLoading: auctionsLoading, refetch: refetchAuctions } = useAuctions();
  const { data: nfts, isLoading: nftsLoading, refetch: refetchNFTs } = useNFTs();
  const { address } = useAccount();

  const handleRefresh = () => {
    refetchListings();
    refetchAuctions();
    refetchNFTs();
  };

  // Get allowance for buying
  const currencyAddress = selectedListing?.currency
    ? getCurrencyAddress(selectedListing.currency)
    : undefined;

  const { data: allowance } = useReadContract({
    address: currencyAddress as Address,
    abi: ERC20_ABI,
    functionName: 'allowance',
    args: address && currencyAddress ? [address, CONTRACT_ADDRESSES.MARKETPLACE] : undefined,
  });

  const needsApproval = selectedListing
    ? !allowance || (allowance as bigint) < BigInt(selectedListing.price)
    : false;

  const isLoading = listingsLoading || auctionsLoading || nftsLoading;

  return (
    <div className="container mx-auto px-4 py-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold">Explore NFTs</h1>
          <p className="text-gray-400 mt-2">
            Browse, buy, and discover unique digital assets
          </p>
        </div>
        <button
          onClick={handleRefresh}
          className="flex items-center gap-2 px-4 py-2 bg-gray-800 hover:bg-gray-700 rounded-lg transition-colors"
        >
          <svg
            className="w-4 h-4"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
            />
          </svg>
          Refresh
        </button>
      </div>

      {/* Tabs */}
      <div className="flex gap-4 mb-8 border-b border-gray-700">
        {(['listings', 'auctions', 'all'] as Tab[]).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-2 font-medium capitalize transition-colors ${
              activeTab === tab
                ? 'text-blue-500 border-b-2 border-blue-500'
                : 'text-gray-400 hover:text-gray-200'
            }`}
          >
            {tab === 'all' ? 'All NFTs' : tab}
          </button>
        ))}
      </div>

      {/* Content */}
      {isLoading ? (
        <div className="flex items-center justify-center py-20">
          <div className="animate-spin h-8 w-8 border-2 border-blue-500 border-t-transparent rounded-full" />
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {activeTab === 'listings' &&
            listings?.map((listing: any, index: number) => (
              <NFTCard
                key={listing.id ?? `listing-${index}`}
                listing={listing}
                onBuy={() => setSelectedListing(listing)}
              />
            ))}

          {activeTab === 'auctions' &&
            auctions?.map((auction: any, index: number) => (
              <div
                key={auction.id ?? `auction-${index}`}
                className="bg-gray-800 rounded-xl overflow-hidden border border-gray-700 hover:border-gray-600 transition-colors"
              >
                <div className="aspect-square bg-gray-700 flex items-center justify-center">
                  <span className="text-6xl">🎨</span>
                </div>
                <div className="p-4">
                  <h3 className="font-semibold">Token #{auction.tokenId}</h3>
                  <div className="mt-2 space-y-1 text-sm text-gray-400">
                    <div className="flex justify-between">
                      <span>Current Bid</span>
                      <span className="text-white">
                        {formatCurrency(auction.highestBid, auction.currency)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Ends in</span>
                      <AuctionCountdown endTime={Number(auction.endTime)} />
                    </div>
                  </div>
                  <button
                    onClick={() => setSelectedAuction(auction)}
                    className="w-full mt-4 py-2 bg-purple-600 hover:bg-purple-700 rounded-lg font-medium transition-colors"
                  >
                    Place Bid
                  </button>
                </div>
              </div>
            ))}

          {activeTab === 'all' &&
            nfts?.map((nft: any, index: number) => (
              <NFTCard key={nft.nftContract && nft.tokenId ? `${nft.nftContract}-${nft.tokenId}` : `nft-${index}`} nft={nft} />
            ))}
        </div>
      )}

      {/* Empty states */}
      {!isLoading && activeTab === 'listings' && (!listings || listings.length === 0) && (
        <div className="text-center py-20 text-gray-400">
          <p className="text-xl">No active listings</p>
          <p className="mt-2">Check back later or mint your own NFTs!</p>
        </div>
      )}

      {!isLoading && activeTab === 'auctions' && (!auctions || auctions.length === 0) && (
        <div className="text-center py-20 text-gray-400">
          <p className="text-xl">No active auctions</p>
          <p className="mt-2">Start an auction from your portfolio!</p>
        </div>
      )}

      {/* Buy Modal */}
      <Modal
        isOpen={!!selectedListing}
        onClose={() => setSelectedListing(null)}
        title="Buy NFT"
      >
        {selectedListing && (
          <div className="space-y-4">
            <div className="bg-gray-700 rounded-lg p-4">
              <div className="flex justify-between mb-2">
                <span className="text-gray-400">Item</span>
                <span>Token #{selectedListing.tokenId}</span>
              </div>
              <div className="flex justify-between mb-2">
                <span className="text-gray-400">Price</span>
                <span className="font-semibold">
                  {formatCurrency(selectedListing.price, selectedListing.currency)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">Seller</span>
                <span className="font-mono text-sm">
                  {selectedListing.seller?.slice(0, 6)}...{selectedListing.seller?.slice(-4)}
                </span>
              </div>
            </div>

            {needsApproval ? (
              <ApproveButton
                tokenAddress={currencyAddress as Address}
                spender={CONTRACT_ADDRESSES.MARKETPLACE}
                amount={BigInt(selectedListing.price)}
                onSuccess={() => {}}
                className="w-full bg-yellow-600 hover:bg-yellow-700"
              />
            ) : (
              <TransactionButton
                address={CONTRACT_ADDRESSES.MARKETPLACE}
                abi={MARKETPLACE_ABI}
                functionName="buyFromListing"
                args={[BigInt(selectedListing.id), address]}
                onSuccess={() => {
                  setSelectedListing(null);
                  handleRefresh();
                }}
                className="w-full bg-blue-600 hover:bg-blue-700"
              >
                Buy Now
              </TransactionButton>
            )}
          </div>
        )}
      </Modal>

      {/* Bid Modal */}
      <Modal
        isOpen={!!selectedAuction}
        onClose={() => {
          setSelectedAuction(null);
          setBidAmount('');
        }}
        title="Place Bid"
      >
        {selectedAuction && (
          <div className="space-y-4">
            <div className="bg-gray-700 rounded-lg p-4">
              <div className="flex justify-between mb-2">
                <span className="text-gray-400">Current Bid</span>
                <span className="font-semibold">
                  {formatCurrency(selectedAuction.highestBid, selectedAuction.currency)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">Time Left</span>
                <AuctionCountdown endTime={Number(selectedAuction.endTime)} />
              </div>
            </div>

            <div>
              <label className="block text-sm text-gray-400 mb-2">Your Bid</label>
              <input
                type="text"
                value={bidAmount}
                onChange={(e) => setBidAmount(e.target.value)}
                placeholder="Enter bid amount"
                className="w-full px-4 py-2 bg-gray-700 border border-gray-600 rounded-lg focus:outline-none focus:border-blue-500"
              />
            </div>

            <TransactionButton
              address={CONTRACT_ADDRESSES.MARKETPLACE}
              abi={MARKETPLACE_ABI}
              functionName="bidInAuction"
              args={[
                BigInt(selectedAuction.id),
                parseUnits(bidAmount || '0', selectedAuction.currency === 'USDC' ? 6 : 18),
              ]}
              disabled={!bidAmount}
              onSuccess={() => {
                setSelectedAuction(null);
                setBidAmount('');
                handleRefresh();
              }}
              className="w-full bg-purple-600 hover:bg-purple-700"
            >
              Place Bid
            </TransactionButton>
          </div>
        )}
      </Modal>
    </div>
  );
}
