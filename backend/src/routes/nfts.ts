import { Router } from 'express';
import { db } from '../services/db';

const router = Router();

// Get all NFTs
router.get('/', (req, res) => {
  const nfts = db.getAllNFTs();
  res.json({ nfts, count: nfts.length });
});

// Get NFTs by owner
router.get('/owner/:address', (req, res) => {
  const nfts = db.getNFTsByOwner(req.params.address);
  res.json({ nfts, count: nfts.length });
});

// Get specific NFT
router.get('/:contract/:tokenId', (req, res) => {
  const nft = db.getNFT(req.params.contract, req.params.tokenId);
  if (!nft) {
    return res.status(404).json({ error: 'NFT not found' });
  }
  res.json(nft);
});

export default router;
