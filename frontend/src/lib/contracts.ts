import { Address } from 'viem';

// Contract addresses - must match deployed addresses from backend/.env
export const contracts = {
  mockUSDC: process.env.NEXT_PUBLIC_MOCK_USDC_ADDRESS || '0x5FbDB2315678afecb367f032d93F642f64180aa3',
  mockDAI: process.env.NEXT_PUBLIC_MOCK_DAI_ADDRESS || '0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512',
  mockWETH: process.env.NEXT_PUBLIC_MOCK_WETH_ADDRESS || '0x9fE46736679d2D9a65F0992F2272dE9f3c7fa6e0',
  nft721: process.env.NEXT_PUBLIC_NFT721_ADDRESS || '0xCf7Ed3AccA5a467e9e704C703E8D87F634fB0Fc9',
  rentableNFT: process.env.NEXT_PUBLIC_RENTABLE_NFT_ADDRESS || '0xDc64a140Aa3E981100a9becA4E685f962f0cF6C9',
  marketplace: process.env.NEXT_PUBLIC_MARKETPLACE_ADDRESS || '0x5FC8d32690cc91D4c39d9d3abcBD16989F875707',
  directListings: process.env.NEXT_PUBLIC_DIRECT_LISTINGS_ADDRESS || '0x61c36a8d610163660E21a8b7359e1Cac0C9133e1',
  englishAuctions: process.env.NEXT_PUBLIC_ENGLISH_AUCTIONS_ADDRESS || '0x23dB4a08f2272df049a4932a4Cc3A6Dc1002B33E',
  offers: process.env.NEXT_PUBLIC_OFFERS_ADDRESS || '0x8EFa1819Ff5B279077368d44B593a4543280e402',
  blend: process.env.NEXT_PUBLIC_BLEND_ADDRESS || '0x0165878A594ca255338adfa4d48449f69242Eb8F',
  bnpl: process.env.NEXT_PUBLIC_BNPL_ADDRESS || '0xa513E6E4b8f2a923D98304ec87F64353C4D5C853',
  rentalMarketplace: process.env.NEXT_PUBLIC_RENTAL_MARKETPLACE_ADDRESS || '0x2279B7A0a67DB372996a5FaB50D91eAA73d2eBe6',
};

// Aliased export for backward compatibility
export const CONTRACT_ADDRESSES = {
  MARKETPLACE: contracts.marketplace as Address,
  DIRECT_LISTINGS: contracts.directListings as Address,
  ENGLISH_AUCTIONS: contracts.englishAuctions as Address,
  BLEND: contracts.blend as Address,
  BNPL: contracts.bnpl as Address,
  RENTAL_MARKETPLACE: contracts.rentalMarketplace as Address,
  NFT721: contracts.nft721 as Address,
  RENTABLE_NFT: contracts.rentableNFT as Address,
  MOCK_USDC: contracts.mockUSDC as Address,
  MOCK_DAI: contracts.mockDAI as Address,
  MOCK_WETH: contracts.mockWETH as Address,
};

export const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';

// Currency metadata
export const currencies: Record<string, { symbol: string; decimals: number; name: string; address: Address }> = {
  [contracts.mockUSDC.toLowerCase()]: { symbol: 'USDC', decimals: 6, name: 'USD Coin', address: contracts.mockUSDC as Address },
  [contracts.mockDAI.toLowerCase()]: { symbol: 'DAI', decimals: 18, name: 'Dai Stablecoin', address: contracts.mockDAI as Address },
  [contracts.mockWETH.toLowerCase()]: { symbol: 'WETH', decimals: 18, name: 'Wrapped Ether', address: contracts.mockWETH as Address },
};

export function getCurrencyInfo(address: string) {
  const normalized = address.toLowerCase();
  return currencies[normalized] || { symbol: 'UNKNOWN', decimals: 18, name: 'Unknown Token', address: address as Address };
}

export function getCurrencyAddress(symbol: 'USDC' | 'DAI' | 'WETH'): Address {
  switch (symbol) {
    case 'USDC':
      return CONTRACT_ADDRESSES.MOCK_USDC;
    case 'DAI':
      return CONTRACT_ADDRESSES.MOCK_DAI;
    case 'WETH':
      return CONTRACT_ADDRESSES.MOCK_WETH;
  }
}

export function formatCurrency(amount: bigint | string, currencySymbol: string): string {
  const value = typeof amount === 'string' ? BigInt(amount) : amount;
  const decimals = currencySymbol === 'USDC' ? 6 : 18;
  const divisor = BigInt(10 ** decimals);
  const intPart = value / divisor;
  const fracPart = value % divisor;
  const fracStr = fracPart.toString().padStart(decimals, '0').slice(0, 4);
  return `${intPart}.${fracStr} ${currencySymbol}`;
}
