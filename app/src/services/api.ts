/**
 * TrustPay AI — API Service (x402-powered)
 * /score and /voice/* go through the x402 payment handshake.
 */

import { CONFIG } from "../utils/config";
import { x402fetch, x402Tracker } from "./x402Client";

export interface Message { role: "buyer" | "seller"; content: string; timestamp: number; }
export interface DealContext {
  dealId: string; amountSOL: number; description: string;
  buyerAddress: string; sellerAddress: string;
  sellerAccountAgeDays?: number; previousDealsCompleted?: number;
}
export interface RiskScore {
  score: number; level: "low" | "medium" | "high" | "critical";
  flags: string[]; explanation: string;
  recommendation: "release" | "monitor" | "pause" | "cancel";
  messageRisks: { index: number; risk: number; reason: string }[];
}

async function x402Post<T>(path: string, body: object, type: "score" | "voice"): Promise<T> {
  const url = `${CONFIG.API_BASE_URL}${path}`;
  const priceUSDC = type === "score" ? CONFIG.X402.SCORE_PRICE_USDC : CONFIG.X402.VOICE_PRICE_USDC;
  const res = await x402fetch(url, {
    method: "POST", body, demoMode: true,
    onPayment: async (details) => { console.log(`[x402] ${details.price} ${details.asset} → ${path}`); return true; },
  });
  if (!res.ok) throw new Error(`API ${res.status}: ${await res.text()}`);
  x402Tracker.record(type, priceUSDC);
  return res.json() as Promise<T>;
}

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${CONFIG.API_BASE_URL}${path}`);
  if (!res.ok) throw new Error(`API ${res.status}: ${await res.text()}`);
  return res.json() as Promise<T>;
}

export const api = {
  scoreConversation: (messages: Message[], deal: DealContext) =>
    x402Post<{ success: boolean; risk: RiskScore }>("/score", { messages, deal }, "score"),
  voiceStatus: (dealId: string, amountSOL: number, state: string) =>
    x402Post<{ audioBase64: string; text: string }>("/voice/status", { dealId, amountSOL, state }, "voice"),
  voiceRisk: (risk: RiskScore) =>
    x402Post<{ audioBase64: string; text: string }>("/voice/risk", risk, "voice"),
  voiceDecision: (recommendation: string, amountSOL: number) =>
    x402Post<{ audioBase64: string; text: string }>("/voice/decision", { recommendation, amountSOL }, "voice"),
  getDemoScam: () => get<{ messages: Message[]; deal: DealContext; risk: RiskScore }>("/demo/scam"),
  getDemoSafe: () => get<{ messages: Message[]; deal: DealContext; risk: RiskScore }>("/demo/safe"),
  health: () => get<{ status: string }>("/health"),
};
