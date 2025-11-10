# MarketplaceV2 - Enhanced Features

## New Features

### 1. ERC-20 Listing Fee Support
Users can now pay listing fees using ERC-20 tokens instead of native currency (MATIC).

**Benefits:**
- More flexible payment options
- Enables marketplace-specific token economy
- Reduces gas costs when users hold marketplace tokens

**How it works:**
- Contract owner sets the ERC-20 token address and amount via `setListingFeeToken(address, amount)`
- Users can choose to pay with ERC-20 or native currency when listing
- Users must approve the marketplace to spend their tokens before listing

### 2. Lazy Minting
NFTs are minted at the time of listing, not before. This saves gas for creators.

**Benefits:**
- Creators don't pay gas to mint unless they're ready to list
- Combines minting + listing in one transaction
- Reduces failed transactions (mint without listing)

**How it works:**
- Call `lazyMintAndList(tokenURI, price, payWithToken)` instead of separate mint + list
- The NFT is minted and immediately listed for sale
- Marketplace receives the NFT and holds it until sold

## Contract Changes

### MarketplaceV2.sol

**New Functions:**
```solidity
// Configure ERC-20 token for listing fees
function setListingFeeToken(address tokenAddress, uint256 amount) external

// Get ERC-20 listing fee configuration
function getListingFeeToken() public view returns (address, uint256)

// Lazy mint and list in one transaction
function lazyMintAndList(string memory tokenURI, uint256 price, bool payWithToken) public payable

// Updated createMarketItem with ERC-20 support
function createMarketItem(address nftContractAddress, uint256 tokenId, uint256 price, bool payWithToken) public payable
```

**New Struct Fields:**
- `MarketItem.isLazyMinted` - tracks if item was lazy minted

**New Events:**
- `ListingFeeTokenUpdated` - emitted when ERC-20 fee config changes
- `LazyMinted` - emitted when an NFT is lazy minted

### MarketplaceToken.sol

A simple ERC-20 token for testing and demonstration:
- Symbol: MKT
- Name: Marketplace Token
- Includes a faucet function for testing (remove in production)

## Deployment

### Deploy V2 Contracts
```bash
# Deploy to localhost
npx hardhat run scripts/deployV2.js --network localhost

# Deploy to Mumbai testnet
npx hardhat run scripts/deployV2.js --network mumbai
```

### Configuration

After deployment, the contract owner can:

1. **Set ERC-20 listing fee:**
```javascript
await marketplace.setListingFeeToken(tokenAddress, ethers.utils.parseEther("10"))
```

2. **Update native listing fee:**
```javascript
await marketplace.setListingFeeNative(ethers.utils.parseEther("0.05"))
```

3. **Disable ERC-20 fees (native only):**
```javascript
await marketplace.setListingFeeToken("0x0000000000000000000000000000000000000000", 0)
```

## Usage Examples

### For Users - Lazy Mint and List with ERC-20 Fee

```javascript
// 1. Get tokens from faucet (testnet only)
await marketplaceToken.faucet()

// 2. Approve marketplace to spend tokens
const listingFee = await marketplace.listingFeeTokenAmount()
await marketplaceToken.approve(marketplace.address, listingFee)

// 3. Lazy mint and list with ERC-20 payment
const price = ethers.utils.parseEther("1.0")
await marketplace.lazyMintAndList(
  "ipfs://your-metadata-uri",
  price,
  true  // payWithToken = true
)
```

### For Users - Traditional List with Native Fee

```javascript
// 1. Mint NFT first (if not lazy minting)
await nft.mintToken("ipfs://your-metadata-uri")

// 2. List with native currency
const listingFee = await marketplace.getListingFee()
const price = ethers.utils.parseEther("1.0")
await marketplace.createMarketItem(
  nft.address,
  tokenId,
  price,
  false,  // payWithToken = false
  { value: listingFee }
)
```

### For Users - Lazy Mint and List with Native Fee

```javascript
const listingFee = await marketplace.getListingFee()
const price = ethers.utils.parseEther("1.0")
await marketplace.lazyMintAndList(
  "ipfs://your-metadata-uri",
  price,
  false,  // payWithToken = false
  { value: listingFee }
)
```

## Frontend Integration

### Required Updates

1. **Add ERC-20 token approval flow**
2. **Add lazy minting UI option**
3. **Update createMarketItem calls to include `payWithToken` parameter**
4. **Show user's token balance and allow payment method selection**

### Example React Hook

```javascript
const useLazyMint = (marketplace, nft, token) => {
  const lazyMintAndList = async (metadataUri, price, useToken) => {
    if (useToken) {
      // Approve ERC-20 tokens
      const listingFee = await marketplace.listingFeeTokenAmount()
      const approveTx = await token.approve(marketplace.address, listingFee)
      await approveTx.wait()
      
      // Lazy mint with ERC-20
      const tx = await marketplace.lazyMintAndList(metadataUri, price, true)
      return await tx.wait()
    } else {
      // Lazy mint with native currency
      const listingFee = await marketplace.getListingFee()
      const tx = await marketplace.lazyMintAndList(metadataUri, price, false, { 
        value: listingFee 
      })
      return await tx.wait()
    }
  }
  
  return { lazyMintAndList }
}
```

## Testing

### Test Lazy Minting
```bash
npx hardhat test test/marketplaceV2.js --grep "lazy mint"
```

### Test ERC-20 Fees
```bash
npx hardhat test test/marketplaceV2.js --grep "ERC-20"
```

## Migration from V1

The V2 contract is backward compatible for reading data. To migrate:

1. Deploy V2 contracts
2. Update frontend to use new contract addresses
3. Add UI for payment method selection (ERC-20 vs native)
4. Add UI for lazy minting option
5. Old NFTs remain on V1 marketplace (consider migration script if needed)

## Security Considerations

1. **ERC-20 Approval:** Users must approve marketplace before using ERC-20 fees
2. **Token Supply:** Ensure marketplace token has sufficient liquidity
3. **Fee Configuration:** Only owner can change fee token and amounts
4. **Reentrancy Protection:** All state-changing functions use `nonReentrant` modifier
5. **SafeERC20:** Uses OpenZeppelin's SafeERC20 for token transfers

## Gas Optimization

- Lazy minting saves ~50,000 gas per NFT creation (no separate mint transaction)
- ERC-20 transfers are generally cheaper than multiple native currency transfers
- Combined operations reduce overall transaction count

## Future Enhancements

- [ ] Support multiple ERC-20 tokens for payment
- [ ] Dynamic fee calculation based on NFT price
- [ ] Bulk lazy minting for collections
- [ ] Royalty distribution in ERC-20 tokens
- [ ] Staking marketplace tokens for reduced fees
