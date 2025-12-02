// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/token/ERC721/extensions/ERC721URIStorage.sol";
import "@openzeppelin/contracts/token/ERC721/extensions/ERC721Enumerable.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title IERC4907
 * @dev Interface for ERC-4907: Rental NFT standard
 */
interface IERC4907 {
    /// @notice Emitted when the user of an NFT is changed or expires is changed
    event UpdateUser(uint256 indexed tokenId, address indexed user, uint64 expires);

    /// @notice Set the user and expires of an NFT
    /// @param tokenId The NFT to set the user for
    /// @param user The new user of the NFT
    /// @param expires UNIX timestamp when the user expires
    function setUser(uint256 tokenId, address user, uint64 expires) external;

    /// @notice Get the user address of an NFT
    /// @param tokenId The NFT to get the user for
    /// @return The user address (returns address(0) if expired)
    function userOf(uint256 tokenId) external view returns (address);

    /// @notice Get the expiration time of a user
    /// @param tokenId The NFT to get the user expires for
    /// @return The expiration timestamp
    function userExpires(uint256 tokenId) external view returns (uint256);
}

/**
 * @title RentableNFT
 * @dev ERC721 with ERC-4907 rental functionality
 * Separates "user" (can use the NFT) from "owner" (owns the NFT)
 */
contract RentableNFT is ERC721, ERC721URIStorage, ERC721Enumerable, IERC4907, Ownable {
    uint256 private _nextTokenId;

    struct UserInfo {
        address user;   // Address of user who can use the NFT
        uint64 expires; // UNIX timestamp when user role expires
    }

    mapping(uint256 => UserInfo) internal _users;

    event NFTMinted(address indexed to, uint256 indexed tokenId, string uri);

    constructor(
        string memory name,
        string memory symbol
    ) ERC721(name, symbol) Ownable(msg.sender) {}

    /**
     * @dev Mint a new NFT with metadata URI
     */
    function safeMint(address to, string memory uri) external returns (uint256) {
        uint256 tokenId = _nextTokenId++;
        _safeMint(to, tokenId);
        _setTokenURI(tokenId, uri);
        emit NFTMinted(to, tokenId, uri);
        return tokenId;
    }

    /**
     * @dev Batch mint multiple NFTs
     */
    function batchMint(
        address to,
        string[] memory uris
    ) external returns (uint256[] memory) {
        uint256[] memory tokenIds = new uint256[](uris.length);
        for (uint256 i = 0; i < uris.length; i++) {
            uint256 tokenId = _nextTokenId++;
            _safeMint(to, tokenId);
            _setTokenURI(tokenId, uris[i]);
            tokenIds[i] = tokenId;
            emit NFTMinted(to, tokenId, uris[i]);
        }
        return tokenIds;
    }

    /**
     * @dev Set the user and expiration for an NFT
     * Only owner or approved can set user
     */
    function setUser(uint256 tokenId, address user, uint64 expires) external override {
        require(
            _isAuthorized(ownerOf(tokenId), msg.sender, tokenId),
            "Not owner or approved"
        );
        _users[tokenId] = UserInfo(user, expires);
        emit UpdateUser(tokenId, user, expires);
    }

    /**
     * @dev Get the current user of an NFT
     * Returns address(0) if user has expired
     */
    function userOf(uint256 tokenId) external view override returns (address) {
        if (uint256(_users[tokenId].expires) >= block.timestamp) {
            return _users[tokenId].user;
        }
        return address(0);
    }

    /**
     * @dev Get the expiration timestamp of the user
     */
    function userExpires(uint256 tokenId) external view override returns (uint256) {
        return _users[tokenId].expires;
    }

    /**
     * @dev Get user info struct
     */
    function getUserInfo(uint256 tokenId) external view returns (address user, uint64 expires) {
        UserInfo memory info = _users[tokenId];
        return (info.user, info.expires);
    }

    /**
     * @dev Check if an NFT currently has an active user
     */
    function hasActiveUser(uint256 tokenId) external view returns (bool) {
        return _users[tokenId].user != address(0) && 
               uint256(_users[tokenId].expires) >= block.timestamp;
    }

    /**
     * @dev Get total supply
     */
    function totalMinted() external view returns (uint256) {
        return _nextTokenId;
    }

    /**
     * @dev Clear user on transfer (per ERC-4907 spec)
     */
    function _update(
        address to,
        uint256 tokenId,
        address auth
    ) internal override(ERC721, ERC721Enumerable) returns (address) {
        address from = super._update(to, tokenId, auth);
        
        // Clear user when NFT is transferred
        if (from != to && _users[tokenId].user != address(0)) {
            delete _users[tokenId];
            emit UpdateUser(tokenId, address(0), 0);
        }
        
        return from;
    }

    // Override required functions
    function tokenURI(
        uint256 tokenId
    ) public view override(ERC721, ERC721URIStorage) returns (string memory) {
        return super.tokenURI(tokenId);
    }

    function supportsInterface(
        bytes4 interfaceId
    ) public view override(ERC721, ERC721URIStorage, ERC721Enumerable) returns (bool) {
        return 
            interfaceId == type(IERC4907).interfaceId ||
            super.supportsInterface(interfaceId);
    }

    function _increaseBalance(
        address account,
        uint128 value
    ) internal override(ERC721, ERC721Enumerable) {
        super._increaseBalance(account, value);
    }
}
