'use client';

import { ReactNode, useEffect, useMemo } from 'react';
import {
  useWriteContract,
  useWaitForTransactionReceipt,
} from 'wagmi';
import { Abi, Address, parseAbi } from 'viem';

interface TransactionButtonProps {
  address: Address;
  abi: Abi | readonly string[];
  functionName: string;
  args?: unknown[];
  value?: bigint;
  onSuccess?: () => void;
  onError?: (error: Error) => void;
  disabled?: boolean;
  className?: string;
  children: ReactNode;
}

export function TransactionButton({
  address,
  abi,
  functionName,
  args = [],
  value,
  onSuccess,
  onError,
  disabled = false,
  className = '',
  children,
}: TransactionButtonProps) {
  // Parse human readable ABI to JSON format if needed
  const parsedAbi = useMemo(() => {
    if (Array.isArray(abi) && abi.length > 0 && typeof abi[0] === 'string') {
      try {
        return parseAbi(abi as readonly string[]);
      } catch (e) {
        console.error('Failed to parse ABI:', e);
        return abi as Abi;
      }
    }
    return abi as Abi;
  }, [abi]);

  const {
    writeContract,
    data: hash,
    isPending: isWritePending,
    error: writeError,
  } = useWriteContract();

  const {
    isLoading: isConfirming,
    isSuccess,
    error: confirmError,
  } = useWaitForTransactionReceipt({
    hash,
  });

  useEffect(() => {
    if (isSuccess && onSuccess) {
      onSuccess();
    }
  }, [isSuccess, onSuccess]);

  useEffect(() => {
    const error = writeError || confirmError;
    if (error && onError) {
      onError(error as Error);
    }
  }, [writeError, confirmError, onError]);

  const handleClick = () => {
    writeContract({
      address,
      abi: parsedAbi,
      functionName,
      args,
      value,
    });
  };

  const isLoading = isWritePending || isConfirming;

  const baseClasses =
    'px-4 py-2 rounded-lg font-medium transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2';

  return (
    <button
      onClick={handleClick}
      disabled={disabled || isLoading}
      className={`${baseClasses} ${className}`}
    >
      {isLoading && (
        <svg
          className="animate-spin h-4 w-4"
          xmlns="http://www.w3.org/2000/svg"
          fill="none"
          viewBox="0 0 24 24"
        >
          <circle
            className="opacity-25"
            cx="12"
            cy="12"
            r="10"
            stroke="currentColor"
            strokeWidth="4"
          />
          <path
            className="opacity-75"
            fill="currentColor"
            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
          />
        </svg>
      )}
      {isWritePending
        ? 'Confirm in Wallet...'
        : isConfirming
        ? 'Confirming...'
        : children}
    </button>
  );
}

// Approval button for ERC20 tokens
interface ApproveButtonProps {
  tokenAddress: Address;
  spender: Address;
  amount: bigint;
  onSuccess?: () => void;
  className?: string;
}

const ERC20_APPROVE_ABI = [
  {
    name: 'approve',
    type: 'function',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'spender', type: 'address' },
      { name: 'amount', type: 'uint256' },
    ],
    outputs: [{ type: 'bool' }],
  },
] as const;

export function ApproveButton({
  tokenAddress,
  spender,
  amount,
  onSuccess,
  className = '',
}: ApproveButtonProps) {
  return (
    <TransactionButton
      address={tokenAddress}
      abi={ERC20_APPROVE_ABI}
      functionName="approve"
      args={[spender, amount]}
      onSuccess={onSuccess}
      className={className || 'bg-yellow-600 hover:bg-yellow-700'}
    >
      Approve Token
    </TransactionButton>
  );
}

// Approval button for ERC721 NFTs
interface ApproveNFTButtonProps {
  nftAddress: Address;
  operator: Address;
  tokenId: bigint;
  onSuccess?: () => void;
  className?: string;
}

const ERC721_APPROVE_ABI = [
  {
    name: 'approve',
    type: 'function',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'to', type: 'address' },
      { name: 'tokenId', type: 'uint256' },
    ],
    outputs: [],
  },
] as const;

export function ApproveNFTButton({
  nftAddress,
  operator,
  tokenId,
  onSuccess,
  className = '',
}: ApproveNFTButtonProps) {
  return (
    <TransactionButton
      address={nftAddress}
      abi={ERC721_APPROVE_ABI}
      functionName="approve"
      args={[operator, tokenId]}
      onSuccess={onSuccess}
      className={className || 'bg-yellow-600 hover:bg-yellow-700'}
    >
      Approve NFT
    </TransactionButton>
  );
}
