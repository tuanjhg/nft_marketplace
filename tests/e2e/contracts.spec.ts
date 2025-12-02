import { test, expect, Page, BrowserContext } from '@playwright/test';
import { ethers } from 'ethers';

// Contract addresses (must match deployed contracts)
const CONTRACTS = {
  MOCK_USDC: '0x5FbDB2315678afecb367f032d93F642f64180aa3',
  MOCK_DAI: '0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512',
  MOCK_WETH: '0x9fE46736679d2D9a65F0992F2272dE9f3c7fa6e0',
  NFT721: '0xCf7Ed3AccA5a467e9e704C703E8D87F634fB0Fc9',
  RENTABLE_NFT: '0xDc64a140Aa3E981100a9becA4E685f962f0cF6C9',
  MARKETPLACE: '0x5FC8d32690cc91D4c39d9d3abcBD16989F875707',
  BLEND: '0x0165878A594ca255338adfa4d48449f69242Eb8F',
  BNPL: '0xa513E6E4b8f2a923D98304ec87F64353C4D5C853',
  RENTAL_MARKETPLACE: '0x2279B7A0a67DB372996a5FaB50D91eAA73d2eBe6',
};

// Test accounts from Anvil
const ACCOUNTS = {
  deployer: {
    address: '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266',
    privateKey: '0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80',
  },
  user1: {
    address: '0x70997970C51812dc3A010C7d01b50e0d17dc79C8',
    privateKey: '0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d',
  },
  user2: {
    address: '0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC',
    privateKey: '0x5de4111afa1a4b94908f83103eb1f1706367c2e68ca870fc3fb9a804cdab365a',
  },
};

// Simple ERC20 ABI for testing
const ERC20_ABI = [
  'function balanceOf(address) view returns (uint256)',
  'function approve(address spender, uint256 amount) returns (bool)',
  'function allowance(address owner, address spender) view returns (uint256)',
  'function mint(address to, uint256 amount)',
];

// Simple ERC721 ABI for testing
const ERC721_ABI = [
  'function balanceOf(address) view returns (uint256)',
  'function ownerOf(uint256 tokenId) view returns (address)',
  'function mint(address to, string memory tokenURI) returns (uint256)',
  'function approve(address to, uint256 tokenId)',
  'function setApprovalForAll(address operator, bool approved)',
];

test.describe('Smart Contract Integration Tests', () => {
  let provider: ethers.JsonRpcProvider;
  let deployerWallet: ethers.Wallet;
  let user1Wallet: ethers.Wallet;
  
  test.beforeAll(async () => {
    // Connect to local Anvil node
    provider = new ethers.JsonRpcProvider('http://127.0.0.1:8545');
    deployerWallet = new ethers.Wallet(ACCOUNTS.deployer.privateKey, provider);
    user1Wallet = new ethers.Wallet(ACCOUNTS.user1.privateKey, provider);
  });

  test.describe('Token Contracts', () => {
    test('should have USDC deployed', async () => {
      const usdc = new ethers.Contract(CONTRACTS.MOCK_USDC, ERC20_ABI, provider);
      const balance = await usdc.balanceOf(ACCOUNTS.deployer.address);
      console.log('Deployer USDC balance:', ethers.formatUnits(balance, 6));
      expect(balance).toBeGreaterThanOrEqual(0n);
    });

    test('should have DAI deployed', async () => {
      const dai = new ethers.Contract(CONTRACTS.MOCK_DAI, ERC20_ABI, provider);
      const balance = await dai.balanceOf(ACCOUNTS.deployer.address);
      console.log('Deployer DAI balance:', ethers.formatUnits(balance, 18));
      expect(balance).toBeGreaterThanOrEqual(0n);
    });

    test('should have WETH deployed', async () => {
      const weth = new ethers.Contract(CONTRACTS.MOCK_WETH, ERC20_ABI, provider);
      const balance = await weth.balanceOf(ACCOUNTS.deployer.address);
      console.log('Deployer WETH balance:', ethers.formatUnits(balance, 18));
      expect(balance).toBeGreaterThanOrEqual(0n);
    });

    test('should mint USDC to user', async () => {
      const usdc = new ethers.Contract(CONTRACTS.MOCK_USDC, ERC20_ABI, deployerWallet);
      const mintAmount = ethers.parseUnits('1000', 6); // 1000 USDC
      
      const balanceBefore = await usdc.balanceOf(ACCOUNTS.user1.address);
      await usdc.mint(ACCOUNTS.user1.address, mintAmount);
      const balanceAfter = await usdc.balanceOf(ACCOUNTS.user1.address);
      
      expect(balanceAfter - balanceBefore).toBe(mintAmount);
    });
  });

  test.describe('NFT Contracts', () => {
    test('should have NFT721 deployed', async () => {
      const nft = new ethers.Contract(CONTRACTS.NFT721, ERC721_ABI, provider);
      // Contract should exist
      const code = await provider.getCode(CONTRACTS.NFT721);
      expect(code).not.toBe('0x');
    });

    test('should have RentableNFT deployed', async () => {
      const code = await provider.getCode(CONTRACTS.RENTABLE_NFT);
      expect(code).not.toBe('0x');
    });

    test('should mint NFT', async () => {
      const nft = new ethers.Contract(CONTRACTS.NFT721, ERC721_ABI, deployerWallet);
      
      const balanceBefore = await nft.balanceOf(ACCOUNTS.user1.address);
      const tx = await nft.mint(ACCOUNTS.user1.address, 'ipfs://test-uri');
      await tx.wait();
      const balanceAfter = await nft.balanceOf(ACCOUNTS.user1.address);
      
      expect(balanceAfter - balanceBefore).toBe(1n);
    });
  });

  test.describe('Marketplace Contract', () => {
    test('should have Marketplace deployed', async () => {
      const code = await provider.getCode(CONTRACTS.MARKETPLACE);
      expect(code).not.toBe('0x');
    });
  });

  test.describe('Blend Lending Contract', () => {
    test('should have Blend deployed', async () => {
      const code = await provider.getCode(CONTRACTS.BLEND);
      expect(code).not.toBe('0x');
    });
  });

  test.describe('BNPL Contract', () => {
    test('should have BNPL deployed', async () => {
      const code = await provider.getCode(CONTRACTS.BNPL);
      expect(code).not.toBe('0x');
    });
  });

  test.describe('Rental Marketplace Contract', () => {
    test('should have RentalMarketplace deployed', async () => {
      const code = await provider.getCode(CONTRACTS.RENTAL_MARKETPLACE);
      expect(code).not.toBe('0x');
    });
  });

  test.describe('Blockchain State', () => {
    test('should have correct chain ID', async () => {
      const network = await provider.getNetwork();
      expect(Number(network.chainId)).toBe(31337);
    });

    test('should have blocks mined', async () => {
      const blockNumber = await provider.getBlockNumber();
      console.log('Current block number:', blockNumber);
      expect(blockNumber).toBeGreaterThan(0);
    });

    test('deployer should have ETH balance', async () => {
      const balance = await provider.getBalance(ACCOUNTS.deployer.address);
      console.log('Deployer ETH balance:', ethers.formatEther(balance));
      expect(balance).toBeGreaterThan(0n);
    });
  });
});
