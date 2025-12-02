import { Router } from 'express';
import { db } from '../services/db';

const router = Router();

// Get all active auctions
router.get('/', (req, res) => {
  const activeOnly = req.query.active !== 'false';
  const auctions = db.getAllAuctions(activeOnly);
  res.json({ auctions, count: auctions.length });
});

// Get auction by ID
router.get('/:id', (req, res) => {
  const auction = db.getAuction(req.params.id);
  if (!auction) {
    return res.status(404).json({ error: 'Auction not found' });
  }
  res.json(auction);
});

export default router;
