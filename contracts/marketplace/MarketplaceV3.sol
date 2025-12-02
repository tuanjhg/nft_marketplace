// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/Ownable.sol";
import "./DirectListings.sol";
import "./EnglishAuctions.sol";
import "./Offers.sol";

/**
 * @title MarketplaceV3
 * @dev Main marketplace router that aggregates DirectListings, EnglishAuctions, and Offers
 */
contract MarketplaceV3 is Ownable {
    
    // ============ State ============
    
    DirectListings public directListings;
    EnglishAuctions public englishAuctions;
    Offers public offers;
    
    /// @dev Master currency whitelist
    mapping(address => bool) public approvedCurrencies;
    
    // ============ Events ============
    
    event ModulesDeployed(
        address directListings,
        address englishAuctions,
        address offers
    );
    
    event CurrencyApprovalUpdated(address indexed currency, bool approved);

    // ============ Constructor ============

    constructor(
        address _feeRecipient,
        uint256 _platformFeeBps
    ) Ownable(msg.sender) {
        // Deploy sub-modules
        directListings = new DirectListings(_feeRecipient, _platformFeeBps);
        englishAuctions = new EnglishAuctions(_feeRecipient, _platformFeeBps);
        offers = new Offers(_feeRecipient, _platformFeeBps);
        
        // Transfer ownership of modules to this contract for unified management
        directListings.transferOwnership(address(this));
        englishAuctions.transferOwnership(address(this));
        offers.transferOwnership(address(this));
        
        emit ModulesDeployed(
            address(directListings),
            address(englishAuctions),
            address(offers)
        );
    }

    // ============ Currency Management ============

    /**
     * @dev Approve or revoke a currency across all modules
     */
    function setCurrencyApproval(address currency, bool approved) external onlyOwner {
        approvedCurrencies[currency] = approved;
        
        // Propagate to all modules
        directListings.setCurrencyApproval(currency, approved);
        englishAuctions.setCurrencyApproval(currency, approved);
        offers.setCurrencyApproval(currency, approved);
        
        emit CurrencyApprovalUpdated(currency, approved);
    }

    /**
     * @dev Batch approve currencies
     */
    function batchSetCurrencyApproval(
        address[] calldata currencies,
        bool[] calldata approvals
    ) external onlyOwner {
        require(currencies.length == approvals.length, "Length mismatch");
        
        for (uint256 i = 0; i < currencies.length; i++) {
            approvedCurrencies[currencies[i]] = approvals[i];
            directListings.setCurrencyApproval(currencies[i], approvals[i]);
            englishAuctions.setCurrencyApproval(currencies[i], approvals[i]);
            offers.setCurrencyApproval(currencies[i], approvals[i]);
            
            emit CurrencyApprovalUpdated(currencies[i], approvals[i]);
        }
    }

    // ============ Fee Management ============

    /**
     * @dev Set platform fee across all modules
     */
    function setPlatformFee(uint256 _platformFeeBps) external onlyOwner {
        directListings.setPlatformFee(_platformFeeBps);
        englishAuctions.setPlatformFee(_platformFeeBps);
        offers.setPlatformFee(_platformFeeBps);
    }

    /**
     * @dev Set fee recipient across all modules
     */
    function setFeeRecipient(address _feeRecipient) external onlyOwner {
        directListings.setFeeRecipient(_feeRecipient);
        englishAuctions.setFeeRecipient(_feeRecipient);
        offers.setFeeRecipient(_feeRecipient);
    }

    // ============ View Functions ============

    /**
     * @dev Get all module addresses
     */
    function getModules() external view returns (
        address _directListings,
        address _englishAuctions,
        address _offers
    ) {
        return (
            address(directListings),
            address(englishAuctions),
            address(offers)
        );
    }

    /**
     * @dev Check if currency is approved
     */
    function isCurrencyApproved(address currency) external view returns (bool) {
        return approvedCurrencies[currency];
    }
}
