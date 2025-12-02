'use client';

import { NFT, Listing } from '@/lib/api';
import { formatCurrency } from '@/lib/contracts';

interface NFTCardProps {
  nft?: NFT;
  listing?: Listing;
  showPrice?: boolean;
  onBuy?: () => void;
  onList?: () => void;
  onRent?: () => void;
  onBorrow?: () => void;
  isLoading?: boolean;
}

export function NFTCard({
  nft,
  listing,
  showPrice = true,
  onBuy,
  onList,
  onRent,
  onBorrow,
  isLoading,
}: NFTCardProps) {
  const imageUrl = nft?.image || `https://picsum.photos/seed/${nft?.tokenId || '0'}/400/400`;
  const name = nft?.name || `NFT #${nft?.tokenId || listing?.tokenId}`;
  
  // Format price if listing exists
  const priceDisplay = listing ? formatCurrency(listing.price, 6) : null; // Assuming USDC (6 decimals)
  
  return (
    <div className="bg-gray-800 rounded-xl overflow-hidden border border-gray-700 hover:border-blue-500 transition-all hover:shadow-lg hover:shadow-blue-500/10">
      {/* Image */}
      <div className="aspect-square relative bg-gray-700">
        <img
          src={imageUrl}
          alt={name}
          className="w-full h-full object-cover"
          onError={(e) => {
            (e.target as HTMLImageElement).src = `https://picsum.photos/seed/${nft?.tokenId || '0'}/400/400`;
          }}
        />
        {nft?.isRentable && (
          <span className="absolute top-2 right-2 bg-purple-500 text-white text-xs px-2 py-1 rounded-full">
            Rentable
          </span>
        )}
      </div>

      {/* Info */}
      <div className="p-4">
        <h3 className="font-semibold text-lg truncate">{name}</h3>
        {nft?.description && (
          <p className="text-gray-400 text-sm mt-1 line-clamp-2">{nft.description}</p>
        )}
        
        {/* Price */}
        {showPrice && listing && (
          <div className="mt-3 flex items-center justify-between">
            <div>
              <p className="text-gray-400 text-xs">Price</p>
              <p className="font-bold text-lg">{priceDisplay} USDC</p>
            </div>
          </div>
        )}

        {/* Actions */}
        <div className="mt-4 flex gap-2">
          {onBuy && (
            <button
              onClick={onBuy}
              disabled={isLoading}
              className="flex-1 bg-blue-500 hover:bg-blue-600 disabled:bg-blue-500/50 text-white py-2 px-4 rounded-lg font-medium transition-colors"
            >
              {isLoading ? 'Processing...' : 'Buy Now'}
            </button>
          )}
          {onList && (
            <button
              onClick={onList}
              disabled={isLoading}
              className="flex-1 bg-gray-600 hover:bg-gray-500 disabled:bg-gray-600/50 text-white py-2 px-4 rounded-lg font-medium transition-colors"
            >
              List for Sale
            </button>
          )}
          {onRent && (
            <button
              onClick={onRent}
              disabled={isLoading}
              className="flex-1 bg-purple-500 hover:bg-purple-600 disabled:bg-purple-500/50 text-white py-2 px-4 rounded-lg font-medium transition-colors"
            >
              Rent
            </button>
          )}
          {onBorrow && (
            <button
              onClick={onBorrow}
              disabled={isLoading}
              className="flex-1 bg-green-500 hover:bg-green-600 disabled:bg-green-500/50 text-white py-2 px-4 rounded-lg font-medium transition-colors"
            >
              Borrow
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
