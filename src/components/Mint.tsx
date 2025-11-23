"use client";

import { useCallback, useState, useEffect } from "react";
import { useAccount } from "wagmi";
import { useReadContract } from "wagmi";
import type { ContractFunctionParameters } from "viem";
import {
  Transaction,
  TransactionButton,
} from "@coinbase/onchainkit/transaction";
import type { LifecycleStatus } from "@coinbase/onchainkit/transaction";
import { CONTRACT_ADDRESS, CONTRACT_ABI } from "../contracts/deployedContracts";
import { cofhejs, FheTypes } from "cofhejs/web";
import { useCofheStore } from "../store/cofheStore";

// Info icon SVG
const InfoIcon = ({ className }: { className?: string }) => (
  <svg
    className={className}
    fill="none"
    viewBox="0 0 24 24"
    stroke="currentColor"
  >
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={2}
      d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
    />
  </svg>
);

/**
 * BalanceDisplay Component
 *
 * Displays the user's encrypted eUSDC balance with decrypt functionality
 */
const BalanceDisplay = ({
  encryptedBalance,
  resetKey,
}: {
  encryptedBalance: bigint | undefined;
  resetKey: number;
}) => {
  const [value, setValue] = useState<string | null>(null);
  const [isDecrypting, setIsDecrypting] = useState(false);
  const [isVisible, setIsVisible] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [showTooltip, setShowTooltip] = useState(false);

  // Reset when balance changes
  useEffect(() => {
    setValue(null);
    setIsVisible(false);
    setErrorMessage(null);
  }, [encryptedBalance, resetKey]);

  const handleToggle = async () => {
    if (!encryptedBalance || isDecrypting) return;

    // If we have a value, just toggle visibility
    if (value) {
      setIsVisible(!isVisible);
      return;
    }

    // Otherwise, decrypt first
    setIsDecrypting(true);
    setErrorMessage(null);
    try {
      const decryptedValue = await cofhejs.unseal(
        encryptedBalance,
        FheTypes.Uint64
      );

      if (decryptedValue.success) {
        // Convert from wei (6 decimals) to eUSDC
        const balanceInWei = BigInt(decryptedValue.data!.toString());
        const balanceInEUSDC = Number(balanceInWei) / 1e6;
        setValue(balanceInEUSDC.toFixed(2));
        setIsVisible(true);
      } else {
        setErrorMessage(
          "You are not allowed to decrypt yet, interact with the contract first"
        );
      }
    } catch (error) {
      console.error("Decryption error:", error);
      setErrorMessage("An unexpected error occurred during decryption");
    } finally {
      setIsDecrypting(false);
    }
  };

  const renderContent = () => {
    if (isDecrypting) return "decrypting...";
    if (value && isVisible) return `${value} eUSDC`;
    return "encryp*ed";
  };

  const showHint = !value && !isDecrypting && encryptedBalance;
  const content = renderContent();

  return (
    <div className="w-full">
      <div className="flex items-center justify-center gap-2 mb-2">
        <p className="text-xs sm:text-sm text-white font-(family-name:--font-clash)">
          Your Balance:
        </p>
        <div
          className="relative"
          onMouseEnter={() => setShowTooltip(true)}
          onMouseLeave={() => setShowTooltip(false)}
          onClick={() => setShowTooltip(!showTooltip)}
          onTouchStart={() => setShowTooltip(!showTooltip)}
        >
          <InfoIcon className="w-3 h-3 sm:w-4 sm:h-4 text-fhenix-cyan cursor-help" />
          {showTooltip && (
            <div
              className="absolute bottom-full left-0 mb-2 px-3 py-2 text-xs text-white bg-gray-900 rounded whitespace-nowrap z-10 font-(family-name:--font-clash)"
              style={{
                boxShadow: "0 2px 8px rgba(0,0,0,0.3)",
              }}
            >
              This value is encrypted on-chain, only you can decrypt it.
              <div
                className="absolute top-full left-4 w-0 h-0"
                style={{
                  borderLeft: "6px solid transparent",
                  borderRight: "6px solid transparent",
                  borderTop: "6px solid #111827",
                }}
              />
            </div>
          )}
        </div>
      </div>
      <div className="flex flex-col flex-1 gap-2">
        <button
          onClick={handleToggle}
          disabled={!encryptedBalance || isDecrypting}
          className="flex flex-1 px-4 sm:px-6 py-4 sm:py-5 items-center justify-center transition-all hover:scale-105 hover:opacity-90 disabled:hover:scale-100 disabled:hover:opacity-70 cursor-pointer min-h-[80px]"
          style={{
            borderRadius: "0",
            background:
              "linear-gradient(135deg, rgba(10, 217, 220, 0.1) 0%, rgba(10, 217, 220, 0.05) 100%)",
            border: "2px solid rgba(10, 217, 220, 0.3)",
          }}
        >
          <div className="flex flex-col items-center justify-center gap-2">
            <div className="flex items-center justify-center gap-2 sm:gap-3">
              {isDecrypting && (
                <span className="inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
              )}
              <span className="text-xl sm:text-2xl font-bold text-white font-(family-name:--font-clash) tracking-tight">
                {content.split("").map((char, idx) => (
                  <span
                    key={idx}
                    className={char === "*" ? "text-fhenix-cyan" : ""}
                  >
                    {char}
                  </span>
                ))}
              </span>
            </div>
            {showHint && (
              <span className="text-xs sm:text-sm text-fhenix-cyan font-(family-name:--font-clash) opacity-70">
                Click to decrypt
              </span>
            )}
          </div>
        </button>
        {errorMessage && (
          <div
            className="px-3 sm:px-4 py-2 text-xs sm:text-sm text-center font-(family-name:--font-clash)"
            style={{
              backgroundColor: "rgba(239, 68, 68, 0.1)",
              border: "1px solid rgba(239, 68, 68, 0.3)",
              borderRadius: "0",
              color: "#fca5a5",
            }}
          >
            {errorMessage}
          </div>
        )}
      </div>
    </div>
  );
};

