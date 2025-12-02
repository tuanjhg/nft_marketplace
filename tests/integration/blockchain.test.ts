/**
 * Direct blockchain tests - không cần UI, test trực tiếp với smart contracts
 * Chạy: npx ts-node tests/integration/blockchain.test.ts
 */

import { ethers } from 'ethers';

// Contract ABIs (simplified)
const ERC20_ABI = [
  'function balanceOf(address) view returns (uint256)',
  'function approve(address spender, uint256 amount) returns (bool)',
  'function allowance(address owner, address spender) view returns (uint256)',
  'function mint(address to, uint256 amount)',
  'function transfer(address to, uint256 amount) returns (bool)',
  'function decimals() view returns (uint8)',
  'function symbol() view returns (string)',
];

const ERC721_ABI = [
  'function balanceOf(address) view returns (uint256)',
  'function ownerOf(uint256 tokenId) view returns (address)',
  'function mint(address to, string memory tokenURI) returns (uint256)',
  'function safeMint(address to, string memory tokenURI)',
  'function approve(address to, uint256 tokenId)',
  'function setApprovalForAll(address operator, bool approved)',
  'function tokenURI(uint256 tokenId) view returns (string)',
  'function totalSupply() view returns (uint256)',
  'event Transfer(address indexed from, address indexed to, uint256 indexed tokenId)',
];

const MARKETPLACE_ABI = [
  'function createListing(address nftContract, uint256 tokenId, address currency, uint256 price, uint256 startTime, uint256 endTime) returns (uint256)',
  'function buyFromListing(uint256 listingId)',
  'function cancelListing(uint256 listingId)',
  'function totalListings() view returns (uint256)',
];

const BLEND_ABI = [
  'function initiateLoan(address nftContract, uint256 tokenId, address currency, uint256 principal, uint256 interestRateBps, address lender) returns (uint256)',
  'function repayLoan(uint256 loanId)',
  'function totalLoans() view returns (uint256)',
];

const RENTAL_ABI = [
  'function listForRent(address nftContract, uint256 tokenId, address currency, uint256 pricePerBlock, uint256 collateralRequired, uint64 minBlocks, uint64 maxBlocks) returns (uint256)',
  'function rent(uint256 listingId, uint64 blocks)',
  'function endRental(uint256 rentalId)',
];

// Contract addresses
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

// Anvil test accounts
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

// Test utilities
function log(message: string) {
  console.log(`\x1b[36m[TEST]\x1b[0m ${message}`);
}

function success(message: string) {
  console.log(`\x1b[32m✓\x1b[0m ${message}`);
}

function fail(message: string) {
  console.log(`\x1b[31m✗\x1b[0m ${message}`);
}

function section(title: string) {
  console.log(`\n\x1b[33m━━━ ${title} ━━━\x1b[0m\n`);
}

