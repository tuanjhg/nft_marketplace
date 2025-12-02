# OpenSea Clone with Perpetual Lending & NFT Rentals

A full-featured NFT marketplace demo with:
- **Direct Listings & Auctions** - Buy/sell NFTs at fixed prices or via English auctions
- **Perpetual Lending (Blend)** - Borrow against NFTs without expiry dates
- **Buy Now Pay Later (BNPL)** - Purchase NFTs with a down payment
- **NFT Rentals (ERC-4907)** - Separate ownership from usage rights with per-block billing

## Quick Start

### Prerequisites
- Node.js 18+ 
- Foundry (for Anvil local testnet)

### 1. Start Local Testnet (Anvil)

```bash
# In terminal 1
anvil
```

This starts a local Ethereum testnet at `http://127.0.0.1:8545` with pre-funded accounts.

### 2. Deploy Contracts

```bash
# In terminal 2
cd d:\VisualCode\OpenSea
npx hardhat compile
npx hardhat run scripts/deploy.ts --network localhost
```

This deploys all contracts and mints test tokens to the first 5 Anvil accounts.

### 3. Start Backend API

```bash
# In terminal 3
cd d:\VisualCode\OpenSea\backend
npm install  # if not already done
npx ts-node src/index.ts
```

Backend runs at `http://localhost:3001`

### 4. Start Frontend

```bash
# In terminal 4
cd d:\VisualCode\OpenSea\frontend
npm install  # if not already done
npm run dev
```

Frontend runs at `http://localhost:3000`

### 5. Configure Wallet

1. Open http://localhost:3000 in your browser
2. Click "Connect Wallet"
3. Add Anvil network to MetaMask:
   - Network Name: Anvil Local
   - RPC URL: http://127.0.0.1:8545
   - Chain ID: 31337
   - Currency: ETH
4. Import one of the Anvil test accounts using its private key

**Default Anvil Private Keys:**
```
0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80 (Account 0)
0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d (Account 1)
0x5de4111afa1a4b94908f83103eb1f1706367c2e68ca870fc3fb9a804cdab365a (Account 2)
```

## Architecture

```
OpenSea/
├── contracts/           # Solidity smart contracts
│   ├── tokens/         # ERC20 (USDC, DAI, WETH) & ERC721 tokens
│   ├── marketplace/    # DirectListings, EnglishAuctions, Offers
│   ├── lending/        # Blend (perpetual loans), BNPL
│   ├── rental/         # ERC-4907 rental marketplace
│   └── lib/           # Shared utilities
├── backend/            # Express.js API server
│   └── src/
│       ├── services/  # Database, IPFS mock, Event indexer
│       └── routes/    # REST API endpoints
├── frontend/           # Next.js 14 + wagmi + RainbowKit
│   └── src/
│       ├── app/       # Pages (home, mint, lend, rent, portfolio)
│       ├── components/# Reusable UI components
│       └── lib/       # Contracts, API client, hooks
└── scripts/           # Deployment scripts
```

## Features

### Marketplace
- **Direct Listings**: List NFTs at fixed prices in USDC, DAI, or WETH
- **English Auctions**: Time-limited auctions with 10-minute bid extension buffer
- **EIP-712 Offers**: Sign offers off-chain for gas-efficient trading

### Lending (Blend Protocol)
- **Perpetual Loans**: Borrow against NFT collateral without fixed maturity
- **Refinance Auction**: Lenders can exit via 10-minute Dutch auction
- **Liquidation**: Seize collateral if no refinancer found
- **BNPL**: Buy NFTs with down payment, instant loan origination

### Rentals (ERC-4907)
- **Separate Rights**: Owner retains ownership while user has usage rights
- **Per-Block Billing**: Pay only for blocks used
- **Collateral System**: Deposit protects owner, unused portion refunded
- **Auto-Expiry**: User rights automatically cleared after rental period

## API Endpoints

| Endpoint | Description |
|----------|-------------|
| `GET /api/listings` | Active marketplace listings |
| `GET /api/auctions` | Active auctions |
| `GET /api/loans` | Active Blend loans |
| `GET /api/rentals` | Active rental listings |
| `GET /api/nfts` | All indexed NFTs |
| `POST /api/metadata` | Upload NFT metadata (mock IPFS) |

## Contract Addresses

After deployment, addresses are logged. Update `frontend/src/lib/contracts.ts` with deployed addresses.

## Testing

```bash
# Compile contracts
npx hardhat compile

# Run Hardhat tests
npx hardhat test

# Run with Foundry (if installed)
forge test
```

## Tech Stack

- **Smart Contracts**: Solidity ^0.8.20, OpenZeppelin Contracts 5.x
- **Blockchain**: Hardhat, Anvil (local testnet)
- **Backend**: Express.js, ethers.js v6, TypeScript
- **Frontend**: Next.js 14, wagmi v2, viem, RainbowKit, TailwindCSS
- **State**: TanStack Query with 3s polling + manual refresh

## License

MIT
