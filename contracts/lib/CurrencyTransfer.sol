// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";

/**
 * @title CurrencyTransfer
 * @dev Library for handling ERC20 token transfers
 */
library CurrencyTransfer {
    using SafeERC20 for IERC20;

    /// @dev Native ETH address representation
    address public constant NATIVE_TOKEN = address(0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE);

    /**
     * @dev Transfer currency (ERC20 or native ETH)
     */
    function transferCurrency(
        address currency,
        address from,
        address to,
        uint256 amount
    ) internal {
        if (amount == 0) return;

        if (currency == NATIVE_TOKEN) {
            // Native ETH transfer
            if (from == address(this)) {
                (bool success, ) = to.call{value: amount}("");
                require(success, "Native transfer failed");
            } else {
                require(msg.value >= amount, "Insufficient native token");
                (bool success, ) = to.call{value: amount}("");
                require(success, "Native transfer failed");
            }
        } else {
            // ERC20 transfer
            if (from == address(this)) {
                IERC20(currency).safeTransfer(to, amount);
            } else {
                IERC20(currency).safeTransferFrom(from, to, amount);
            }
        }
    }

    /**
     * @dev Transfer ERC20 tokens from one address to another
     */
    function transferERC20(
        address currency,
        address from,
        address to,
        uint256 amount
    ) internal {
        if (amount == 0) return;
        
        if (from == address(this)) {
            IERC20(currency).safeTransfer(to, amount);
        } else {
            IERC20(currency).safeTransferFrom(from, to, amount);
        }
    }

    /**
     * @dev Check ERC20 balance
     */
    function balanceOf(address currency, address account) internal view returns (uint256) {
        if (currency == NATIVE_TOKEN) {
            return account.balance;
        }
        return IERC20(currency).balanceOf(account);
    }

    /**
     * @dev Check ERC20 allowance
     */
    function allowanceOf(
        address currency,
        address owner,
        address spender
    ) internal view returns (uint256) {
        if (currency == NATIVE_TOKEN) {
            return type(uint256).max;
        }
        return IERC20(currency).allowance(owner, spender);
    }
}
