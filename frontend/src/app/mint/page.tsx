'use client';

import { useState } from 'react';
import { useAccount } from 'wagmi';
import { TransactionButton } from '@/components';
import { NFT721_ABI } from '@/lib/abis';
import { CONTRACT_ADDRESSES } from '@/lib/contracts';
import { uploadMetadata } from '@/lib/api';

export default function MintPage() {
  const { address, isConnected } = useAccount();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [metadataUri, setMetadataUri] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [mintSuccess, setMintSuccess] = useState(false);
  const [mintError, setMintError] = useState<string | null>(null);
  const [nftType, setNftType] = useState<'standard' | 'rentable'>('standard');

  const handleUploadMetadata = async () => {
    if (!name) return;

    setIsUploading(true);
    try {
      const metadata = {
        name,
        description,
        image: imageUrl || `https://picsum.photos/seed/${Date.now()}/400/400`,
        attributes: [],
      };

      const result = await uploadMetadata(metadata);
      setMetadataUri(result.uri);
    } catch (error) {
      console.error('Failed to upload metadata:', error);
    } finally {
      setIsUploading(false);
    }
  };

  const resetForm = () => {
    setName('');
    setDescription('');
    setImageUrl('');
    setMetadataUri('');
    setMintSuccess(false);
    setMintError(null);
  };

  if (!isConnected) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="max-w-lg mx-auto text-center py-20">
          <h1 className="text-2xl font-bold mb-4">Connect Your Wallet</h1>
          <p className="text-gray-400">Please connect your wallet to mint NFTs</p>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="max-w-2xl mx-auto">
        <h1 className="text-3xl font-bold mb-2">Create NFT</h1>
        <p className="text-gray-400 mb-8">Mint a new NFT to the blockchain</p>

        {mintSuccess ? (
          <div className="bg-green-900/50 border border-green-500 rounded-xl p-6 text-center">
            <div className="text-6xl mb-4">🎉</div>
            <h2 className="text-2xl font-bold text-green-400 mb-2">
              NFT Minted Successfully!
            </h2>
            <p className="text-gray-300 mb-4">
              Your NFT has been minted and is now in your wallet.
            </p>
            <button
              onClick={resetForm}
              className="px-6 py-2 bg-green-600 hover:bg-green-700 rounded-lg font-medium transition-colors"
            >
              Mint Another
            </button>
          </div>
        ) : (
          <div className="bg-gray-800 rounded-xl p-6 space-y-6">
            {/* NFT Type Selection */}
            <div>
              <label className="block text-sm font-medium text-gray-400 mb-3">
                NFT Type
              </label>
              <div className="flex gap-4">
                <button
                  onClick={() => setNftType('standard')}
                  className={`flex-1 py-3 rounded-lg border transition-colors ${
                    nftType === 'standard'
                      ? 'border-blue-500 bg-blue-500/20 text-blue-400'
                      : 'border-gray-600 hover:border-gray-500'
                  }`}
                >
                  <div className="text-2xl mb-1">🖼️</div>
                  <div className="font-medium">Standard NFT</div>
                  <div className="text-xs text-gray-400">Basic ERC-721</div>
                </button>
                <button
                  onClick={() => setNftType('rentable')}
                  className={`flex-1 py-3 rounded-lg border transition-colors ${
                    nftType === 'rentable'
                      ? 'border-purple-500 bg-purple-500/20 text-purple-400'
                      : 'border-gray-600 hover:border-gray-500'
                  }`}
                >
                  <div className="text-2xl mb-1">🏠</div>
                  <div className="font-medium">Rentable NFT</div>
                  <div className="text-xs text-gray-400">ERC-4907</div>
                </button>
              </div>
            </div>

            {/* Name */}
            <div>
              <label className="block text-sm font-medium text-gray-400 mb-2">
                Name *
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Enter NFT name"
                className="w-full px-4 py-3 bg-gray-700 border border-gray-600 rounded-lg focus:outline-none focus:border-blue-500"
              />
            </div>

            {/* Description */}
            <div>
              <label className="block text-sm font-medium text-gray-400 mb-2">
                Description
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Enter NFT description"
                rows={3}
                className="w-full px-4 py-3 bg-gray-700 border border-gray-600 rounded-lg focus:outline-none focus:border-blue-500 resize-none"
              />
            </div>

            {/* Image URL */}
            <div>
              <label className="block text-sm font-medium text-gray-400 mb-2">
                Image URL (optional)
              </label>
              <input
                type="text"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="https://example.com/image.png"
                className="w-full px-4 py-3 bg-gray-700 border border-gray-600 rounded-lg focus:outline-none focus:border-blue-500"
              />
              <p className="text-xs text-gray-500 mt-1">
                Leave empty for a random placeholder image
              </p>
            </div>

            {/* Preview */}
            {(name || imageUrl) && (
              <div>
                <label className="block text-sm font-medium text-gray-400 mb-2">
                  Preview
                </label>
                <div className="bg-gray-700 rounded-lg p-4 flex gap-4">
                  <div className="w-24 h-24 bg-gray-600 rounded-lg flex items-center justify-center overflow-hidden">
                    {imageUrl ? (
                      <img
                        src={imageUrl}
                        alt="Preview"
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          (e.target as HTMLImageElement).src = '';
                          (e.target as HTMLImageElement).className = 'hidden';
                        }}
                      />
                    ) : (
                      <span className="text-4xl">🎨</span>
                    )}
                  </div>
                  <div>
                    <h3 className="font-semibold">{name || 'Untitled'}</h3>
                    <p className="text-sm text-gray-400 mt-1">
                      {description || 'No description'}
                    </p>
                    <span
                      className={`inline-block mt-2 px-2 py-0.5 text-xs rounded ${
                        nftType === 'rentable'
                          ? 'bg-purple-500/20 text-purple-400'
                          : 'bg-blue-500/20 text-blue-400'
                      }`}
                    >
                      {nftType === 'rentable' ? 'ERC-4907' : 'ERC-721'}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Step 1: Upload Metadata */}
            {!metadataUri && (
              <button
                onClick={handleUploadMetadata}
                disabled={!name || isUploading}
                className="w-full py-3 bg-gray-600 hover:bg-gray-500 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg font-medium transition-colors flex items-center justify-center gap-2"
              >
                {isUploading ? (
                  <>
                    <div className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full" />
                    Uploading...
                  </>
                ) : (
                  <>Step 1: Upload Metadata</>
                )}
              </button>
            )}

            {/* Step 2: Mint NFT */}
            {metadataUri && (
              <div className="space-y-4">
                <div className="bg-gray-700 rounded-lg p-3 text-sm">
                  <span className="text-gray-400">Metadata URI: </span>
                  <span className="font-mono text-green-400">{metadataUri}</span>
                </div>

                <TransactionButton
                  address={
                    nftType === 'rentable'
                      ? CONTRACT_ADDRESSES.RENTABLE_NFT
                      : CONTRACT_ADDRESSES.NFT721
                  }
                  abi={NFT721_ABI}
                  functionName="safeMint"
                  args={[address, metadataUri]}
                  onSuccess={() => {
                    setMintSuccess(true);
                    setMintError(null);
                  }}
                  onError={(error) => {
                    console.error('Mint error:', error);
                    setMintError(error.message || 'Transaction failed');
                  }}
                  className="w-full bg-blue-600 hover:bg-blue-700"
                >
                  Step 2: Mint NFT
                </TransactionButton>

                {mintError && (
                  <div className="mt-3 p-3 bg-red-900/50 border border-red-500 rounded-lg text-red-400 text-sm">
                    <strong>Error:</strong> {mintError}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Info Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-8">
          <div className="bg-gray-800 rounded-lg p-4">
            <h3 className="font-semibold flex items-center gap-2">
              <span>🖼️</span> Standard NFT
            </h3>
            <p className="text-sm text-gray-400 mt-2">
              Basic ERC-721 NFT. Can be bought, sold, and used as collateral for loans.
            </p>
          </div>
          <div className="bg-gray-800 rounded-lg p-4">
            <h3 className="font-semibold flex items-center gap-2">
              <span>🏠</span> Rentable NFT
            </h3>
            <p className="text-sm text-gray-400 mt-2">
              ERC-4907 NFT with rental support. Allows separating usage rights from
              ownership.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