/**
 * Mint Component
 *
 * A simple component with a mint button and balance display for eUSDC
 */
export const Mint = () => {
  const { address } = useAccount();
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [resetKey, setResetKey] = useState(0);
  const balanceUpdateTrigger = useCofheStore(
    (state) => state.balanceUpdateTrigger
  );

  // Read the user's encrypted balance
  const { data: encryptedBalance, refetch } = useReadContract({
    address: CONTRACT_ADDRESS as `0x${string}`,
    abi: CONTRACT_ABI,
    functionName: "confidentialBalanceOf",
    args: address ? [address] : undefined,
  });

  // Listen for balance update triggers from other components
  useEffect(() => {
    if (balanceUpdateTrigger > 0) {
      refetch();
      setResetKey((prev) => prev + 1);
    }
  }, [balanceUpdateTrigger, refetch]);

  const handleOnStatus = useCallback(
    async (status: LifecycleStatus) => {
      console.log("Mint transaction status:", status);
      if (status.statusName === "success") {
        console.log("Mint transaction successful");

        // Wait for blockchain to update
        await new Promise((resolve) => setTimeout(resolve, 1000));

        // Refetch the balance
        await refetch();

        // Force reset of the balance display
        setResetKey((prev) => prev + 1);

        // Show success message
        setSuccessMessage("Success! Minted 10 encrypted USDC");

        // Auto-clear success message after 3 seconds
        setTimeout(() => setSuccessMessage(null), 3000);
      }
    },
    [refetch]
  );

  // Mint 10 eUSDC with 6 decimals: 5 * 10^6
  const calls: ContractFunctionParameters[] = [
    {
      address: CONTRACT_ADDRESS as `0x${string}`,
      abi: CONTRACT_ABI as ContractFunctionParameters["abi"],
      functionName: "mint",
      args: [],
    },
  ];

  return (
    <div className="flex flex-col px-4 sm:px-8 py-6 sm:py-8 items-center gap-4 w-full max-w-2xl mx-auto">
      <h2 className="text-lg sm:text-xl font-semibold text-white font-(family-name:--font-clash) text-center">
        Mint eUSDC
      </h2>

      {successMessage && (
        <div
          className="w-full px-3 sm:px-4 py-2 text-xs sm:text-sm text-center font-(family-name:--font-clash)"
          style={{
            backgroundColor: "rgba(34, 197, 94, 0.1)",
            border: "1px solid rgba(34, 197, 94, 0.3)",
            borderRadius: "0",
            color: "#86efac",
          }}
        >
          {successMessage}
        </div>
      )}

      {/* Balance Display */}
      <BalanceDisplay
        encryptedBalance={encryptedBalance as bigint | undefined}
        resetKey={resetKey}
      />

      {/* Mint Button */}
      <Transaction calls={calls} onStatus={handleOnStatus} resetAfter={2000}>
        <TransactionButton
          render={({ status, onSubmit, isDisabled }) => {
            const isPending = status === "pending";
            return (
              <button
                className={`px-6 py-3 font-semibold uppercase tracking-widest transition-all font-(family-name:--font-clash) text-sm sm:text-base ${
                  isPending || isDisabled
                    ? "opacity-50 cursor-not-allowed"
                    : "hover:opacity-80"
                }`}
                style={{
                  backgroundColor: "#FFFFFF",
                  color: "#011623",
                  border: "none",
                  borderRadius: "0",
                }}
                onClick={onSubmit}
                disabled={isPending || isDisabled || !address}
              >
                {isPending && (
                  <span className="inline-block w-4 h-4 border-2 border-fhenix-dark border-t-transparent rounded-full animate-spin mr-2"></span>
                )}
                Mint 10 eUSDC
              </button>
            );
          }}
        />
      </Transaction>
    </div>
  );
};
