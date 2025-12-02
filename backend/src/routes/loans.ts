import { Router } from 'express';
import { db } from '../services/db';

const router = Router();

// Get all active loans
router.get('/', (req, res) => {
  const activeOnly = req.query.active !== 'false';
  const loans = db.getAllLoans(activeOnly);
  res.json({ loans, count: loans.length });
});

// Get loan by ID
router.get('/:id', (req, res) => {
  const loan = db.getLoan(req.params.id);
  if (!loan) {
    return res.status(404).json({ error: 'Loan not found' });
  }
  res.json(loan);
});

// Get loans by borrower
router.get('/borrower/:address', (req, res) => {
  const loans = db.getLoansByBorrower(req.params.address);
  res.json({ loans, count: loans.length });
});

// Get loans by lender
router.get('/lender/:address', (req, res) => {
  const loans = db.getLoansByLender(req.params.address);
  res.json({ loans, count: loans.length });
});

// Get loan by NFT
router.get('/nft/:contract/:tokenId', (req, res) => {
  const loan = db.getLoanByNFT(req.params.contract, req.params.tokenId);
  if (!loan) {
    return res.status(404).json({ error: 'No active loan for this NFT' });
  }
  res.json(loan);
});

export default router;
