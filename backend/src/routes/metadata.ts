import { Router, Request, Response } from 'express';
import { uploadMetadata, getMetadata, listMetadata, NFTMetadata } from '../services/ipfs';

const router = Router();

// Upload metadata
router.post('/', (req: Request, res: Response) => {
  try {
    const metadata: NFTMetadata = req.body;
    
    if (!metadata.name || !metadata.description || !metadata.image) {
      return res.status(400).json({ 
        error: 'Missing required fields: name, description, image' 
      });
    }

    const result = uploadMetadata(metadata);
    res.json(result);
  } catch (error) {
    console.error('Error uploading metadata:', error);
    res.status(500).json({ error: 'Failed to upload metadata' });
  }
});

// Get metadata by CID
router.get('/:cid', (req: Request, res: Response) => {
  const metadata = getMetadata(req.params.cid);
  
  if (!metadata) {
    return res.status(404).json({ error: 'Metadata not found' });
  }

  res.json(metadata);
});

// List all metadata CIDs
router.get('/', (req: Request, res: Response) => {
  const cids = listMetadata();
  res.json({ cids, count: cids.length });
});

export default router;
