import { Router } from 'express';
import { db } from '../services/db';

const router = Router();

// Get all rental listings
router.get('/listings', (req, res) => {
  const activeOnly = req.query.active !== 'false';
  const listings = db.getAllRentalListings(activeOnly);
  res.json({ listings, count: listings.length });
});

// Get rental listing by ID
router.get('/listings/:id', (req, res) => {
  const listing = db.getRentalListing(req.params.id);
  if (!listing) {
    return res.status(404).json({ error: 'Rental listing not found' });
  }
  res.json(listing);
});

// Get all active rentals
router.get('/', (req, res) => {
  const activeOnly = req.query.active !== 'false';
  const rentals = db.getAllRentals(activeOnly);
  res.json({ rentals, count: rentals.length });
});

// Get rental by ID
router.get('/:id', (req, res) => {
  const rental = db.getRental(req.params.id);
  if (!rental) {
    return res.status(404).json({ error: 'Rental not found' });
  }
  res.json(rental);
});

// Get rentals by renter
router.get('/renter/:address', (req, res) => {
  const rentals = db.getRentalsByRenter(req.params.address);
  res.json({ rentals, count: rentals.length });
});

// Get rentals by owner
router.get('/owner/:address', (req, res) => {
  const rentals = db.getRentalsByOwner(req.params.address);
  res.json({ rentals, count: rentals.length });
});

export default router;
