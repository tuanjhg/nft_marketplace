'use client';

import { useState } from 'react';
import { useAccount, useReadContract } from 'wagmi';
import { useLoans, useListings } from '@/lib/hooks';
import { Modal, TransactionButton, ApproveButton, LoanHealthBar, AuctionCountdown } from '@/components';
import { BLEND_ABI, BNPL_ABI, ERC20_ABI } from '@/lib/abis';
import { CONTRACT_ADDRESSES, formatCurrency, getCurrencyAddress } from '@/lib/contracts';
import { Address, parseUnits } from 'viem';

type Tab = 'borrow' | 'bnpl' | 'my-loans';

export default function LendPage() {
  const [activeTab, setActiveTab] = useState<Tab>('borrow');
  const [selectedNFT, setSelectedNFT] = useState<any>(null);
  const [selectedListing, setSelectedListing] = useState<any>(null);
  const [selectedLoan, setSelectedLoan] = useState<any>(null);
  
  const [loanAmount, setLoanAmount] = useState('');
  const [interestRate, setInterestRate] = useState('10'); // 10% APR default
  const [currency, setCurrency] = useState<'USDC' | 'DAI' | 'WETH'>('USDC');
  const [downPayment, setDownPayment] = useState('');

  const { address } = useAccount();
  const { data: loans, refetch: refetchLoans } = useLoans();
  const { data: listings, refetch: refetchListings } = useListings();

  const myLoans = loans?.filter(
    (loan: any) => loan.borrower?.toLowerCase() === address?.toLowerCase()
  );

  const handleRefresh = () => {
    refetchLoans();
    refetchListings();
  };

  // Calculate loan health factor (simplified)
  const calculateHealthFactor = (loan: any): number => {
    // In reality, would fetch floor price from oracle
    // For demo, assume NFT is worth 1.5x the loan amount
    const collateralValue = Number(loan.principal) * 1.5;
    const debtValue = Number(loan.principal);
    return collateralValue / debtValue;
  };

  return (
    <div className="container mx-auto px-4 py-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold">NFT Lending</h1>
          <p className="text-gray-400 mt-2">
            Borrow against NFTs or buy with BNPL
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

      {/* Tabs */}
      <div className="flex gap-4 mb-8 border-b border-gray-700">
        {(['borrow', 'bnpl', 'my-loans'] as Tab[]).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-2 font-medium capitalize transition-colors ${
              activeTab === tab
                ? 'text-blue-500 border-b-2 border-blue-500'
                : 'text-gray-400 hover:text-gray-200'
            }`}
          >
            {tab === 'my-loans' ? 'My Loans' : tab === 'bnpl' ? 'Buy Now Pay Later' : 'Borrow'}
          </button>
        ))}
      </div>

      {/* Borrow Tab */}
      {activeTab === 'borrow' && (
        <div className="space-y-6">
          <div className="bg-gray-800 rounded-xl p-6">
            <h2 className="text-xl font-semibold mb-4">How Blend Lending Works</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-gray-700 rounded-lg p-4">
                <div className="text-3xl mb-2">1️⃣</div>
                <h3 className="font-medium">Collateralize NFT</h3>
                <p className="text-sm text-gray-400 mt-1">
                  Lock your NFT as collateral to borrow funds
                </p>
              </div>
              <div className="bg-gray-700 rounded-lg p-4">
                <div className="text-3xl mb-2">2️⃣</div>
                <h3 className="font-medium">No Expiry</h3>
                <p className="text-sm text-gray-400 mt-1">
                  Perpetual loans - repay anytime without deadlines
                </p>
              </div>
              <div className="bg-gray-700 rounded-lg p-4">
                <div className="text-3xl mb-2">3️⃣</div>
                <h3 className="font-medium">Refinance Auction</h3>
                <p className="text-sm text-gray-400 mt-1">
                  Lenders can start a 10-min auction to refinance or exit
                </p>
              </div>
            </div>
          </div>

          <div className="bg-gray-800 rounded-xl p-6">
            <h3 className="text-lg font-semibold mb-4">Create New Loan</h3>
            <p className="text-gray-400 mb-4">
              Select an NFT from your portfolio to use as collateral
            </p>
            <a
              href="/portfolio"
              className="inline-block px-6 py-2 bg-blue-600 hover:bg-blue-700 rounded-lg font-medium transition-colors"
            >
              Go to Portfolio →
            </a>
          </div>
        </div>
      )}

      {/* BNPL Tab */}
      {activeTab === 'bnpl' && (
        <div className="space-y-6">
          <div className="bg-gray-800 rounded-xl p-6">
            <h2 className="text-xl font-semibold mb-4">Buy Now Pay Later</h2>
            <p className="text-gray-400">
              Purchase NFTs with a down payment. The NFT becomes your collateral for the remaining balance.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {listings?.map((listing: any, index: number) => (
              <div
                key={listing.id ?? `listing-${index}`}
                className="bg-gray-800 rounded-xl overflow-hidden border border-gray-700 hover:border-gray-600 transition-colors"
              >
                <div className="aspect-square bg-gray-700 flex items-center justify-center">
                  <span className="text-6xl">🖼️</span>
                </div>
                <div className="p-4">
                  <h3 className="font-semibold">Token #{listing.tokenId}</h3>
                  <div className="mt-2 space-y-1 text-sm text-gray-400">
                    <div className="flex justify-between">
                      <span>Price</span>
                      <span className="text-white">
                        {formatCurrency(listing.price, listing.currency)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Min Down Payment</span>
                      <span className="text-green-400">
                        {formatCurrency(BigInt(listing.price) / 5n, listing.currency)} (20%)
                      </span>
                    </div>
                  </div>
                  <button
                    onClick={() => setSelectedListing(listing)}
                    className="w-full mt-4 py-2 bg-green-600 hover:bg-green-700 rounded-lg font-medium transition-colors"
                  >
                    Buy with BNPL
                  </button>
                </div>
              </div>
            ))}
          </div>

          {(!listings || listings.length === 0) && (
            <div className="text-center py-20 text-gray-400">
              <p className="text-xl">No listings available for BNPL</p>
            </div>
          )}
        </div>
      )}

      {/* My Loans Tab */}
      {activeTab === 'my-loans' && (
        <div className="space-y-6">
          {myLoans && myLoans.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {myLoans.map((loan: any, index: number) => (
                <div
                  key={loan.id ?? `loan-${index}`}
                  className="bg-gray-800 rounded-xl p-6 border border-gray-700"
                >
                  <div className="flex justify-between items-start mb-4">
                    <div>
                      <h3 className="font-semibold">Loan #{loan.id}</h3>
                      <p className="text-sm text-gray-400">Token #{loan.tokenId}</p>
                    </div>
                    <span
                      className={`px-2 py-1 text-xs rounded ${
                        loan.state === 0
                          ? 'bg-green-500/20 text-green-400'
                          : loan.state === 1
                          ? 'bg-yellow-500/20 text-yellow-400'
                          : 'bg-red-500/20 text-red-400'
                      }`}
                    >
                      {loan.state === 0 ? 'Active' : loan.state === 1 ? 'Auction' : 'Closed'}
                    </span>
                  </div>

                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-gray-400">Principal</span>
                      <span>{formatCurrency(loan.principal, loan.currency)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-400">Interest Rate</span>
                      <span>{loan.interestRateBps / 100}% APR</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-400">Lender</span>
                      <span className="font-mono text-xs">
                        {loan.lender?.slice(0, 6)}...{loan.lender?.slice(-4)}
                      </span>
                    </div>
                  </div>

                  <LoanHealthBar
                    healthFactor={calculateHealthFactor(loan)}
                    className="mt-4"
                  />

                  {loan.state === 1 && loan.auctionEndTime && (
                    <div className="mt-4 p-3 bg-yellow-900/30 rounded-lg">
                      <div className="flex justify-between items-center">
                        <span className="text-yellow-400 text-sm">Refinance Auction</span>
                        <AuctionCountdown endTime={Number(loan.auctionEndTime)} />
                      </div>
                    </div>
                  )}

                  <div className="flex gap-2 mt-4">
                    <button
                      onClick={() => setSelectedLoan(loan)}
                      className="flex-1 py-2 bg-blue-600 hover:bg-blue-700 rounded-lg font-medium transition-colors"
                    >
                      Repay
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-20 text-gray-400">
              <p className="text-xl">No active loans</p>
              <p className="mt-2">Borrow against your NFTs to get started!</p>
            </div>
          )}
        </div>
      )}

      {/* BNPL Modal */}
      <Modal
        isOpen={!!selectedListing}
        onClose={() => {
          setSelectedListing(null);
          setDownPayment('');
        }}
        title="Buy Now Pay Later"
      >
        {selectedListing && (
          <div className="space-y-4">
            <div className="bg-gray-700 rounded-lg p-4">
              <div className="flex justify-between mb-2">
                <span className="text-gray-400">NFT Price</span>
                <span>{formatCurrency(selectedListing.price, selectedListing.currency)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">Min Down Payment (20%)</span>
                <span className="text-green-400">
                  {formatCurrency(BigInt(selectedListing.price) / 5n, selectedListing.currency)}
                </span>
              </div>
            </div>

            <div>
              <label className="block text-sm text-gray-400 mb-2">Down Payment</label>
              <input
                type="text"
                value={downPayment}
                onChange={(e) => setDownPayment(e.target.value)}
                placeholder="Enter down payment amount"
                className="w-full px-4 py-2 bg-gray-700 border border-gray-600 rounded-lg focus:outline-none focus:border-blue-500"
              />
            </div>

            <div className="bg-gray-700 rounded-lg p-4 text-sm">
              <div className="flex justify-between mb-2">
                <span className="text-gray-400">Loan Amount</span>
                <span>
                  {downPayment
                    ? formatCurrency(
                        BigInt(selectedListing.price) -
                          parseUnits(downPayment, selectedListing.currency === 'USDC' ? 6 : 18),
                        selectedListing.currency
                      )
                    : '-'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">Est. Interest Rate</span>
                <span>10% APR</span>
              </div>
            </div>

            <TransactionButton
              address={CONTRACT_ADDRESSES.BNPL}
              abi={BNPL_ABI}
              functionName="buyWithLoan"
              args={[
                BigInt(selectedListing.id),
                parseUnits(downPayment || '0', selectedListing.currency === 'USDC' ? 6 : 18),
                1000, // 10% interest rate in bps
              ]}
              disabled={!downPayment}
              onSuccess={() => {
                setSelectedListing(null);
                setDownPayment('');
                handleRefresh();
              }}
              className="w-full bg-green-600 hover:bg-green-700"
            >
              Complete BNPL Purchase
            </TransactionButton>
          </div>
        )}
      </Modal>

      {/* Repay Modal */}
      <Modal
        isOpen={!!selectedLoan}
        onClose={() => setSelectedLoan(null)}
        title="Repay Loan"
      >
        {selectedLoan && (
          <div className="space-y-4">
            <div className="bg-gray-700 rounded-lg p-4">
              <div className="flex justify-between mb-2">
                <span className="text-gray-400">Principal</span>
                <span>{formatCurrency(selectedLoan.principal, selectedLoan.currency)}</span>
              </div>
              <div className="flex justify-between mb-2">
                <span className="text-gray-400">Interest Rate</span>
                <span>{selectedLoan.interestRateBps / 100}% APR</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">Est. Total Repayment</span>
                <span className="font-semibold">
                  {formatCurrency(
                    BigInt(selectedLoan.principal) +
                      (BigInt(selectedLoan.principal) * BigInt(selectedLoan.interestRateBps)) / 10000n,
                    selectedLoan.currency
                  )}
                </span>
              </div>
            </div>

            <p className="text-sm text-gray-400">
              Repaying this loan will return your NFT collateral to your wallet.
            </p>

            <TransactionButton
              address={CONTRACT_ADDRESSES.BLEND}
              abi={BLEND_ABI}
              functionName="repayLoan"
              args={[BigInt(selectedLoan.id)]}
              onSuccess={() => {
                setSelectedLoan(null);
                handleRefresh();
              }}
              className="w-full bg-blue-600 hover:bg-blue-700"
            >
              Repay & Reclaim NFT
            </TransactionButton>
          </div>
        )}
      </Modal>
    </div>
  );
}
