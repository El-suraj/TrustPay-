/**
 * TrustPay AI — ElevenLabs Voice Confirmation Service
 * Reads deal status, risk scores, and decisions aloud for voice UX.
 */

import axios from "axios";
import type { RiskScore } from "../scoring/fraudEngine";

const ELEVENLABS_API_KEY = process.env.ELEVENLABS_API_KEY ?? "";
const ELEVENLABS_VOICE_ID = process.env.ELEVENLABS_VOICE_ID ?? "21m00Tcm4TlvDq8ikWAM"; // Rachel
const ELEVENLABS_BASE_URL = "https://api.elevenlabs.io/v1";

// ─── Types ────────────────────────────────────────────────────────────────────

export interface VoiceConfirmation {
  audioBase64: string; // base64-encoded MP3
  text: string;        // the script that was read
  durationMs?: number;
}

// ─── Script Builders ──────────────────────────────────────────────────────────

export function buildDealStatusScript(
  dealId: string,
  amountSOL: number,
  state: string
): string {
  const stateText: Record<string, string> = {
    Initialized: "created and awaiting deposit",
    Locked: "active with funds secured in escrow",
    Released: "completed — payment has been sent to the seller",
    Cancelled: "cancelled — funds have been returned to the buyer",
    Disputed: "paused due to a fraud alert",
  };

  return (
    `TrustPay confirmation for deal ${dealId.replace(/_/g, " ")}. ` +
    `Amount: ${amountSOL.toFixed(3)} SOL. ` +
    `Status: this deal is ${stateText[state] ?? state}.`
  );
}

export function buildRiskScript(risk: RiskScore): string {
  const levelText: Record<RiskScore["level"], string> = {
    low: "low. This deal appears safe to proceed.",
    medium: "medium. Please review the conversation carefully before releasing funds.",
    high: "high. We recommend pausing this deal until both parties clarify the situation.",
    critical: "critical. This deal shows strong signs of fraud. Do not release funds.",
  };

  const flagSummary =
    risk.flags.length > 0
      ? ` Detected issues: ${risk.flags.slice(0, 3).join(", ")}.`
      : "";

  return (
    `TrustPay AI risk assessment complete. ` +
    `Risk score: ${risk.score} out of 100. ` +
    `Risk level: ${levelText[risk.level]}` +
    flagSummary +
    ` ${risk.explanation}`
  );
}

export function buildDecisionScript(
  recommendation: RiskScore["recommendation"],
  amountSOL: number
): string {
  const scripts: Record<RiskScore["recommendation"], string> = {
    release:
      `All checks passed. TrustPay AI recommends releasing ${amountSOL.toFixed(3)} SOL to the seller. ` +
      `Tap the Release button to confirm.`,
    monitor:
      `Caution advised. TrustPay AI is monitoring this deal. ` +
      `Continue chatting but do not release funds until the risk score drops below 30.`,
    pause:
      `This deal has been paused by TrustPay AI. ` +
      `A risk score above 60 was detected. Please contact support or open a dispute.`,
    cancel:
      `Warning! Critical fraud risk detected. ` +
      `TrustPay AI strongly recommends cancelling this deal. ` +
      `Your funds are safe in escrow. Tap Cancel to get a full refund.`,
  };

  return scripts[recommendation];
}

// ─── ElevenLabs API ───────────────────────────────────────────────────────────

export async function synthesizeSpeech(text: string): Promise<VoiceConfirmation> {
  if (!ELEVENLABS_API_KEY) {
    console.warn("[voice] ELEVENLABS_API_KEY not set — returning mock audio");
    return {
      audioBase64: "",
      text,
      durationMs: 0,
    };
  }

  try {
    const response = await axios.post(
      `${ELEVENLABS_BASE_URL}/text-to-speech/${ELEVENLABS_VOICE_ID}`,
      {
        text,
        model_id: "eleven_multilingual_v2",
        voice_settings: {
          stability: 0.5,
          similarity_boost: 0.75,
          style: 0.3,
          use_speaker_boost: true,
        },
      },
      {
        headers: {
          "xi-api-key": ELEVENLABS_API_KEY,
          "Content-Type": "application/json",
          Accept: "audio/mpeg",
        },
        responseType: "arraybuffer",
      }
    );

    const audioBase64 = Buffer.from(response.data).toString("base64");
    return { audioBase64, text };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    console.error("[voice] ElevenLabs API error:", message);
    throw new Error(`Voice synthesis failed: ${message}`);
  }
}

// ─── Convenience: full deal voice confirmation ────────────────────────────────

export async function announceDealStatus(
  dealId: string,
  amountSOL: number,
  state: string
): Promise<VoiceConfirmation> {
  const text = buildDealStatusScript(dealId, amountSOL, state);
  return synthesizeSpeech(text);
}

export async function announceRiskScore(risk: RiskScore): Promise<VoiceConfirmation> {
  const text = buildRiskScript(risk);
  return synthesizeSpeech(text);
}

export async function announceDecision(
  recommendation: RiskScore["recommendation"],
  amountSOL: number
): Promise<VoiceConfirmation> {
  const text = buildDecisionScript(recommendation, amountSOL);
  return synthesizeSpeech(text);
}
