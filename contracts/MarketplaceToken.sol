// SPDX-License-Identifier: MIT
pragma solidity ^0.8.4;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title MarketplaceToken
 * @dev Simple ERC-20 token for marketplace listing fees
 * This is a test/example token for demonstration purposes
 */
contract MarketplaceToken is ERC20, Ownable {
    constructor() ERC20("Marketplace Token", "MKT") {
        // Mint initial supply to contract deployer
        _mint(msg.sender, 1000000 * 10**decimals());
    }

    /**
     * @dev Mint tokens (only owner)
     * Useful for distributing tokens to users for testing
     */
    function mint(address to, uint256 amount) external onlyOwner {
        _mint(to, amount);
    }

    /**
     * @dev Faucet function - anyone can request test tokens
     * Remove this in production!
     */
    function faucet() external {
        require(balanceOf(msg.sender) < 1000 * 10**decimals(), "You already have enough tokens");
        _mint(msg.sender, 100 * 10**decimals());
    }
}
