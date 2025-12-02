'use client';

import { useState } from 'react';
import { useAccount } from 'wagmi';
import { useMyNFTs, useLoans, useRentals } from '@/lib/hooks';
import { Modal, TransactionButton, ApproveNFTButton } from '@/components';
import { MARKETPLACE_ABI, ENGLISH_AUCTIONS_ABI, BLEND_ABI, RENTAL_MARKETPLACE_ABI, NFT721_ABI } from '@/lib/abis';
import { CONTRACT_ADDRESSES, formatCurrency, getCurrencyAddress } from '@/lib/contracts';
import { Address, parseUnits } from 'viem';

type Tab = 'owned' | 'listed' | 'borrowed' | 'rented-out';
type ActionModal = 'sell' | 'auction' | 'borrow' | 'rent-out' | null;

export default function PortfolioPage() {
  const [activeTab, setActiveTab] = useState<Tab>('owned');
  const [selectedNFT, setSelectedNFT] = useState<any>(null);
  const [actionModal, setActionModal] = useState<ActionModal>(null);
  
  // Form states
  const [sellPrice, setSellPrice] = useState('');
  const [currency, setCurrency] = useState<'USDC' | 'DAI' | 'WETH'>('USDC');
  const [auctionMinBid, setAuctionMinBid] = useState('');
  const [borrowAmount, setBorrowAmount] = useState('');
  const [interestRate, setInterestRate] = useState('10');
  const [rentalPricePerBlock, setRentalPricePerBlock] = useState('');
  const [rentalCollateral, setRentalCollateral] = useState('');
  const [rentalMinBlocks, setRentalMinBlocks] = useState('10');
  const [rentalMaxBlocks, setRentalMaxBlocks] = useState('1000');
  
  // Approval states
  const [approvedForSale, setApprovedForSale] = useState(false);
  const [approvedForLoan, setApprovedForLoan] = useState(false);
  const [approvedForRental, setApprovedForRental] = useState(false);

  const { address, isConnected } = useAccount();
  const { data: myNFTs, refetch: refetchNFTs } = useMyNFTs(address);
  const { data: loans, refetch: refetchLoans } = useLoans();
  const { data: rentals, refetch: refetchRentals } = useRentals();

  const handleRefresh = () => {
    refetchNFTs();
    refetchLoans();
    refetchRentals();
  };

  const resetForms = () => {
    setSellPrice('');
    setAuctionMinBid('');
    setBorrowAmount('');
    setRentalPricePerBlock('');
    setRentalCollateral('');
    setApprovedForSale(false);
    setApprovedForLoan(false);
    setApprovedForRental(false);
  };

  const closeModal = () => {
    setSelectedNFT(null);
    setActionModal(null);
    resetForms();
  };

  if (!isConnected) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="max-w-lg mx-auto text-center py-20">
          <h1 className="text-2xl font-bold mb-4">Connect Your Wallet</h1>
          <p className="text-gray-400">Please connect your wallet to view your portfolio</p>
        </div>
      </div>
    );
  }

  const ownedNFTs = myNFTs || [];

  return (
    <div className="container mx-auto px-4 py-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold">My Portfolio</h1>
          <p className="text-gray-400 mt-2">
            Manage your NFTs, listings, loans, and rentals
          </p>
        </div>
        <button
          onClick={handleRefresh}
          className="flex items-center gap-2 px-4 py-2 bg-gray-800 hover:bg-gray-700 rounded-lg transition-colors"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
          Refresh
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        <div className="bg-gray-800 rounded-lg p-4">
          <div className="text-gray-400 text-sm">Owned NFTs</div>
          <div className="text-2xl font-bold">{ownedNFTs.length}</div>
        </div>
        <div className="bg-gray-800 rounded-lg p-4">
          <div className="text-gray-400 text-sm">Active Listings</div>
          <div className="text-2xl font-bold">0</div>
        </div>
        <div className="bg-gray-800 rounded-lg p-4">
          <div className="text-gray-400 text-sm">Active Loans</div>
          <div className="text-2xl font-bold">
            {loans?.filter((l: any) => l.borrower?.toLowerCase() === address?.toLowerCase()).length || 0}
          </div>
        </div>
        <div className="bg-gray-800 rounded-lg p-4">
          <div className="text-gray-400 text-sm">Items Rented Out</div>
          <div className="text-2xl font-bold">0</div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-4 mb-8 border-b border-gray-700 overflow-x-auto">
        {(['owned', 'listed', 'borrowed', 'rented-out'] as Tab[]).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-2 font-medium capitalize whitespace-nowrap transition-colors ${
              activeTab === tab
                ? 'text-blue-500 border-b-2 border-blue-500'
                : 'text-gray-400 hover:text-gray-200'
            }`}
          >
            {tab.replace('-', ' ')}
          </button>
        ))}
      </div>

      {/* Owned NFTs */}
      {activeTab === 'owned' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {ownedNFTs.map((nft: any) => (
            <div
              key={`${nft.nftContract}-${nft.tokenId}`}
              className="bg-gray-800 rounded-xl overflow-hidden border border-gray-700 hover:border-gray-600 transition-colors"
            >
              <div className="aspect-square bg-gray-700 flex items-center justify-center relative">
                <span className="text-6xl">🖼️</span>
                {nft.isRentable && (
                  <span className="absolute top-2 right-2 px-2 py-1 bg-purple-600 text-xs rounded">
                    Rentable
                  </span>
                )}
              </div>
              <div className="p-4">
                <h3 className="font-semibold">{nft.name || `Token #${nft.tokenId}`}</h3>
                <p className="text-sm text-gray-400 mt-1 truncate">
                  {nft.description || 'No description'}
                </p>
                
                <div className="flex flex-wrap gap-2 mt-4">
                  <button
                    onClick={() => {
                      setSelectedNFT(nft);
                      setActionModal('sell');
                    }}
                    className="flex-1 py-2 bg-blue-600 hover:bg-blue-700 rounded-lg text-sm font-medium transition-colors"
                  >
                    Sell
                  </button>
                  <button
                    onClick={() => {
                      setSelectedNFT(nft);
                      setActionModal('auction');
                    }}
                    className="flex-1 py-2 bg-purple-600 hover:bg-purple-700 rounded-lg text-sm font-medium transition-colors"
                  >
                    Auction
                  </button>
                </div>
                <div className="flex flex-wrap gap-2 mt-2">
                  <button
                    onClick={() => {
                      setSelectedNFT(nft);
                      setActionModal('borrow');
                    }}
                    className="flex-1 py-2 bg-green-600 hover:bg-green-700 rounded-lg text-sm font-medium transition-colors"
                  >
                    Borrow
                  </button>
                  {nft.isRentable && (
                    <button
                      onClick={() => {
                        setSelectedNFT(nft);
                        setActionModal('rent-out');
                      }}
                      className="flex-1 py-2 bg-orange-600 hover:bg-orange-700 rounded-lg text-sm font-medium transition-colors"
                    >
                      Rent Out
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}

          {ownedNFTs.length === 0 && (
            <div className="col-span-full text-center py-20 text-gray-400">
              <p className="text-xl">No NFTs owned</p>
              <p className="mt-2">
                <a href="/mint" className="text-blue-500 hover:underline">
                  Mint your first NFT
                </a>
              </p>
            </div>
          )}
        </div>
      )}

      {/* Listed */}
      {activeTab === 'listed' && (
        <div className="text-center py-20 text-gray-400">
          <p className="text-xl">No active listings</p>
          <p className="mt-2">List an NFT for sale from the Owned tab</p>
        </div>
      )}

      {/* Borrowed */}
      {activeTab === 'borrowed' && (
        <div className="text-center py-20 text-gray-400">
          <p className="text-xl">No active loans</p>
          <p className="mt-2">Borrow against your NFTs from the Owned tab</p>
        </div>
      )}

      {/* Rented Out */}
      {activeTab === 'rented-out' && (
        <div className="text-center py-20 text-gray-400">
          <p className="text-xl">No items rented out</p>
          <p className="mt-2">List a rentable NFT from the Owned tab</p>
        </div>
      )}

      {/* Sell Modal */}
      <Modal
        isOpen={actionModal === 'sell'}
        onClose={closeModal}
        title="List for Sale"
      >
        {selectedNFT && (
          <div className="space-y-4">
            <div className="bg-gray-700 rounded-lg p-4">
              <div className="flex justify-between mb-2">
                <span className="text-gray-400">NFT</span>
                <span>{selectedNFT.name || `Token #${selectedNFT.tokenId}`}</span>
              </div>
            </div>

            <div>
              <label className="block text-sm text-gray-400 mb-2">Currency</label>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value as any)}
                className="w-full px-4 py-2 bg-gray-700 border border-gray-600 rounded-lg focus:outline-none focus:border-blue-500"
              >
                <option value="USDC">USDC</option>
                <option value="DAI">DAI</option>
                <option value="WETH">WETH</option>
              </select>
            </div>

            <div>
              <label className="block text-sm text-gray-400 mb-2">Price</label>
              <input
                type="text"
                value={sellPrice}
                onChange={(e) => setSellPrice(e.target.value)}
                placeholder="Enter price"
                className="w-full px-4 py-2 bg-gray-700 border border-gray-600 rounded-lg focus:outline-none focus:border-blue-500"
              />
            </div>

            {!approvedForSale ? (
              <ApproveNFTButton
                nftAddress={selectedNFT.nftContract as Address}
                operator={CONTRACT_ADDRESSES.MARKETPLACE}
                tokenId={BigInt(selectedNFT.tokenId)}
                onSuccess={() => setApprovedForSale(true)}
                className="w-full"
              />
            ) : (
              <TransactionButton
                address={CONTRACT_ADDRESSES.MARKETPLACE}
                abi={MARKETPLACE_ABI}
                functionName="createListing"
                args={[{
                  assetContract: selectedNFT.nftContract,
                  tokenId: BigInt(selectedNFT.tokenId),
                  currency: getCurrencyAddress(currency),
                  pricePerToken: parseUnits(sellPrice || '0', currency === 'USDC' ? 6 : 18),
                  startTimestamp: BigInt(Math.floor(Date.now() / 1000)),
                  endTimestamp: BigInt(Math.floor(Date.now() / 1000) + 86400 * 7), // 7 days
                }]}
                disabled={!sellPrice}
                onSuccess={() => {
                  closeModal();
                  handleRefresh();
                }}
                className="w-full bg-blue-600 hover:bg-blue-700"
              >
                Create Listing
              </TransactionButton>
            )}
          </div>
        )}
      </Modal>

      {/* Auction Modal */}
      <Modal
        isOpen={actionModal === 'auction'}
        onClose={closeModal}
        title="Create Auction"
      >
        {selectedNFT && (
          <div className="space-y-4">
            <div className="bg-gray-700 rounded-lg p-4">
              <div className="flex justify-between mb-2">
                <span className="text-gray-400">NFT</span>
                <span>{selectedNFT.name || `Token #${selectedNFT.tokenId}`}</span>
              </div>
            </div>

            <div>
              <label className="block text-sm text-gray-400 mb-2">Currency</label>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value as any)}
                className="w-full px-4 py-2 bg-gray-700 border border-gray-600 rounded-lg focus:outline-none focus:border-purple-500"
              >
                <option value="USDC">USDC</option>
                <option value="DAI">DAI</option>
                <option value="WETH">WETH</option>
              </select>
            </div>

            <div>
              <label className="block text-sm text-gray-400 mb-2">Minimum Bid</label>
              <input
                type="text"
                value={auctionMinBid}
                onChange={(e) => setAuctionMinBid(e.target.value)}
                placeholder="Enter minimum bid"
                className="w-full px-4 py-2 bg-gray-700 border border-gray-600 rounded-lg focus:outline-none focus:border-purple-500"
              />
            </div>

            <p className="text-sm text-gray-400">
              Auction will run for 24 hours with a 10-minute time buffer on bids.
            </p>

            {!approvedForSale ? (
              <ApproveNFTButton
                nftAddress={selectedNFT.nftContract as Address}
                operator={CONTRACT_ADDRESSES.ENGLISH_AUCTIONS}
                tokenId={BigInt(selectedNFT.tokenId)}
                onSuccess={() => setApprovedForSale(true)}
                className="w-full"
              />
            ) : (
              <TransactionButton
                address={CONTRACT_ADDRESSES.ENGLISH_AUCTIONS}
                abi={ENGLISH_AUCTIONS_ABI}
                functionName="createAuction"
                args={[{
                  nftContract: selectedNFT.nftContract,
                  tokenId: BigInt(selectedNFT.tokenId),
                  currency: getCurrencyAddress(currency),
                  minimumBidAmount: parseUnits(auctionMinBid || '0', currency === 'USDC' ? 6 : 18),
                  buyoutBidAmount: parseUnits(auctionMinBid || '0', currency === 'USDC' ? 6 : 18) * 10n,
                  startTime: BigInt(Math.floor(Date.now() / 1000)),
                  endTime: BigInt(Math.floor(Date.now() / 1000) + 86400), // 24 hours
                  timeBufferInSeconds: 600n, // 10 minutes
                  bidBufferBps: 500n, // 5% minimum bid increase
                }]}
                disabled={!auctionMinBid}
                onSuccess={() => {
                  closeModal();
                  handleRefresh();
                }}
                className="w-full bg-purple-600 hover:bg-purple-700"
              >
                Start Auction
              </TransactionButton>
            )}
          </div>
        )}
      </Modal>

      {/* Borrow Modal */}
      <Modal
        isOpen={actionModal === 'borrow'}
        onClose={closeModal}
        title="Borrow Against NFT"
      >
        {selectedNFT && (
          <div className="space-y-4">
            <div className="bg-gray-700 rounded-lg p-4">
              <div className="flex justify-between mb-2">
                <span className="text-gray-400">Collateral</span>
                <span>{selectedNFT.name || `Token #${selectedNFT.tokenId}`}</span>
              </div>
              <p className="text-xs text-gray-500 mt-2">
                Your NFT will be locked as collateral until the loan is repaid
              </p>
            </div>

            <div>
              <label className="block text-sm text-gray-400 mb-2">Currency</label>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value as any)}
                className="w-full px-4 py-2 bg-gray-700 border border-gray-600 rounded-lg focus:outline-none focus:border-green-500"
              >
                <option value="USDC">USDC</option>
                <option value="DAI">DAI</option>
                <option value="WETH">WETH</option>
              </select>
            </div>

            <div>
              <label className="block text-sm text-gray-400 mb-2">Borrow Amount</label>
              <input
                type="text"
                value={borrowAmount}
                onChange={(e) => setBorrowAmount(e.target.value)}
                placeholder="Enter amount to borrow"
                className="w-full px-4 py-2 bg-gray-700 border border-gray-600 rounded-lg focus:outline-none focus:border-green-500"
              />
            </div>

            <div>
              <label className="block text-sm text-gray-400 mb-2">Interest Rate (% APR)</label>
              <input
                type="text"
                value={interestRate}
                onChange={(e) => setInterestRate(e.target.value)}
                placeholder="10"
                className="w-full px-4 py-2 bg-gray-700 border border-gray-600 rounded-lg focus:outline-none focus:border-green-500"
              />
            </div>

            <div className="bg-yellow-900/30 border border-yellow-600/50 rounded-lg p-3 text-sm text-yellow-400">
              ⚠️ This will create a loan request. A lender must accept it to fund the loan.
            </div>

            {!approvedForLoan ? (
              <ApproveNFTButton
                nftAddress={selectedNFT.nftContract as Address}
                operator={CONTRACT_ADDRESSES.BLEND}
                tokenId={BigInt(selectedNFT.tokenId)}
                onSuccess={() => setApprovedForLoan(true)}
                className="w-full"
              />
            ) : (
              <TransactionButton
                address={CONTRACT_ADDRESSES.BLEND}
                abi={BLEND_ABI}
                functionName="originateLoan"
                args={[
                  selectedNFT.nftContract,
                  BigInt(selectedNFT.tokenId),
                  getCurrencyAddress(currency),
                  parseUnits(borrowAmount || '0', currency === 'USDC' ? 6 : 18),
                  Number(interestRate) * 100, // Convert to basis points
                ]}
                disabled={!borrowAmount}
                onSuccess={() => {
                  closeModal();
                  handleRefresh();
                }}
                className="w-full bg-green-600 hover:bg-green-700"
              >
                Create Loan Request
              </TransactionButton>
            )}
          </div>
        )}
      </Modal>

      {/* Rent Out Modal */}
      <Modal
        isOpen={actionModal === 'rent-out'}
        onClose={closeModal}
        title="List for Rent"
      >
        {selectedNFT && (
          <div className="space-y-4">
            <div className="bg-gray-700 rounded-lg p-4">
              <div className="flex justify-between mb-2">
                <span className="text-gray-400">NFT</span>
                <span>{selectedNFT.name || `Token #${selectedNFT.tokenId}`}</span>
              </div>
              <span className="inline-block px-2 py-0.5 bg-purple-500/20 text-purple-400 text-xs rounded">
                ERC-4907 Rentable
              </span>
            </div>

            <div>
              <label className="block text-sm text-gray-400 mb-2">Price per Block (USDC)</label>
              <input
                type="text"
                value={rentalPricePerBlock}
                onChange={(e) => setRentalPricePerBlock(e.target.value)}
                placeholder="0.01"
                className="w-full px-4 py-2 bg-gray-700 border border-gray-600 rounded-lg focus:outline-none focus:border-orange-500"
              />
            </div>

            <div>
              <label className="block text-sm text-gray-400 mb-2">Required Collateral (USDC)</label>
              <input
                type="text"
                value={rentalCollateral}
                onChange={(e) => setRentalCollateral(e.target.value)}
                placeholder="100"
                className="w-full px-4 py-2 bg-gray-700 border border-gray-600 rounded-lg focus:outline-none focus:border-orange-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm text-gray-400 mb-2">Min Blocks</label>
                <input
                  type="text"
                  value={rentalMinBlocks}
                  onChange={(e) => setRentalMinBlocks(e.target.value)}
                  placeholder="10"
                  className="w-full px-4 py-2 bg-gray-700 border border-gray-600 rounded-lg focus:outline-none focus:border-orange-500"
                />
              </div>
              <div>
                <label className="block text-sm text-gray-400 mb-2">Max Blocks</label>
                <input
                  type="text"
                  value={rentalMaxBlocks}
                  onChange={(e) => setRentalMaxBlocks(e.target.value)}
                  placeholder="1000"
                  className="w-full px-4 py-2 bg-gray-700 border border-gray-600 rounded-lg focus:outline-none focus:border-orange-500"
                />
              </div>
            </div>

            {!approvedForRental ? (
              <ApproveNFTButton
                nftAddress={selectedNFT.nftContract as Address}
                operator={CONTRACT_ADDRESSES.RENTAL_MARKETPLACE}
                tokenId={BigInt(selectedNFT.tokenId)}
                onSuccess={() => setApprovedForRental(true)}
                className="w-full"
              />
            ) : (
              <TransactionButton
                address={CONTRACT_ADDRESSES.RENTAL_MARKETPLACE}
                abi={RENTAL_MARKETPLACE_ABI}
                functionName="listForRent"
                args={[
                  selectedNFT.nftContract,
                  BigInt(selectedNFT.tokenId),
                  parseUnits(rentalPricePerBlock || '0', 6),
                  parseUnits(rentalCollateral || '0', 6),
                  BigInt(rentalMinBlocks || 0),
                  BigInt(rentalMaxBlocks || 0),
                ]}
                disabled={!rentalPricePerBlock || !rentalCollateral}
                onSuccess={() => {
                  closeModal();
                  handleRefresh();
                }}
                className="w-full bg-orange-600 hover:bg-orange-700"
              >
                List for Rent
              </TransactionButton>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
