/**
 * Script để test frontend thủ công với MetaMask
 * 
 * HƯỚNG DẪN SỬ DỤNG:
 * 
 * 1. Đảm bảo Anvil đang chạy: anvil
 * 2. Đảm bảo Backend đang chạy: cd backend && npm run dev
 * 3. Đảm bảo Frontend đang chạy: cd frontend && npm run dev
 * 
 * 4. Cấu hình MetaMask:
 *    - Add Network:
 *      - Network Name: Anvil Local
 *      - RPC URL: http://127.0.0.1:8545
 *      - Chain ID: 31337
 *      - Currency: ETH
 *    
 *    - Import Account (có 10,000 ETH):
 *      Private Key: 0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80
 *      Address: 0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266
 * 
 * 5. Chạy script này để mint tokens cho test account:
 *    npx ts-node tests/setup/prepare-test-data.ts
 * 
 * 6. Mở http://localhost:3000 và connect MetaMask
 * 
 * 7. Test các chức năng:
 *    - [ ] Marketplace: Xem listings, mua NFT
 *    - [ ] Mint: Tạo NFT mới
 *    - [ ] Lend: Vay với NFT làm collateral, BNPL
 *    - [ ] Rent: Cho thuê và thuê NFT
 *    - [ ] Portfolio: Xem NFT và loans của mình
 */

import { ethers } from 'ethers';

const ERC20_ABI = [
  'function mint(address to, uint256 amount)',
  'function balanceOf(address) view returns (uint256)',
  'function approve(address spender, uint256 amount) returns (bool)',
];

const ERC721_ABI = [
  'function safeMint(address to, string memory tokenURI)',
  'function mint(address to, string memory tokenURI) returns (uint256)',
  'function balanceOf(address) view returns (uint256)',
  'function setApprovalForAll(address operator, bool approved)',
  'function grantRole(bytes32 role, address account)',
  'function MINTER_ROLE() view returns (bytes32)',
  'function hasRole(bytes32 role, address account) view returns (bool)',
];

const CONTRACTS = {
  MOCK_USDC: '0x5FbDB2315678afecb367f032d93F642f64180aa3',
  MOCK_DAI: '0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512', 
  MOCK_WETH: '0x9fE46736679d2D9a65F0992F2272dE9f3c7fa6e0',
  NFT721: '0xCf7Ed3AccA5a467e9e704C703E8D87F634fB0Fc9',
  RENTABLE_NFT: '0xDc64a140Aa3E981100a9becA4E685f962f0cF6C9',
  MARKETPLACE: '0x5FC8d32690cc91D4c39d9d3abcBD16989F875707',
  BLEND: '0x0165878A594ca255338adfa4d48449f69242Eb8F',
  RENTAL_MARKETPLACE: '0x2279B7A0a67DB372996a5FaB50D91eAA73d2eBe6',
};

const TEST_ACCOUNT = {
  address: '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266',
  privateKey: '0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80',
};

