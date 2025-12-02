import { ethers } from "hardhat";

async function main() {
  const [deployer, ...accounts] = await ethers.getSigners();
  
  console.log("Deploying contracts with the account:", deployer.address);
  console.log("Account balance:", ethers.formatEther(await ethers.provider.getBalance(deployer.address)));

  // ============ Deploy Mock Tokens ============
  console.log("\n--- Deploying Mock Tokens ---");
  
  const MockUSDC = await ethers.getContractFactory("MockUSDC");
  const mockUSDC = await MockUSDC.deploy();
  await mockUSDC.waitForDeployment();
  console.log("MockUSDC deployed to:", await mockUSDC.getAddress());

  const MockDAI = await ethers.getContractFactory("MockDAI");
  const mockDAI = await MockDAI.deploy();
  await mockDAI.waitForDeployment();
  console.log("MockDAI deployed to:", await mockDAI.getAddress());

  const MockWETH = await ethers.getContractFactory("MockWETH");
  const mockWETH = await MockWETH.deploy();
  await mockWETH.waitForDeployment();
  console.log("MockWETH deployed to:", await mockWETH.getAddress());

  // ============ Deploy NFT Contracts ============
  console.log("\n--- Deploying NFT Contracts ---");

  const NFT721 = await ethers.getContractFactory("NFT721");
  const nft721 = await NFT721.deploy("OpenSea Collection", "OSC");
  await nft721.waitForDeployment();
  console.log("NFT721 deployed to:", await nft721.getAddress());

  const RentableNFT = await ethers.getContractFactory("RentableNFT");
  const rentableNFT = await RentableNFT.deploy("Rentable Collection", "RENT");
  await rentableNFT.waitForDeployment();
  console.log("RentableNFT deployed to:", await rentableNFT.getAddress());

  // ============ Deploy Marketplace ============
  console.log("\n--- Deploying Marketplace ---");

  const platformFeeBps = 250; // 2.5%
  const feeRecipient = deployer.address;

  const MarketplaceV3 = await ethers.getContractFactory("MarketplaceV3");
  const marketplace = await MarketplaceV3.deploy(feeRecipient, platformFeeBps);
  await marketplace.waitForDeployment();
  console.log("MarketplaceV3 deployed to:", await marketplace.getAddress());

  // Get module addresses
  const directListingsAddress = await marketplace.directListings();
  const englishAuctionsAddress = await marketplace.englishAuctions();
  const offersAddress = await marketplace.offers();
  console.log("DirectListings deployed to:", directListingsAddress);
  console.log("EnglishAuctions deployed to:", englishAuctionsAddress);
  console.log("Offers deployed to:", offersAddress);

  // ============ Deploy Lending Contracts ============
  console.log("\n--- Deploying Lending Contracts ---");

  const protocolFeeBps = 100; // 1%

  const Blend = await ethers.getContractFactory("Blend");
  const blend = await Blend.deploy(feeRecipient, protocolFeeBps);
  await blend.waitForDeployment();
  console.log("Blend deployed to:", await blend.getAddress());

  const BNPL = await ethers.getContractFactory("BNPL");
  const bnpl = await BNPL.deploy(directListingsAddress, await blend.getAddress());
  await bnpl.waitForDeployment();
  console.log("BNPL deployed to:", await bnpl.getAddress());

  // ============ Deploy Rental Marketplace ============
  console.log("\n--- Deploying Rental Marketplace ---");

  const RentalMarketplace = await ethers.getContractFactory("RentalMarketplace");
  const rentalMarketplace = await RentalMarketplace.deploy(feeRecipient, platformFeeBps);
  await rentalMarketplace.waitForDeployment();
  console.log("RentalMarketplace deployed to:", await rentalMarketplace.getAddress());

  // ============ Configure Currencies ============
  console.log("\n--- Configuring Currencies ---");

  const currencies = [
    await mockUSDC.getAddress(),
    await mockDAI.getAddress(),
    await mockWETH.getAddress(),
  ];
  const approvals = [true, true, true];

  await marketplace.batchSetCurrencyApproval(currencies, approvals);
  console.log("Marketplace currencies approved");

  await blend.setCurrencyApproval(await mockUSDC.getAddress(), true);
  await blend.setCurrencyApproval(await mockDAI.getAddress(), true);
  await blend.setCurrencyApproval(await mockWETH.getAddress(), true);
  console.log("Blend currencies approved");

  await bnpl.setCurrencyApproval(await mockUSDC.getAddress(), true);
  await bnpl.setCurrencyApproval(await mockDAI.getAddress(), true);
  await bnpl.setCurrencyApproval(await mockWETH.getAddress(), true);
  console.log("BNPL currencies approved");

  await rentalMarketplace.setCurrencyApproval(await mockUSDC.getAddress(), true);
  await rentalMarketplace.setCurrencyApproval(await mockDAI.getAddress(), true);
  await rentalMarketplace.setCurrencyApproval(await mockWETH.getAddress(), true);
  console.log("RentalMarketplace currencies approved");

  // ============ Mint Test Tokens ============
  console.log("\n--- Minting Test Tokens ---");

  const testAccounts = [deployer, ...accounts.slice(0, 4)];
  
  for (let i = 0; i < testAccounts.length; i++) {
    const account = testAccounts[i];
    // Mint 100,000 USDC (6 decimals)
    await mockUSDC.mint(account.address, ethers.parseUnits("100000", 6));
    // Mint 100,000 DAI (18 decimals)
    await mockDAI.mint(account.address, ethers.parseUnits("100000", 18));
    // Mint 10 WETH
    await mockWETH.mint(account.address, ethers.parseUnits("10", 18));
    console.log(`Minted tokens for account ${i}: ${account.address}`);
  }

  // ============ Mint Sample NFTs ============
  console.log("\n--- Minting Sample NFTs ---");

  // Generate mock IPFS URIs
  const sampleURIs = [
    "ipfs://QmSampleHash1",
    "ipfs://QmSampleHash2",
    "ipfs://QmSampleHash3",
    "ipfs://QmSampleHash4",
    "ipfs://QmSampleHash5",
  ];

  // Mint 10 regular NFTs to deployer
  for (let i = 0; i < 10; i++) {
    await nft721.safeMint(deployer.address, sampleURIs[i % 5]);
    console.log(`Minted NFT721 #${i}`);
  }

  // Mint 10 rentable NFTs to deployer
  for (let i = 0; i < 10; i++) {
    await rentableNFT.safeMint(deployer.address, sampleURIs[i % 5]);
    console.log(`Minted RentableNFT #${i}`);
  }

  // ============ Create Sample Listings ============
  console.log("\n--- Creating Sample Listings ---");

  const directListings = await ethers.getContractAt("DirectListings", directListingsAddress);
  
  // Approve marketplace for NFTs
  await nft721.setApprovalForAll(directListingsAddress, true);
  console.log("NFT721 approved for DirectListings");

  // Create 5 sample listings
  const listingPrices = [
    ethers.parseUnits("100", 6),    // 100 USDC
    ethers.parseUnits("250", 6),    // 250 USDC
    ethers.parseUnits("0.5", 18),   // 0.5 WETH
    ethers.parseUnits("1000", 18),  // 1000 DAI
    ethers.parseUnits("500", 6),    // 500 USDC
  ];

  const listingCurrencies = [
    await mockUSDC.getAddress(),
    await mockUSDC.getAddress(),
    await mockWETH.getAddress(),
    await mockDAI.getAddress(),
    await mockUSDC.getAddress(),
  ];

  const now = Math.floor(Date.now() / 1000);
  const oneWeek = 7 * 24 * 60 * 60;

  for (let i = 0; i < 5; i++) {
    await directListings.createListing({
      nftContract: await nft721.getAddress(),
      tokenId: i,
      currency: listingCurrencies[i],
      price: listingPrices[i],
      startTime: now,
      endTime: now + oneWeek,
    });
    console.log(`Created listing for NFT721 #${i}`);
  }

  // ============ Create Sample Rental Listings ============
  console.log("\n--- Creating Sample Rental Listings ---");

  // Approve rental marketplace for rentable NFTs
  await rentableNFT.setApprovalForAll(await rentalMarketplace.getAddress(), true);
  console.log("RentableNFT approved for RentalMarketplace");

  for (let i = 0; i < 3; i++) {
    await rentalMarketplace.listForRent(
      await rentableNFT.getAddress(),
      i,
      await mockUSDC.getAddress(),
      ethers.parseUnits("0.1", 6),    // 0.1 USDC per block
      ethers.parseUnits("10", 6),     // 10 USDC collateral
      100,                            // Min 100 blocks
      10000                           // Max 10000 blocks
    );
    console.log(`Created rental listing for RentableNFT #${i}`);
  }

  // ============ Output Deployment Addresses ============
  console.log("\n============ DEPLOYMENT COMPLETE ============");
  console.log("\nContract Addresses:");
  console.log("-------------------");
  console.log(`MockUSDC: ${await mockUSDC.getAddress()}`);
  console.log(`MockDAI: ${await mockDAI.getAddress()}`);
  console.log(`MockWETH: ${await mockWETH.getAddress()}`);
  console.log(`NFT721: ${await nft721.getAddress()}`);
  console.log(`RentableNFT: ${await rentableNFT.getAddress()}`);
  console.log(`MarketplaceV3: ${await marketplace.getAddress()}`);
  console.log(`DirectListings: ${directListingsAddress}`);
  console.log(`EnglishAuctions: ${englishAuctionsAddress}`);
  console.log(`Offers: ${offersAddress}`);
  console.log(`Blend: ${await blend.getAddress()}`);
  console.log(`BNPL: ${await bnpl.getAddress()}`);
  console.log(`RentalMarketplace: ${await rentalMarketplace.getAddress()}`);

  // Output for .env file
  console.log("\n--- Copy to backend/.env ---");
  console.log(`MOCK_USDC_ADDRESS=${await mockUSDC.getAddress()}`);
  console.log(`MOCK_DAI_ADDRESS=${await mockDAI.getAddress()}`);
  console.log(`MOCK_WETH_ADDRESS=${await mockWETH.getAddress()}`);
  console.log(`NFT721_ADDRESS=${await nft721.getAddress()}`);
  console.log(`RENTABLE_NFT_ADDRESS=${await rentableNFT.getAddress()}`);
  console.log(`MARKETPLACE_ADDRESS=${await marketplace.getAddress()}`);
  console.log(`DIRECT_LISTINGS_ADDRESS=${directListingsAddress}`);
  console.log(`ENGLISH_AUCTIONS_ADDRESS=${englishAuctionsAddress}`);
  console.log(`OFFERS_ADDRESS=${offersAddress}`);
  console.log(`BLEND_ADDRESS=${await blend.getAddress()}`);
  console.log(`BNPL_ADDRESS=${await bnpl.getAddress()}`);
  console.log(`RENTAL_MARKETPLACE_ADDRESS=${await rentalMarketplace.getAddress()}`);

  // Output JSON for frontend
  const deploymentInfo = {
    mockUSDC: await mockUSDC.getAddress(),
    mockDAI: await mockDAI.getAddress(),
    mockWETH: await mockWETH.getAddress(),
    nft721: await nft721.getAddress(),
    rentableNFT: await rentableNFT.getAddress(),
    marketplace: await marketplace.getAddress(),
    directListings: directListingsAddress,
    englishAuctions: englishAuctionsAddress,
    offers: offersAddress,
    blend: await blend.getAddress(),
    bnpl: await bnpl.getAddress(),
    rentalMarketplace: await rentalMarketplace.getAddress(),
  };

  // Write deployment info to file
  const fs = require('fs');
  fs.writeFileSync(
    './deployments.json',
    JSON.stringify(deploymentInfo, null, 2)
  );
  console.log("\nDeployment info saved to deployments.json");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
