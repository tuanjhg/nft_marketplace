import express from 'express';
import cors from 'cors';
import { config } from './config';
import { indexer } from './services/indexer';
import { db } from './services/db';

// Routes
import listingsRouter from './routes/listings';
import auctionsRouter from './routes/auctions';
import loansRouter from './routes/loans';
import rentalsRouter from './routes/rentals';
import nftsRouter from './routes/nfts';
import metadataRouter from './routes/metadata';
import offersRouter from './routes/offers';

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// API Routes
app.use('/api/listings', listingsRouter);
app.use('/api/auctions', auctionsRouter);
app.use('/api/loans', loansRouter);
app.use('/api/rentals', rentalsRouter);
app.use('/api/nfts', nftsRouter);
app.use('/api/metadata', metadataRouter);
app.use('/api/offers', offersRouter);

// Health check
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    lastBlock: db.getLastProcessedBlock(),
    timestamp: Date.now() 
  });
});

// Stats endpoint
app.get('/api/stats', (req, res) => {
  res.json({
    listings: db.getAllListings().length,
    auctions: db.getAllAuctions().length,
    loans: db.getAllLoans().length,
    rentals: db.getAllRentals().length,
    rentalListings: db.getAllRentalListings().length,
    nfts: db.getAllNFTs().length,
    lastBlock: db.getLastProcessedBlock(),
  });
});

// Configure contracts endpoint
app.post('/api/config/contracts', (req, res) => {
  const addresses = req.body;
  
  indexer.initialize({
    directListings: addresses.directListings,
    englishAuctions: addresses.englishAuctions,
    offers: addresses.offers,
    blend: addresses.blend,
    rentalMarketplace: addresses.rentalMarketplace,
    nft721: addresses.nft721,
    rentableNFT: addresses.rentableNFT,
  });
  
  // Start indexer if not running
  indexer.start();
  
  res.json({ status: 'configured', addresses });
});

// Start server
app.listen(config.port, () => {
  console.log(`Backend server running on http://localhost:${config.port}`);
  console.log(`RPC URL: ${config.rpcUrl}`);
  
  // Initialize with any pre-configured addresses
  if (config.contracts.directListings) {
    indexer.initialize({
      directListings: config.contracts.directListings,
      englishAuctions: config.contracts.englishAuctions,
      offers: config.contracts.offers,
      blend: config.contracts.blend,
      rentalMarketplace: config.contracts.rentalMarketplace,
      nft721: config.contracts.nft721,
      rentableNFT: config.contracts.rentableNFT,
    });
    indexer.start();
  }
});
