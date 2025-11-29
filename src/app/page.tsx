"use client";
import { useEffect } from "react";
import { useMiniKit } from "@coinbase/onchainkit/minikit";
import { ConnectWalletButton } from "../components/ConnectWalletButton";
import { Footer } from "../components/Footer";
import { usePermit } from "../hooks/usePermit";
import { useCofheStore } from "../store/cofheStore";
import { useAccount } from "wagmi";
import { useCofhe } from "../hooks/useCofhe";
import { Mint } from "../components/Mint";
import { PaymentContent } from "../components/PaymentContent";
import Image from "next/image";

export default function Home() {
  const { isFrameReady, setFrameReady } = useMiniKit();
  const { address: _address } = useAccount();

  const {
    hasValidPermit,
    isGeneratingPermit,
    error: _permitError,
    generatePermit,
  } = usePermit();
  const { isInitialized: isCofheInitialized } = useCofheStore();
  const { isInitializing, isInitialized: _isInitialized } = useCofhe();

  const handleGeneratePermit = async () => {
    const result = await generatePermit();
    if (!result.success) {
      console.error("Failed to generate permit:", result.error);
    }
  };

  // Initialize the  miniapp
  useEffect(() => {
    if (!isFrameReady) {
      setFrameReady();
    }
  }, [setFrameReady, isFrameReady]);

  return (
    <div className="min-h-screen flex flex-col relative overflow-hidden">
      {/* Background Image */}
      <div
        className="absolute inset-0 z-0"
        style={{
          backgroundImage: "url('/ibw_bg.png')",
          backgroundSize: "cover",
          backgroundPosition: "center",
          backgroundRepeat: "no-repeat",
        }}
      />

      {/* Overlay for readability if needed, though assuming bg is dark enough or designed for it */}
      {/* <div className="absolute inset-0 bg-black/30 z-0" /> */}

      <div className="flex-1 flex items-center justify-center p-6 relative z-10">
        <div className="w-full max-w-md">
          <div className="space-y-12 text-center">
            {/* Header Section */}
            <div className="flex flex-col items-center justify-center gap-6">
              <div className="relative">
                {/* Glow effect behind logo? */}
                {/* <div className="absolute inset-0 bg-fhenix-cyan blur-2xl opacity-20 rounded-full"></div> */}
                <Image
                  src="/minilogo.png"
                  alt="Fhenix Logo"
                  width={64}
                  height={64}
                  priority
                  className="relative z-10"
                />
              </div>

              <div className="space-y-2">
                <h1 className="text-6xl font-(family-name:--font-visitor) text-white tracking-wider drop-shadow-[0_2px_0_rgba(0,0,0,0.5)]">
                  402
                </h1>
                <p className="text-xl text-fhenix-cyan font-(family-name:--font-clash) font-medium tracking-wide uppercase">
                  Cafe Claw
                </p>
              </div>
            </div>

            <div className="space-y-6 bg-black/20 backdrop-blur-sm p-6 rounded-2xl border border-white/10">
              <p className="text-lg text-white/90 font-(family-name:--font-clash) leading-relaxed">
                Unlock Swag. <br />
                <span className="text-fhenix-cyan font-semibold">
                  Private by Fhenix.
                </span>
              </p>

              <div className="flex flex-col gap-4 items-center w-full">
                <div className="w-full flex justify-center transform hover:scale-105 transition-transform duration-200">
                  <ConnectWalletButton />
                </div>

                <div className="h-6">
                  <span className="text-xs font-(family-name:--font-geist-mono) text-white/60">
                    {isInitializing && "INITIALIZING SYSTEM..."}
                  </span>
                </div>

                {isCofheInitialized && !hasValidPermit && (
                  <button
                    onClick={handleGeneratePermit}
                    disabled={hasValidPermit || isGeneratingPermit}
                    className="group relative w-full overflow-hidden bg-fhenix-cyan px-8 py-4 transition-all duration-200 hover:bg-white disabled:opacity-50 disabled:cursor-not-allowed clip-path-polygon"
                    style={{
                      clipPath:
                        "polygon(10px 0, 100% 0, 100% calc(100% - 10px), calc(100% - 10px) 100%, 0 100%, 0 10px)",
                    }}
                  >
                    <div className="relative z-10 flex items-center justify-center gap-3">
                      {isGeneratingPermit ? (
                        <>
                          <div className="animate-spin h-4 w-4 border-2 border-black border-t-transparent rounded-full"></div>
                          <span className="font-(family-name:--font-visitor) text-xl text-black tracking-widest">
                            GENERATING...
                          </span>
                        </>
                      ) : (
                        <span className="font-(family-name:--font-visitor) text-xl text-black tracking-widest group-hover:scale-105 transition-transform">
                          START GAME
                        </span>
                      )}
                    </div>
                  </button>
                )}
              </div>
            </div>

            {hasValidPermit && (
              <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 space-y-6">
                <Mint />
                <PaymentContent />
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="relative z-10">
        <Footer />
      </div>
    </div>
  );
}
