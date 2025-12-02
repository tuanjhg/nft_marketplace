import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

const METADATA_DIR = path.join(__dirname, '../../metadata');

// Ensure metadata directory exists
if (!fs.existsSync(METADATA_DIR)) {
  fs.mkdirSync(METADATA_DIR, { recursive: true });
}

export interface NFTMetadata {
  name: string;
  description: string;
  image: string;
  external_url?: string;
  attributes?: Array<{
    trait_type: string;
    value: string | number;
    display_type?: string;
  }>;
}

/**
 * Generate a deterministic CID from content
 */
function generateCID(content: string): string {
  const hash = crypto.createHash('sha256').update(content).digest('hex');
  return `Qm${hash.slice(0, 44)}`; // Mimic IPFS CID format
}

/**
 * Upload metadata and return mock IPFS URI
 */
export function uploadMetadata(metadata: NFTMetadata): { uri: string; cid: string } {
  const content = JSON.stringify(metadata, null, 2);
  const cid = generateCID(content);
  
  const filePath = path.join(METADATA_DIR, `${cid}.json`);
  fs.writeFileSync(filePath, content);
  
  return {
    uri: `ipfs://${cid}`,
    cid,
  };
}

/**
 * Get metadata by CID
 */
export function getMetadata(cid: string): NFTMetadata | null {
  const filePath = path.join(METADATA_DIR, `${cid}.json`);
  
  if (!fs.existsSync(filePath)) {
    return null;
  }
  
  const content = fs.readFileSync(filePath, 'utf-8');
  return JSON.parse(content);
}

/**
 * Check if metadata exists
 */
export function metadataExists(cid: string): boolean {
  const filePath = path.join(METADATA_DIR, `${cid}.json`);
  return fs.existsSync(filePath);
}

/**
 * List all stored metadata CIDs
 */
export function listMetadata(): string[] {
  if (!fs.existsSync(METADATA_DIR)) {
    return [];
  }
  
  return fs.readdirSync(METADATA_DIR)
    .filter(f => f.endsWith('.json'))
    .map(f => f.replace('.json', ''));
}

/**
 * Resolve IPFS URI to HTTP URL (for frontend)
 */
export function resolveIPFSUri(uri: string, backendUrl: string = 'http://localhost:3001'): string {
  if (uri.startsWith('ipfs://')) {
    const cid = uri.replace('ipfs://', '');
    return `${backendUrl}/api/metadata/${cid}`;
  }
  return uri;
}

/**
 * Generate sample metadata for testing
 */
export function generateSampleMetadata(index: number): NFTMetadata {
  const names = ['Cosmic Ape', 'Digital Dream', 'Neon Punk', 'Pixel Warrior', 'Cyber Cat'];
  const descriptions = [
    'A unique piece from the cosmos',
    'Dreams rendered in digital form',
    'Punk aesthetics meet the future',
    'A brave warrior in pixel art',
    'A feline friend from cyberspace',
  ];
  
  return {
    name: `${names[index % names.length]} #${index}`,
    description: descriptions[index % descriptions.length],
    image: `https://picsum.photos/seed/${index}/400/400`,
    attributes: [
      { trait_type: 'Background', value: ['Red', 'Blue', 'Green', 'Purple', 'Gold'][index % 5] },
      { trait_type: 'Rarity', value: ['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary'][index % 5] },
      { trait_type: 'Power Level', value: (index + 1) * 10, display_type: 'number' },
    ],
  };
}
