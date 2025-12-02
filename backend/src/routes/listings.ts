import { Router } from 'express';
import { db } from '../services/db';

const router = Router();

// Get all active listings
router.get('/', (req, res) => {
  const activeOnly = req.query.active !== 'false';
  const listings = db.getAllListings(activeOnly);
  res.json({ listings, count: listings.length });
});

// Get listing by ID
router.get('/:id', (req, res) => {
  const listing = db.getListing(req.params.id);
  if (!listing) {
    return res.status(404).json({ error: 'Listing not found' });
  }
  res.json(listing);
});

// Get listings by seller
router.get('/seller/:address', (req, res) => {
  const listings = db.getListingsByOwner(req.params.address);
  res.json({ listings, count: listings.length });
});

export default router;
