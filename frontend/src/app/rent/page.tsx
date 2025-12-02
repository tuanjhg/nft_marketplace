'use client';

import { useState } from 'react';
import { useAccount } from 'wagmi';
import { useRentals } from '@/lib/hooks';
import { Modal, TransactionButton, CollateralBar, CountdownTimer } from '@/components';
import { RENTAL_MARKETPLACE_ABI } from '@/lib/abis';
import { CONTRACT_ADDRESSES, formatCurrency } from '@/lib/contracts';
import { parseUnits } from 'viem';

type Tab = 'available' | 'my-rentals';

export default function RentPage() {
  const [activeTab, setActiveTab] = useState<Tab>('available');
  const [selectedRental, setSelectedRental] = useState<any>(null);
  const [rentalBlocks, setRentalBlocks] = useState('');
  const [showEndModal, setShowEndModal] = useState(false);
  const [selectedActiveRental, setSelectedActiveRental] = useState<any>(null);

  const { address } = useAccount();
  const { data: rentals, refetch: refetchRentals } = useRentals();

  // Filter rentals
  const availableRentals = rentals?.listings?.filter((r: any) => r.active) || [];
  const myActiveRentals = rentals?.activeRentals?.filter(
    (r: any) => r.renter?.toLowerCase() === address?.toLowerCase()
  ) || [];

  const handleRefresh = () => {
    refetchRentals();
  };

  // Calculate rental cost
  const calculateCost = (pricePerBlock: string | undefined, blocks: string): bigint => {
    if (!blocks || !pricePerBlock) return 0n;
    try {
      return BigInt(pricePerBlock) * BigInt(blocks);
    } catch {
      return 0n;
    }
  };

  // Estimate blocks remaining based on current block
  const estimateBlocksRemaining = (rental: any): number => {
    if (!rental.startBlock || !rental.maxBlocks) return 0;
    // For demo, assume 12 seconds per block
    const currentBlock = Math.floor(Date.now() / 12000);
    const endBlock = Number(rental.startBlock) + Number(rental.maxBlocks);
    return Math.max(0, endBlock - currentBlock);
  };

  return (
    <div className="container mx-auto px-4 py-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold">NFT Rentals</h1>
          <p className="text-gray-400 mt-2">
            Rent NFTs for temporary usage rights (ERC-4907)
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

      {/* Info Banner */}
      <div className="bg-gradient-to-r from-purple-900/50 to-blue-900/50 rounded-xl p-6 mb-8 border border-purple-500/30">
        <h2 className="text-xl font-semibold mb-2">How NFT Rentals Work</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4">
          <div className="flex items-start gap-3">
            <span className="text-2xl">🔑</span>
            <div>
              <h3 className="font-medium">Separate Rights</h3>
              <p className="text-sm text-gray-400">
                ERC-4907 separates ownership from usage rights
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <span className="text-2xl">⏱️</span>
            <div>
              <h3 className="font-medium">Per-Block Billing</h3>
              <p className="text-sm text-gray-400">
                Pay only for the blocks you use
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <span className="text-2xl">💰</span>
            <div>
              <h3 className="font-medium">Collateral Protected</h3>
              <p className="text-sm text-gray-400">
                Deposit collateral, unused portion refunded
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-4 mb-8 border-b border-gray-700">
        {(['available', 'my-rentals'] as Tab[]).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-2 font-medium capitalize transition-colors ${
              activeTab === tab
                ? 'text-blue-500 border-b-2 border-blue-500'
                : 'text-gray-400 hover:text-gray-200'
            }`}
          >
            {tab === 'my-rentals' ? 'My Rentals' : 'Available'}
          </button>
        ))}
      </div>

      {/* Available Rentals */}
      {activeTab === 'available' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {availableRentals.map((rental: any, index: number) => (
            <div
              key={rental.id ?? `rental-${index}`}
              className="bg-gray-800 rounded-xl overflow-hidden border border-gray-700 hover:border-purple-500/50 transition-colors"
            >
              <div className="aspect-square bg-gray-700 flex items-center justify-center relative">
                <span className="text-6xl">🏠</span>
                <span className="absolute top-2 right-2 px-2 py-1 bg-purple-600 text-xs rounded">
                  ERC-4907
                </span>
              </div>
              <div className="p-4">
                <h3 className="font-semibold">Token #{rental.tokenId}</h3>
                <div className="mt-2 space-y-1 text-sm text-gray-400">
                  <div className="flex justify-between">
                    <span>Price per Block</span>
                    <span className="text-white">
                      {formatCurrency(rental.pricePerBlock, 'USDC')}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Min/Max Blocks</span>
                    <span className="text-white">
                      {rental.minBlocks} - {rental.maxBlocks}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Collateral Required</span>
                    <span className="text-yellow-400">
                      {formatCurrency(rental.collateralRequired, 'USDC')}
                    </span>
                  </div>
                </div>
                <button
                  onClick={() => setSelectedRental(rental)}
                  className="w-full mt-4 py-2 bg-purple-600 hover:bg-purple-700 rounded-lg font-medium transition-colors"
                >
                  Rent Now
                </button>
              </div>
            </div>
          ))}

          {availableRentals.length === 0 && (
            <div className="col-span-full text-center py-20 text-gray-400">
              <p className="text-xl">No rentals available</p>
              <p className="mt-2">List your ERC-4907 NFTs for rent from your portfolio!</p>
            </div>
          )}
        </div>
      )}

      {/* My Rentals */}
      {activeTab === 'my-rentals' && (
        <div className="space-y-6">
          {myActiveRentals.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {myActiveRentals.map((rental: any, index: number) => (
                <div
                  key={rental.id ?? `my-rental-${index}`}
                  className="bg-gray-800 rounded-xl p-6 border border-gray-700"
                >
                  <div className="flex justify-between items-start mb-4">
                    <div>
                      <h3 className="font-semibold">Rental #{rental.listingId}</h3>
                      <p className="text-sm text-gray-400">Token #{rental.tokenId}</p>
                    </div>
                    <span className="px-2 py-1 text-xs rounded bg-purple-500/20 text-purple-400">
                      Active
                    </span>
                  </div>

                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-gray-400">Started at Block</span>
                      <span>{rental.startBlock ?? 'N/A'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-400">Est. Blocks Remaining</span>
                      <span>{estimateBlocksRemaining(rental)}</span>
                    </div>
                  </div>

                  <CollateralBar
                    deposited={BigInt(rental.collateralDeposited ?? '0')}
                    used={BigInt(rental.collateralWithdrawn ?? '0')}
                    className="mt-4"
                  />

                  <button
                    onClick={() => {
                      setSelectedActiveRental(rental);
                      setShowEndModal(true);
                    }}
                    className="w-full mt-4 py-2 bg-red-600 hover:bg-red-700 rounded-lg font-medium transition-colors"
                  >
                    End Rental
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-20 text-gray-400">
              <p className="text-xl">No active rentals</p>
              <p className="mt-2">Rent an NFT to get started!</p>
            </div>
          )}
        </div>
      )}

      {/* Rent Modal */}
      <Modal
        isOpen={!!selectedRental}
        onClose={() => {
          setSelectedRental(null);
          setRentalBlocks('');
        }}
        title="Rent NFT"
      >
        {selectedRental && (
          <div className="space-y-4">
            <div className="bg-gray-700 rounded-lg p-4">
              <div className="flex justify-between mb-2">
                <span className="text-gray-400">Token</span>
                <span>#{selectedRental.tokenId}</span>
              </div>
              <div className="flex justify-between mb-2">
                <span className="text-gray-400">Price per Block</span>
                <span>{formatCurrency(selectedRental.pricePerBlock, 'USDC')}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">Collateral Required</span>
                <span className="text-yellow-400">
                  {formatCurrency(selectedRental.collateralRequired, 'USDC')}
                </span>
              </div>
            </div>

            <div>
              <label className="block text-sm text-gray-400 mb-2">
                Number of Blocks ({selectedRental.minBlocks} - {selectedRental.maxBlocks})
              </label>
              <input
                type="number"
                value={rentalBlocks}
                onChange={(e) => setRentalBlocks(e.target.value)}
                min={selectedRental.minBlocks}
                max={selectedRental.maxBlocks}
                placeholder={`Min: ${selectedRental.minBlocks}`}
                className="w-full px-4 py-2 bg-gray-700 border border-gray-600 rounded-lg focus:outline-none focus:border-purple-500"
              />
            </div>

            <div className="bg-gray-700 rounded-lg p-4 text-sm">
              <div className="flex justify-between mb-2">
                <span className="text-gray-400">Rental Cost</span>
                <span>
                  {formatCurrency(
                    calculateCost(selectedRental.pricePerBlock, rentalBlocks),
                    'USDC'
                  )}
                </span>
              </div>
              <div className="flex justify-between mb-2">
                <span className="text-gray-400">+ Collateral</span>
                <span>{formatCurrency(selectedRental.collateralRequired ?? '0', 'USDC')}</span>
              </div>
              <div className="flex justify-between font-semibold border-t border-gray-600 pt-2 mt-2">
                <span>Total Required</span>
                <span>
                  {formatCurrency(
                    calculateCost(selectedRental.pricePerBlock, rentalBlocks) +
                      BigInt(selectedRental.collateralRequired ?? '0'),
                    'USDC'
                  )}
                </span>
              </div>
            </div>

            <p className="text-xs text-gray-400">
              * Unused collateral will be refunded when rental ends
            </p>

            <TransactionButton
              address={CONTRACT_ADDRESSES.RENTAL_MARKETPLACE}
              abi={RENTAL_MARKETPLACE_ABI}
              functionName="rent"
              args={[BigInt(selectedRental.id ?? 0), BigInt(rentalBlocks || '0')]}
              disabled={
                !rentalBlocks ||
                !selectedRental.id ||
                Number(rentalBlocks) < (selectedRental.minBlocks ?? 0) ||
                Number(rentalBlocks) > (selectedRental.maxBlocks ?? 0)
              }
              onSuccess={() => {
                setSelectedRental(null);
                setRentalBlocks('');
                handleRefresh();
              }}
              className="w-full bg-purple-600 hover:bg-purple-700"
            >
              Confirm Rental
            </TransactionButton>
          </div>
        )}
      </Modal>

      {/* End Rental Modal */}
      <Modal
        isOpen={showEndModal}
        onClose={() => {
          setShowEndModal(false);
          setSelectedActiveRental(null);
        }}
        title="End Rental"
      >
        {selectedActiveRental && (
          <div className="space-y-4">
            <div className="bg-gray-700 rounded-lg p-4">
              <p className="text-gray-300">
                Are you sure you want to end this rental? Any remaining collateral
                after deducting accrued rent will be refunded.
              </p>
            </div>

            <div className="bg-gray-700 rounded-lg p-4 text-sm">
              <div className="flex justify-between mb-2">
                <span className="text-gray-400">Collateral Deposited</span>
                <span>
                  {formatCurrency(selectedActiveRental.collateralDeposited ?? '0', 'USDC')}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">Already Withdrawn</span>
                <span className="text-red-400">
                  -{formatCurrency(selectedActiveRental.collateralWithdrawn ?? '0', 'USDC')}
                </span>
              </div>
            </div>

            <TransactionButton
              address={CONTRACT_ADDRESSES.RENTAL_MARKETPLACE}
              abi={RENTAL_MARKETPLACE_ABI}
              functionName="endRental"
              args={[BigInt(selectedActiveRental.listingId ?? 0)]}
              disabled={!selectedActiveRental.listingId}
              onSuccess={() => {
                setShowEndModal(false);
                setSelectedActiveRental(null);
                handleRefresh();
              }}
              className="w-full bg-red-600 hover:bg-red-700"
            >
              End Rental & Reclaim Collateral
            </TransactionButton>
          </div>
        )}
      </Modal>
    </div>
  );
}
