/**
 * MiniApp configuration object. Must follow the Farcaster MiniApp specification.
 *
 * @see {@link https://miniapps.farcaster.xyz/docs/guides/publishing}
 */
export const minikitConfig = {
  accountAssociation: {
    header:
      "eyJmaWQiOjI1MTQzMywidHlwZSI6ImF1dGgiLCJrZXkiOiIweDJFMTMwMDI4OWU1MzI3OTc0MGExNGI2MjNFQWU0YzBhYUNDRTFiRjcifQ",
    payload: "eyJkb21haW4iOiJodHRwczovL3d3dy5mNDAyLmlvLyJ9",
    signature:
      "dDDmK+m1HHrqHw1nnARW1dBxBNO7hYu1LJ6SRA+uIQxEfMYxeiZkKcurxy4z9gOS7xAIKqKXl3EKyCUHSPxgZhw=",
  },
  miniapp: {
    name: "Fhenix 402",
    version: "1",
    iconUrl: "https://www.f402.io/minilogo.png",
    homeUrl: "https://www.f402.io",
    splashImageUrl: "https://www.f402.io/minilogo.png",
    splashBackgroundColor: "#011623",
    webhookUrl: "https://www.f402.io/api/webhook",
    subtitle: "x402 with privacy",
    description: "Fhenix402 with privacy",
    primaryCategory: "finance",
    tags: ["fhenix", "402", "x402", "fhe", "privacy"],
    heroImageUrl: "https://www.f402.io/f402.png",
    tagline: "Private payment onchain",
    ogImageUrl: "https://www.f402.io/f402.png",
  },
  baseBuilder: {
    ownerAddress: "0x04beb550D7fF404E7bF4819B0b47a2B1711cDFfa",
  },
} as const;
