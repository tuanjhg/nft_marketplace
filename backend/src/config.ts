import dotenv from 'dotenv';
dotenv.config();

export const config = {
  port: parseInt(process.env.PORT || '3001'),
  rpcUrl: process.env.RPC_URL || 'http://127.0.0.1:8545',
  
  // Contract addresses
  contracts: {
    marketplace: process.env.MARKETPLACE_ADDRESS || '',
    directListings: process.env.DIRECT_LISTINGS_ADDRESS || '',
    englishAuctions: process.env.ENGLISH_AUCTIONS_ADDRESS || '',
    offers: process.env.OFFERS_ADDRESS || '',
    blend: process.env.BLEND_ADDRESS || '',
    bnpl: process.env.BNPL_ADDRESS || '',
    rentalMarketplace: process.env.RENTAL_MARKETPLACE_ADDRESS || '',
    nft721: process.env.NFT721_ADDRESS || '',
    rentableNFT: process.env.RENTABLE_NFT_ADDRESS || '',
    mockUSDC: process.env.MOCK_USDC_ADDRESS || '',
    mockDAI: process.env.MOCK_DAI_ADDRESS || '',
    mockWETH: process.env.MOCK_WETH_ADDRESS || '',
  },
  
  // Indexer settings
  indexer: {
    pollInterval: 5000, // 5 seconds
    startBlock: 0,
  },
};
