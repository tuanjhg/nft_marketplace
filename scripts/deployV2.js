const hre = require('hardhat')

async function main() {
  console.log('Deploying MarketplaceV2 with ERC-20 fee support and lazy minting...')

  // Deploy NFT Contract
  console.log('Deploying NFT contract...')
  const NFT = await hre.ethers.getContractFactory('NFT')
  
  // We need to deploy marketplace first to get its address for NFT constructor
  // So we'll use a temporary address and update it
  const tempAddress = '0x0000000000000000000000000000000000000000'
  const nft = await NFT.deploy(tempAddress)
  await nft.deployed()
  console.log('NFT deployed to:', nft.address)

  // Deploy Marketplace Token (ERC-20 for listing fees)
  console.log('Deploying MarketplaceToken...')
  const MarketplaceToken = await hre.ethers.getContractFactory('MarketplaceToken')
  const token = await MarketplaceToken.deploy()
  await token.deployed()
  console.log('MarketplaceToken deployed to:', token.address)

  // Deploy MarketplaceV2 Contract
  console.log('Deploying MarketplaceV2...')
  const MarketplaceV2 = await hre.ethers.getContractFactory('MarketplaceV2')
  const marketplace = await MarketplaceV2.deploy(nft.address)
  await marketplace.deployed()
  console.log('MarketplaceV2 deployed to:', marketplace.address)

  // Update NFT contract with correct marketplace address
  console.log('Updating NFT contract with marketplace address...')
  // Note: The current NFT contract doesn't have a setter, so we need to redeploy
  const nftFinal = await NFT.deploy(marketplace.address)
  await nftFinal.deployed()
  console.log('NFT (final) deployed to:', nftFinal.address)

  // Configure ERC-20 listing fee (example: 10 MKT tokens)
  console.log('Configuring ERC-20 listing fee...')
  const listingFeeAmount = hre.ethers.utils.parseEther('10') // 10 MKT tokens
  await marketplace.setListingFeeToken(token.address, listingFeeAmount)
  console.log('ERC-20 listing fee configured: 10 MKT tokens')

  console.log('\n=== Deployment Summary ===')
  console.log('NFT Contract:', nftFinal.address)
  console.log('MarketplaceV2 Contract:', marketplace.address)
  console.log('MarketplaceToken Contract:', token.address)
  console.log('\n=== Configuration ===')
  console.log('Native listing fee:', hre.ethers.utils.formatEther(await marketplace.getListingFee()), 'MATIC')
  const [tokenAddr, tokenAmount] = await marketplace.getListingFeeToken()
  console.log('ERC-20 listing fee:', hre.ethers.utils.formatEther(tokenAmount), 'MKT')
  console.log('ERC-20 token address:', tokenAddr)

  console.log('\n=== Save these addresses to .env.local ===')
  console.log(`NFT_CONTRACT_ADDRESS_MUMBAI=${nftFinal.address}`)
  console.log(`MARKETPLACE_CONTRACT_ADDRESS_MUMBAI=${marketplace.address}`)
  console.log(`MARKETPLACE_TOKEN_ADDRESS_MUMBAI=${token.address}`)
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error)
    process.exit(1)
  })