async function main() {
  console.log('\n🔧 Chuẩn bị dữ liệu test cho Frontend\n');
  console.log('═'.repeat(50));

  const provider = new ethers.JsonRpcProvider('http://127.0.0.1:8545');
  const wallet = new ethers.Wallet(TEST_ACCOUNT.privateKey, provider);

  // 1. Mint tokens
  console.log('\n📦 1. Mint ERC20 Tokens...\n');
  
  try {
    const usdc = new ethers.Contract(CONTRACTS.MOCK_USDC, ERC20_ABI, wallet);
    const dai = new ethers.Contract(CONTRACTS.MOCK_DAI, ERC20_ABI, wallet);
    const weth = new ethers.Contract(CONTRACTS.MOCK_WETH, ERC20_ABI, wallet);

    // Mint 100,000 của mỗi loại
    console.log('   Minting USDC...');
    await (await usdc.mint(TEST_ACCOUNT.address, ethers.parseUnits('100000', 6))).wait();
    
    console.log('   Minting DAI...');
    await (await dai.mint(TEST_ACCOUNT.address, ethers.parseUnits('100000', 18))).wait();
    
    console.log('   Minting WETH...');
    await (await weth.mint(TEST_ACCOUNT.address, ethers.parseUnits('100', 18))).wait();

    const usdcBal = await usdc.balanceOf(TEST_ACCOUNT.address);
    const daiBal = await dai.balanceOf(TEST_ACCOUNT.address);
    const wethBal = await weth.balanceOf(TEST_ACCOUNT.address);

    console.log(`   ✓ USDC: ${ethers.formatUnits(usdcBal, 6)}`);
    console.log(`   ✓ DAI: ${ethers.formatUnits(daiBal, 18)}`);
    console.log(`   ✓ WETH: ${ethers.formatUnits(wethBal, 18)}`);
  } catch (e: any) {
    console.log(`   ⚠ Token mint skipped: ${e.message?.slice(0, 50)}...`);
  }

  // 2. Approve tokens for Marketplace
  console.log('\n🔓 2. Approve tokens cho Marketplace...\n');
  
  try {
    const usdc = new ethers.Contract(CONTRACTS.MOCK_USDC, ERC20_ABI, wallet);
    const dai = new ethers.Contract(CONTRACTS.MOCK_DAI, ERC20_ABI, wallet);

    const maxApproval = ethers.MaxUint256;
    
    console.log('   Approving USDC...');
    await (await usdc.approve(CONTRACTS.MARKETPLACE, maxApproval)).wait();
    
    console.log('   Approving DAI...');
    await (await dai.approve(CONTRACTS.MARKETPLACE, maxApproval)).wait();

    // Approve for Blend
    console.log('   Approving USDC for Blend...');
    await (await usdc.approve(CONTRACTS.BLEND, maxApproval)).wait();

    // Approve for Rental
    console.log('   Approving USDC for Rental...');
    await (await usdc.approve(CONTRACTS.RENTAL_MARKETPLACE, maxApproval)).wait();

    console.log('   ✓ Tất cả tokens đã được approve');
  } catch (e: any) {
    console.log(`   ⚠ Approval skipped: ${e.message?.slice(0, 50)}...`);
  }

  // 3. Grant minter role and mint NFTs
  console.log('\n🎨 3. Mint NFTs cho test...\n');
  
  try {
    const nft = new ethers.Contract(CONTRACTS.NFT721, ERC721_ABI, wallet);
    
    // Try to grant minter role
    try {
      const MINTER_ROLE = await nft.MINTER_ROLE();
      const hasMinterRole = await nft.hasRole(MINTER_ROLE, TEST_ACCOUNT.address);
      
      if (!hasMinterRole) {
        console.log('   Granting MINTER_ROLE...');
        await (await nft.grantRole(MINTER_ROLE, TEST_ACCOUNT.address)).wait();
      }
    } catch {
      console.log('   Contract không có MINTER_ROLE, skip...');
    }

    // Try minting
    try {
      console.log('   Minting NFT #1...');
      await (await nft.safeMint(TEST_ACCOUNT.address, 'ipfs://QmTest1')).wait();
      console.log('   Minting NFT #2...');
      await (await nft.safeMint(TEST_ACCOUNT.address, 'ipfs://QmTest2')).wait();
      console.log('   Minting NFT #3...');
      await (await nft.safeMint(TEST_ACCOUNT.address, 'ipfs://QmTest3')).wait();
    } catch {
      console.log('   Trying mint() instead of safeMint()...');
      await (await nft.mint(TEST_ACCOUNT.address, 'ipfs://QmTest1')).wait();
      await (await nft.mint(TEST_ACCOUNT.address, 'ipfs://QmTest2')).wait();
    }

    const nftBalance = await nft.balanceOf(TEST_ACCOUNT.address);
    console.log(`   ✓ NFT Balance: ${nftBalance}`);

    // Approve NFTs for marketplace
    console.log('   Approving NFTs for Marketplace...');
    await (await nft.setApprovalForAll(CONTRACTS.MARKETPLACE, true)).wait();
    await (await nft.setApprovalForAll(CONTRACTS.BLEND, true)).wait();
    console.log('   ✓ NFTs approved');

  } catch (e: any) {
    console.log(`   ⚠ NFT mint failed: ${e.message?.slice(0, 80)}...`);
  }

  // 4. Mint Rentable NFTs
  console.log('\n🏠 4. Mint Rentable NFTs (ERC-4907)...\n');
  
  try {
    const rentableNft = new ethers.Contract(CONTRACTS.RENTABLE_NFT, ERC721_ABI, wallet);
    
    try {
      console.log('   Minting Rentable NFT #1...');
      await (await rentableNft.safeMint(TEST_ACCOUNT.address, 'ipfs://QmRentable1')).wait();
      console.log('   Minting Rentable NFT #2...');
      await (await rentableNft.safeMint(TEST_ACCOUNT.address, 'ipfs://QmRentable2')).wait();
    } catch {
      await (await rentableNft.mint(TEST_ACCOUNT.address, 'ipfs://QmRentable1')).wait();
    }

    const rentableBalance = await rentableNft.balanceOf(TEST_ACCOUNT.address);
    console.log(`   ✓ Rentable NFT Balance: ${rentableBalance}`);

    console.log('   Approving Rentable NFTs...');
    await (await rentableNft.setApprovalForAll(CONTRACTS.RENTAL_MARKETPLACE, true)).wait();
    console.log('   ✓ Rentable NFTs approved');

  } catch (e: any) {
    console.log(`   ⚠ Rentable NFT mint failed: ${e.message?.slice(0, 80)}...`);
  }

  // Summary
  console.log('\n' + '═'.repeat(50));
  console.log('\n✅ Dữ liệu test đã sẵn sàng!\n');
  console.log('📋 Checklist để test frontend:\n');
  console.log('   1. Mở MetaMask và connect với network Anvil Local');
  console.log('   2. Import account với private key:');
  console.log(`      ${TEST_ACCOUNT.privateKey}`);
  console.log('   3. Mở http://localhost:3000');
  console.log('   4. Click "Connect Wallet" và chọn MetaMask');
  console.log('   5. Test các chức năng:');
  console.log('      - Marketplace: Xem và mua NFT');
  console.log('      - Mint: Tạo NFT mới');
  console.log('      - Lend: Vay tiền với NFT');
  console.log('      - Rent: Cho thuê NFT');
  console.log('      - Portfolio: Quản lý tài sản\n');
}

main().catch(console.error);
