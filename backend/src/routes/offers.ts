import { Router, Request, Response } from 'express';
import { db } from '../services/db';

const router = Router();

// Get all offers
router.get('/', (req: Request, res: Response) => {
  const allOffers = Array.from(db.offers.values());
  res.json({ offers: allOffers, count: allOffers.length });
});

// Get offer by ID
router.get('/:id', (req: Request, res: Response) => {
  const offer = db.getOffer(req.params.id);
  if (!offer) {
    return res.status(404).json({ error: 'Offer not found' });
  }
  res.json(offer);
});

// Get offers for an NFT
router.get('/nft/:contract/:tokenId', (req: Request, res: Response) => {
  const offers = db.getOffersByNFT(req.params.contract, req.params.tokenId);
  res.json({ offers, count: offers.length });
});

export default router;
