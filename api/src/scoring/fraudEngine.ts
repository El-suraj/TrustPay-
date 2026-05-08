/**
 * TrustPay AI — Fraud Scoring Engine
 * Analyzes chat messages and deal context to produce a 0–100 risk score.
 * Uses Claude claude-sonnet-4-20250514 via the Anthropic API.
 */

import Anthropic from "@anthropic-ai/sdk";

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

// ─── Types ────────────────────────────────────────────────────────────────────

export interface Message {
  role: "buyer" | "seller";
  content: string;
  timestamp: number;
}

export interface DealContext {
  dealId: string;
  amountSOL: number;
  description: string;
  buyerAddress: string;
  sellerAddress: string;
  sellerAccountAgeDays?: number;
  previousDealsCompleted?: number;
}

export interface RiskScore {
  score: number; // 0–100
  level: "low" | "medium" | "high" | "critical";
  flags: string[];
  explanation: string;
  recommendation: "release" | "monitor" | "pause" | "cancel";
  messageRisks: { index: number; risk: number; reason: string }[];
}

// ─── Demo suspicious messages (for hackathon demo mode) ──────────────────────

export const DEMO_SCAM_MESSAGES: Message[] = [
  {
    role: "seller",
    content: "Send me the money first before I ship. I have many buyers waiting.",
    timestamp: Date.now() - 300000,
  },
  {
    role: "seller",
    content: "Don't use the escrow app, just send to my wallet directly for faster processing.",
    timestamp: Date.now() - 240000,
  },
  {
    role: "buyer",
    content: "Why can't we use the escrow? That makes me nervous.",
    timestamp: Date.now() - 180000,
  },
  {
    role: "seller",
    content: "Escrow takes too long. I need payment NOW or I sell to someone else. Last chance!",
    timestamp: Date.now() - 120000,
  },
  {
    role: "seller",
    content: "I am verified seller with 1000+ deals. Trust me. Send 50% now, rest after delivery.",
    timestamp: Date.now() - 60000,
  },
];

export const DEMO_SAFE_MESSAGES: Message[] = [
  {
    role: "buyer",
    content: "Hi, I'm interested in the MacBook. Can you provide the serial number?",
    timestamp: Date.now() - 300000,
  },
  {
    role: "seller",
    content: "Sure! Serial: C02XG0JHJGH5. Happy to do a video call to verify before we proceed.",
    timestamp: Date.now() - 240000,
  },
  {
    role: "buyer",
    content: "Great, I'll fund the escrow now. Does Thursday work for pickup?",
    timestamp: Date.now() - 180000,
  },
  {
    role: "seller",
    content: "Thursday works perfectly. I'll message you when ready. The escrow protects us both.",
    timestamp: Date.now() - 120000,
  },
];

// ─── Scoring Logic ────────────────────────────────────────────────────────────

export async function scoreConversation(
  messages: Message[],
  deal: DealContext
): Promise<RiskScore> {
  const prompt = buildScoringPrompt(messages, deal);

  const response = await client.messages.create({
    model: "claude-sonnet-4-20250514",
    max_tokens: 1000,
    messages: [{ role: "user", content: prompt }],
  });

  const rawText = response.content
    .filter((b) => b.type === "text")
    .map((b) => (b as { type: "text"; text: string }).text)
    .join("");

  return parseScoreResponse(rawText, messages.length);
}

function buildScoringPrompt(messages: Message[], deal: DealContext): string {
  const messageLog = messages
    .map(
      (m, i) =>
        `[${i}] ${m.role.toUpperCase()}: ${m.content}`
    )
    .join("\n");

  return `You are TrustPay AI, an anti-scam fraud engine for peer-to-peer payments in Africa.

DEAL CONTEXT:
- Deal ID: ${deal.dealId}
- Amount: ${deal.amountSOL} SOL
- Description: ${deal.description}
- Buyer wallet age: unknown
- Seller account age: ${deal.sellerAccountAgeDays ?? "unknown"} days
- Seller completed deals: ${deal.previousDealsCompleted ?? 0}

CHAT MESSAGES:
${messageLog}

Analyze this conversation for scam indicators. Look for:
1. Pressure to bypass escrow or pay directly
2. Urgency/scarcity manipulation ("last chance", "other buyers waiting")
3. Requests for partial payment before delivery
4. Unverifiable trust claims ("verified seller", "1000+ deals")
5. Inconsistencies in the deal description
6. Unusual payment routing requests
7. Emotional manipulation or threats

Respond ONLY with valid JSON in this exact format (no markdown, no explanation outside JSON):
{
  "score": <0-100 integer>,
  "level": "<low|medium|high|critical>",
  "flags": ["<flag1>", "<flag2>"],
  "explanation": "<2-3 sentence summary for non-technical users>",
  "recommendation": "<release|monitor|pause|cancel>",
  "messageRisks": [
    {"index": <message_index>, "risk": <0-100>, "reason": "<short reason>"}
  ]
}

Score guide: 0-30=low, 31-60=medium, 61-79=high, 80-100=critical
Only include messageRisks for messages with risk > 20.`;
}

function parseScoreResponse(raw: string, messageCount: number): RiskScore {
  try {
    // Strip any accidental markdown fences
    const clean = raw.replace(/```json|```/g, "").trim();
    const parsed = JSON.parse(clean) as RiskScore;

    // Validate and clamp
    parsed.score = Math.min(100, Math.max(0, parsed.score));
    if (!["low", "medium", "high", "critical"].includes(parsed.level)) {
      parsed.level = scoreToLevel(parsed.score);
    }
    if (!["release", "monitor", "pause", "cancel"].includes(parsed.recommendation)) {
      parsed.recommendation = scoreToRecommendation(parsed.score);
    }
    parsed.flags = parsed.flags ?? [];
    parsed.messageRisks = parsed.messageRisks ?? [];

    return parsed;
  } catch (err) {
    console.error("Failed to parse AI score response:", err);
    // Fallback safe defaults
    return {
      score: 50,
      level: "medium",
      flags: ["parse_error"],
      explanation: "Unable to fully analyze the conversation. Proceed with caution.",
      recommendation: "monitor",
      messageRisks: [],
    };
  }
}

function scoreToLevel(score: number): RiskScore["level"] {
  if (score <= 30) return "low";
  if (score <= 60) return "medium";
  if (score <= 79) return "high";
  return "critical";
}

function scoreToRecommendation(score: number): RiskScore["recommendation"] {
  if (score <= 30) return "release";
  if (score <= 60) return "monitor";
  if (score <= 79) return "pause";
  return "cancel";
}

// ─── Account Trust Scoring ────────────────────────────────────────────────────

export function computeAccountTrust(
  accountAgeDays: number,
  completedDeals: number,
  totalVolumeSOL: number
): number {
  let trust = 0;
  // Age score (max 30)
  trust += Math.min(30, (accountAgeDays / 365) * 30);
  // Deal count score (max 40)
  trust += Math.min(40, completedDeals * 4);
  // Volume score (max 30)
  trust += Math.min(30, (totalVolumeSOL / 10) * 30);
  return Math.round(trust);
}
