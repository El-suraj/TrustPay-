/**
 * TrustPay AI — App Config
 * Expo edition with x402 micropayment support.
 */

export const CONFIG = {
  API_BASE_URL: process.env.EXPO_PUBLIC_API_URL ?? "http://10.0.2.2:3001/api",
  SOLANA_RPC_URL: process.env.EXPO_PUBLIC_SOLANA_RPC_URL ?? "https://api.devnet.solana.com",
  SOLANA_CLUSTER: "devnet" as const,
  PROGRAM_ID: process.env.EXPO_PUBLIC_PROGRAM_ID ?? "TrustPay1111111111111111111111111111111111111",

  X402: {
    SCORE_PRICE_USDC: 0.001,
    VOICE_PRICE_USDC: 0.0005,
    PRICE_DISPLAY: { score: "$0.001", voice: "$0.0005" },
  },
};

export const RISK_COLORS = { low: "#22c55e", medium: "#f59e0b", high: "#ef4444", critical: "#7c3aed" };
export const RISK_LABELS = { low: "✅ Low Risk", medium: "⚠️ Medium Risk", high: "🔴 High Risk", critical: "🚨 Critical" };
export const STATE_LABELS: Record<string, string> = {
  Initialized: "Awaiting Deposit", Locked: "Funds Secured", Released: "Payment Sent",
  Cancelled: "Cancelled", Disputed: "⚠️ Paused",
};
export const STATE_COLORS: Record<string, string> = {
  Initialized: "#6366f1", Locked: "#3b82f6", Released: "#22c55e", Cancelled: "#6b7280", Disputed: "#ef4444",
};
