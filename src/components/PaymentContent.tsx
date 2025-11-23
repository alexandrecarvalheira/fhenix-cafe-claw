"use client";

import { useCallback, useState, useEffect } from "react";
import { useAccount } from "wagmi";
import type { ContractFunctionParameters } from "viem";
import {
  Transaction,
  TransactionButton,
} from "@coinbase/onchainkit/transaction";
import type { LifecycleStatus } from "@coinbase/onchainkit/transaction";
import { CONTRACT_ADDRESS, CONTRACT_ABI } from "../contracts/deployedContracts";
import { cofhejs, Encryptable } from "cofhejs/web";
import { useCofheStore } from "../store/cofheStore";
import ReactMarkdown from "react-markdown";

interface PaymentInfo {
  walletAddress: string;
  chainId: string;
  amount: string;
  currency: string;
}

interface PaymentErrorResponse {
  error: string;
  message: string;
  payment?: PaymentInfo;
  instructions?: string;
  details?: string;
}

interface PaymentContentProps {
  contentId: string;
  title?: string;
}

/**
 * PaymentContent Component
 *
 * Implements HTTP 402 payment flow with encrypted USDC transfers
 */
export const PaymentContent = ({
  contentId,
  title = "Premium Content",
}: PaymentContentProps) => {
  const { address } = useAccount();
  const triggerBalanceUpdate = useCofheStore(
    (state) => state.triggerBalanceUpdate
  );
  const [paymentInfo, setPaymentInfo] = useState<PaymentInfo | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [, setTransactionHash] = useState<string | null>(null);
  const [content, setContent] = useState<string | null>(null);
  const [contentType, setContentType] = useState<string | null>(null);
  const [isPaid, setIsPaid] = useState(false);
  const [fullResponseData, setFullResponseData] = useState(null);

  // Fetch payment info on mount
  useEffect(() => {
    fetchPaymentInfo();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contentId]);

  const fetchPaymentInfo = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await fetch(
        `/api/payment-content?contentId=${encodeURIComponent(contentId)}`
      );
      const data = await response.json();

      if (response.status === 402 && data.payment) {
        // Payment required - store payment info
        setPaymentInfo(data.payment);
      } else if (response.ok) {
        // Already paid or no payment required
        setIsPaid(true);
      } else {
        setError(data.message || "Failed to fetch payment information");
      }
    } catch (err) {
      console.error("Error fetching payment info:", err);
      setError("Failed to connect to payment server");
    } finally {
      setIsLoading(false);
    }
  };

  const fetchContent = useCallback(
    async (txHash: string) => {
      setIsLoading(true);
      setError(null);
      try {
        const response = await fetch(
          `/api/payment-content?txHash=${encodeURIComponent(
            txHash
          )}&contentId=${encodeURIComponent(contentId)}`
        );

        const contentTypeHeader = response.headers.get("content-type");
        setContentType(contentTypeHeader);

        if (response.ok) {
          // Payment successful - got content
          if (contentTypeHeader?.includes("application/json")) {
            const data = await response.json();
            setFullResponseData(data); // Store the full response data
            // Extract the "content" field if it exists, otherwise stringify the whole JSON
            if (data.content && typeof data.content === "string") {
              setContent(data.content);
              setContentType("text/markdown"); // Treat extracted content as markdown
            } else {
              setContent(JSON.stringify(data, null, 2));
            }
          } else if (contentTypeHeader?.includes("text")) {
            const text = await response.text();
            setContent(text);
          } else {
            // Binary content (image, PDF, etc.)
            const blob = await response.blob();
            const url = URL.createObjectURL(blob);
            setContent(url);
          }
          setIsPaid(true);
        } else {
          // Payment verification failed
          const errorData: PaymentErrorResponse = await response.json();
          setError(
            errorData.message ||
              errorData.details ||
              "Payment verification failed"
          );
        }
      } catch (err) {
        console.error("Error fetching content:", err);
        setError("Failed to fetch content after payment");
      } finally {
        setIsLoading(false);
      }
    },
    [contentId]
  );

  const handleOnStatus = useCallback(
    async (status: LifecycleStatus) => {
      console.log("Payment transaction status:", status);
      if (status.statusName === "success") {
        console.log("Payment transaction successful");

        // Get transaction hash from the status
        const txHash =
          status.statusData?.transactionReceipts[0].transactionHash;

        if (txHash) {
          setTransactionHash(txHash);
          // Wait a moment for transaction to be confirmed
          await new Promise((resolve) => setTimeout(resolve, 2000));
          triggerBalanceUpdate();
          // Fetch content with transaction hash
          await fetchContent(txHash);
          // Trigger balance update in Mint component
        } else {
          setError("Transaction succeeded but no hash was returned");
        }
      }
    },
    [triggerBalanceUpdate, fetchContent]
  );

  // Prepare encrypted transfer transaction
  const preparePaymentTransaction = useCallback(async (): Promise<
    ContractFunctionParameters[]
  > => {
    if (!paymentInfo) return [];

    console.log(paymentInfo);

    // Convert amount from decimal USDC to base units (6 decimals)
    // Example: "0.01" USDC -> 10000 base units (0.01 * 1e6)
    // Use string manipulation to avoid floating-point precision issues
    const amountInBaseUnits = (() => {
      const [whole = "0", decimal = ""] = paymentInfo.amount.split(".");
      const paddedDecimal = decimal.padEnd(6, "0").slice(0, 6);
      return (BigInt(whole) * BigInt(1e6) + BigInt(paddedDecimal)).toString();
    })();

    // Encrypt the payment amount (6 decimals)
    const encryptedAmount = await cofhejs.encrypt([
      Encryptable.uint64(amountInBaseUnits),
    ] as const);

    const calls: ContractFunctionParameters[] = [
      {
        address: CONTRACT_ADDRESS as `0x${string}`,
        abi: CONTRACT_ABI as ContractFunctionParameters["abi"],
        functionName: "confidentialTransfer",
        args: [
          paymentInfo.walletAddress as `0x${string}`,
          encryptedAmount.data?.[0],
        ],
      },
    ];

    return calls;
  }, [paymentInfo]);

  // Render content based on type
  const renderContent = () => {
    if (!content || !contentType) return null;

    if (contentType.includes("image")) {
      return (
        <div className="w-full flex justify-center">
          <img
            src={content}
            alt="Paid content"
            className="max-w-full h-auto rounded"
            style={{ maxHeight: "500px" }}
          />
        </div>
      );
    }

    if (contentType.includes("markdown")) {
      return (
        <div className="w-full flex flex-col gap-4">
          <div
            className="w-full p-4 text-sm text-white overflow-auto prose prose-invert max-w-none"
            style={{
              backgroundColor: "#1a1a1a",
              borderRadius: "4px",
              maxHeight: "400px",
            }}
          >
            <ReactMarkdown
              components={{
                a: ({ ...props }) => (
                  <a
                    {...props}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-cyan-400 hover:text-cyan-300 underline"
                  />
                ),
              }}
            >
              {content}
            </ReactMarkdown>
          </div>
          {fullResponseData && (
            <div
              className="w-full p-4 text-sm text-white font-mono overflow-auto"
              style={{
                backgroundColor: "#1a1a1a",
                borderRadius: "4px",
                maxHeight: "400px",
              }}
            >
              <pre className="whitespace-pre-wrap">
                {JSON.stringify(fullResponseData, null, 2)}
              </pre>
            </div>
          )}
        </div>
      );
    }

    if (contentType.includes("text") || contentType.includes("json")) {
      return (
        <div
          className="w-full p-4 text-sm text-white font-mono overflow-auto"
          style={{
            backgroundColor: "#1a1a1a",
            borderRadius: "4px",
            maxHeight: "400px",
          }}
        >
          <pre className="whitespace-pre-wrap">{content}</pre>
        </div>
      );
    }

    if (contentType.includes("pdf")) {
      return (
        <div className="w-full">
          <a
            href={content}
            download="content.pdf"
            className="px-6 py-3 font-semibold uppercase tracking-widest transition-all hover:opacity-80 font-(family-name:--font-clash) text-sm"
            style={{
              backgroundColor: "#FFFFFF",
              color: "#011623",
              border: "none",
              borderRadius: "0",
              display: "inline-block",
            }}
          >
            Download PDF
          </a>
        </div>
      );
    }

    return (
      <div className="text-white text-sm">
        Content received. Content-Type: {contentType}
      </div>
    );
  };

  if (isLoading && !paymentInfo) {
    return (
      <div
        className="flex flex-col px-4 sm:px-8 py-6 sm:py-8 items-center gap-4 w-full max-w-2xl mx-auto"
        style={{ backgroundColor: "#122531" }}
      >
        <div className="flex items-center gap-2 text-white">
          <span className="inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
          <span className="text-sm font-(family-name:--font-clash)">
            Fetching payment details...
          </span>
        </div>
      </div>
    );
  }

  if (isPaid && content) {
    return (
      <div
        className="flex flex-col px-4 sm:px-8 py-6 sm:py-8 items-center gap-4 w-full max-w-2xl mx-auto"
        style={{ backgroundColor: "#122531" }}
      >
        <h2 className="text-lg sm:text-xl font-semibold text-white font-(family-name:--font-clash) text-center">
          Content Unlocked!
        </h2>

        <div
          className="w-full px-3 sm:px-4 py-2 text-xs sm:text-sm text-center font-(family-name:--font-clash)"
          style={{
            backgroundColor: "rgba(34, 197, 94, 0.1)",
            border: "1px solid rgba(34, 197, 94, 0.3)",
            borderRadius: "0",
            color: "#86efac",
          }}
        >
          Payment verified successfully!
        </div>

        <div className="w-full">{renderContent()}</div>
      </div>
    );
  }

  if (!paymentInfo) {
    return (
      <div
        className="flex flex-col px-4 sm:px-8 py-6 sm:py-8 items-center gap-4 w-full max-w-2xl mx-auto"
        style={{ backgroundColor: "#122531" }}
      >
        <div className="text-white text-sm font-(family-name:--font-clash)">
          {error || "Unable to load payment information"}
        </div>
      </div>
    );
  }

  return (
    <div
      className="flex flex-col px-4 sm:px-8 py-6 sm:py-8 items-center gap-4 w-full max-w-2xl mx-auto"
      style={{ backgroundColor: "#122531" }}
    >
      <h2 className="text-lg sm:text-xl font-semibold text-white font-(family-name:--font-clash) text-center">
        {title}
      </h2>

      {error && (
        <div
          className="w-full px-3 sm:px-4 py-2 text-xs sm:text-sm text-center font-(family-name:--font-clash)"
          style={{
            backgroundColor: "rgba(239, 68, 68, 0.1)",
            border: "1px solid rgba(239, 68, 68, 0.3)",
            borderRadius: "0",
            color: "#fca5a5",
          }}
        >
          {error}
        </div>
      )}

      {/* Payment Info Display */}
      <div
        className="w-full px-4 sm:px-6 py-4 sm:py-5"
        style={{
          borderRadius: "0",
          background:
            "linear-gradient(135deg, rgba(10, 217, 220, 0.1) 0%, rgba(10, 217, 220, 0.05) 100%)",
          border: "2px solid rgba(10, 217, 220, 0.3)",
        }}
      >
        <div className="flex flex-col gap-2 text-center">
          <div className="text-xs sm:text-sm text-gray-300 font-(family-name:--font-clash)">
            Payment Required
          </div>
          <div className="text-2xl sm:text-3xl font-bold text-white font-(family-name:--font-clash)">
            {paymentInfo.amount} {paymentInfo.currency}
          </div>
          <div className="text-xs text-gray-400 font-mono break-all">
            To: {paymentInfo.walletAddress.slice(0, 10)}...
            {paymentInfo.walletAddress.slice(-8)}
          </div>
        </div>
      </div>

      {/* Payment Button */}
      {isLoading ? (
        <div className="flex items-center gap-2 text-white">
          <span className="inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
          <span className="text-sm font-(family-name:--font-clash)">
            Verifying payment...
          </span>
        </div>
      ) : (
        <Transaction
          calls={preparePaymentTransaction}
          onStatus={handleOnStatus}
          resetAfter={2000}
        >
          <TransactionButton
            render={({ status, onSubmit, isDisabled }) => {
              const isPending = status === "pending";
              return (
                <button
                  className={`px-6 py-3 font-semibold uppercase tracking-widest transition-all font-(family-name:--font-clash) text-sm sm:text-base ${
                    isPending || isDisabled || !address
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
                  Pay {paymentInfo.amount} {paymentInfo.currency}
                </button>
              );
            }}
          />
        </Transaction>
      )}

      <div className="text-xs text-gray-400 text-center font-(family-name:--font-clash) max-w-md">
        This payment uses encrypted amounts. The exact amount will remain
        private on the blockchain.
      </div>
    </div>
  );
};