async function main() {
  console.log('\n🚀 OpenSea Clone - Blockchain Integration Tests\n');
  console.log('═'.repeat(50));

  // Connect to Anvil
  const provider = new ethers.JsonRpcProvider('http://127.0.0.1:8545');
  const deployerWallet = new ethers.Wallet(ACCOUNTS.deployer.privateKey, provider);
  const user1Wallet = new ethers.Wallet(ACCOUNTS.user1.privateKey, provider);
  const user2Wallet = new ethers.Wallet(ACCOUNTS.user2.privateKey, provider);

  let passed = 0;
  let failed = 0;

  // ========== Test 1: Check Blockchain Connection ==========
  section('1. Blockchain Connection');
  try {
    const network = await provider.getNetwork();
    const blockNumber = await provider.getBlockNumber();
    success(`Connected to chain ID: ${network.chainId}`);
    success(`Current block: ${blockNumber}`);
    passed++;
  } catch (e: any) {
    fail(`Connection failed: ${e.message}`);
    failed++;
    console.log('\n❌ Anvil not running. Start with: anvil\n');
    process.exit(1);
  }

  // ========== Test 2: Check ETH Balances ==========
  section('2. ETH Balances');
  try {
    const deployerBalance = await provider.getBalance(ACCOUNTS.deployer.address);
    const user1Balance = await provider.getBalance(ACCOUNTS.user1.address);
    success(`Deployer: ${ethers.formatEther(deployerBalance)} ETH`);
    success(`User1: ${ethers.formatEther(user1Balance)} ETH`);
    passed++;
  } catch (e: any) {
    fail(`Balance check failed: ${e.message}`);
    failed++;
  }

  // ========== Test 3: Token Contracts ==========
  section('3. ERC20 Token Contracts');
  try {
    const usdc = new ethers.Contract(CONTRACTS.MOCK_USDC, ERC20_ABI, provider);
    const dai = new ethers.Contract(CONTRACTS.MOCK_DAI, ERC20_ABI, provider);
    const weth = new ethers.Contract(CONTRACTS.MOCK_WETH, ERC20_ABI, provider);

    const usdcBalance = await usdc.balanceOf(ACCOUNTS.deployer.address);
    const daiBalance = await dai.balanceOf(ACCOUNTS.deployer.address);
    const wethBalance = await weth.balanceOf(ACCOUNTS.deployer.address);

    success(`USDC Balance: ${ethers.formatUnits(usdcBalance, 6)} USDC`);
    success(`DAI Balance: ${ethers.formatUnits(daiBalance, 18)} DAI`);
    success(`WETH Balance: ${ethers.formatUnits(wethBalance, 18)} WETH`);
    passed++;
  } catch (e: any) {
    fail(`Token check failed: ${e.message}`);
    failed++;
  }

  // ========== Test 4: Mint USDC to User1 ==========
  section('4. Mint USDC to User1');
  try {
    const usdc = new ethers.Contract(CONTRACTS.MOCK_USDC, ERC20_ABI, deployerWallet);
    const mintAmount = ethers.parseUnits('10000', 6); // 10,000 USDC

    const balanceBefore = await usdc.balanceOf(ACCOUNTS.user1.address);
    log(`User1 USDC before: ${ethers.formatUnits(balanceBefore, 6)}`);

    const tx = await usdc.mint(ACCOUNTS.user1.address, mintAmount);
    await tx.wait();

    const balanceAfter = await usdc.balanceOf(ACCOUNTS.user1.address);
    log(`User1 USDC after: ${ethers.formatUnits(balanceAfter, 6)}`);

    success(`Minted ${ethers.formatUnits(mintAmount, 6)} USDC to User1`);
    passed++;
  } catch (e: any) {
    fail(`Mint failed: ${e.message}`);
    failed++;
  }

  // ========== Test 5: NFT Contract ==========
  section('5. NFT721 Contract');
  try {
    const nft = new ethers.Contract(CONTRACTS.NFT721, ERC721_ABI, deployerWallet);
    
    const code = await provider.getCode(CONTRACTS.NFT721);
    if (code === '0x') throw new Error('Contract not deployed');

    success(`NFT721 contract exists at ${CONTRACTS.NFT721}`);
    passed++;
  } catch (e: any) {
    fail(`NFT check failed: ${e.message}`);
    failed++;
  }

  // ========== Test 6: Mint NFT ==========
  section('6. Mint NFT to User1');
  try {
    const nft = new ethers.Contract(CONTRACTS.NFT721, ERC721_ABI, deployerWallet);

    const balanceBefore = await nft.balanceOf(ACCOUNTS.user1.address);
    log(`User1 NFT balance before: ${balanceBefore}`);

    // Try safeMint first, then mint
    try {
      const tx = await nft.safeMint(ACCOUNTS.user1.address, 'ipfs://test-metadata-uri');
      await tx.wait();
    } catch {
      const tx = await nft.mint(ACCOUNTS.user1.address, 'ipfs://test-metadata-uri');
      await tx.wait();
    }

    const balanceAfter = await nft.balanceOf(ACCOUNTS.user1.address);
    log(`User1 NFT balance after: ${balanceAfter}`);

    success(`Minted NFT to User1`);
    passed++;
  } catch (e: any) {
    fail(`NFT mint failed: ${e.message}`);
    failed++;
  }

  // ========== Test 7: Marketplace Contract ==========
  section('7. Marketplace Contract');
  try {
    const code = await provider.getCode(CONTRACTS.MARKETPLACE);
    if (code === '0x') throw new Error('Contract not deployed');
    success(`Marketplace exists at ${CONTRACTS.MARKETPLACE}`);
    passed++;
  } catch (e: any) {
    fail(`Marketplace check failed: ${e.message}`);
    failed++;
  }

  // ========== Test 8: Blend Lending Contract ==========
  section('8. Blend Lending Contract');
  try {
    const code = await provider.getCode(CONTRACTS.BLEND);
    if (code === '0x') throw new Error('Contract not deployed');
    success(`Blend exists at ${CONTRACTS.BLEND}`);
    passed++;
  } catch (e: any) {
    fail(`Blend check failed: ${e.message}`);
    failed++;
  }

  // ========== Test 9: BNPL Contract ==========
  section('9. BNPL Contract');
  try {
    const code = await provider.getCode(CONTRACTS.BNPL);
    if (code === '0x') throw new Error('Contract not deployed');
    success(`BNPL exists at ${CONTRACTS.BNPL}`);
    passed++;
  } catch (e: any) {
    fail(`BNPL check failed: ${e.message}`);
    failed++;
  }

  // ========== Test 10: Rental Marketplace Contract ==========
  section('10. Rental Marketplace Contract');
  try {
    const code = await provider.getCode(CONTRACTS.RENTAL_MARKETPLACE);
    if (code === '0x') throw new Error('Contract not deployed');
    success(`Rental Marketplace exists at ${CONTRACTS.RENTAL_MARKETPLACE}`);
    passed++;
  } catch (e: any) {
    fail(`Rental check failed: ${e.message}`);
    failed++;
  }

  // ========== Test 11: Token Approval Flow ==========
  section('11. Token Approval Flow');
  try {
    const usdc = new ethers.Contract(CONTRACTS.MOCK_USDC, ERC20_ABI, user1Wallet);
    const approveAmount = ethers.parseUnits('1000', 6);

    const tx = await usdc.approve(CONTRACTS.MARKETPLACE, approveAmount);
    await tx.wait();

    const allowance = await usdc.allowance(ACCOUNTS.user1.address, CONTRACTS.MARKETPLACE);
    log(`User1 approved ${ethers.formatUnits(allowance, 6)} USDC to Marketplace`);

    if (allowance >= approveAmount) {
      success(`Token approval successful`);
      passed++;
    } else {
      fail(`Approval amount mismatch`);
      failed++;
    }
  } catch (e: any) {
    fail(`Approval failed: ${e.message}`);
    failed++;
  }

  // ========== Test 12: Transfer USDC between users ==========
  section('12. Token Transfer');
  try {
    const usdc = new ethers.Contract(CONTRACTS.MOCK_USDC, ERC20_ABI, user1Wallet);
    const transferAmount = ethers.parseUnits('100', 6);

    const balanceBefore = await usdc.balanceOf(ACCOUNTS.user2.address);
    
    const tx = await usdc.transfer(ACCOUNTS.user2.address, transferAmount);
    await tx.wait();

    const balanceAfter = await usdc.balanceOf(ACCOUNTS.user2.address);
    const transferred = BigInt(balanceAfter) - BigInt(balanceBefore);

    if (transferred === BigInt(transferAmount)) {
      success(`Transferred ${ethers.formatUnits(transferAmount, 6)} USDC to User2`);
      passed++;
    } else {
      fail(`Transfer amount mismatch`);
      failed++;
    }
  } catch (e: any) {
    fail(`Transfer failed: ${e.message}`);
    failed++;
  }

  // ========== Summary ==========
  console.log('\n' + '═'.repeat(50));
  console.log(`\n📊 Test Results: \x1b[32m${passed} passed\x1b[0m, \x1b[31m${failed} failed\x1b[0m\n`);

  if (failed > 0) {
    process.exit(1);
  }
}

main().catch((error) => {
  console.error('Test error:', error);
  process.exit(1);
});
