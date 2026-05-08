/**
 * TrustPay AI — x402 Micropayment Client
 *
 * x402 protocol flow:
 *   1. App makes a normal HTTP request to a protected API endpoint.
 *   2. Server responds 402 Payment Required with a payment header
 *      describing the price, asset, network, and facilitator.
 *   3. App builds and signs a Solana USDC transfer to the facilitator.
 *   4. App retries the original request with an X-Payment header
 *      containing the signed payment proof.
 *   5. Server verifies via facilitator, then executes the request.
 *
 * For the hackathon demo, step 3 uses a mock payment when no real
 * wallet is connected (DEMO_MODE = true).
 */

import {
  Connection,
  PublicKey,
  Transaction,
  SystemProgram,
  LAMPORTS_PER_SOL,
} from "@solana/web3.js";
import { CONFIG } from "../utils/config";

// ─── Types ────────────────────────────────────────────────────────────────────

export interface PaymentRequiredDetails {
  /** Price in USDC (human-readable, e.g. 0.001) */
  price: number;
  /** The asset to pay in (e.g. "USDC") */
  asset: string;
  /** Solana network */
  network: string;
  /** Recipient address (API wallet) */
  payTo: string;
  /** Facilitator URL for verification */
  facilitator: string;
  /** Endpoint being protected */
  resource: string;
}

export interface PaymentProof {
  /** Base64-encoded signed Solana transaction */
  signedTx: string;
  /** The x402 scheme version */
  scheme: "exact";
  network: string;
  resource: string;
}

export interface X402RequestOptions {
  method?: string;
  body?: object;
  /** Called when a payment is about to be made — lets UI show cost */
  onPayment?: (details: PaymentRequiredDetails) => Promise<boolean>;
  /** Signs a transaction — provided by wallet hook */
  signTransaction?: (tx: Transaction) => Promise<Transaction>;
  /** Enable mock mode for demos (skips real signing) */
  demoMode?: boolean;
}

// ─── Parse 402 response ───────────────────────────────────────────────────────

function parsePaymentRequired(headers: Headers): PaymentRequiredDetails | null {
  // Server sends: X-Payment-Required: price=0.001;asset=USDC;network=devnet;payTo=...;facilitator=...;resource=...
  const raw = headers.get("X-Payment-Required");
  if (!raw) return null;

  const parts = Object.fromEntries(
    raw.split(";").map((p) => p.trim().split("=") as [string, string])
  );

  return {
    price: parseFloat(parts.price ?? "0"),
    asset: parts.asset ?? "USDC",
    network: parts.network ?? "devnet",
    payTo: parts.payTo ?? "",
    facilitator: parts.facilitator ?? "",
    resource: parts.resource ?? "",
  };
}

// ─── Build mock payment proof (demo / no-wallet mode) ─────────────────────────

function buildMockPaymentProof(details: PaymentRequiredDetails): string {
  const proof: PaymentProof = {
    signedTx: `DEMO_PAYMENT_${Date.now()}_${details.price}_${details.asset}`,
    scheme: "exact",
    network: details.network,
    resource: details.resource,
  };
  return Buffer.from(JSON.stringify(proof)).toString("base64");
}

// ─── Build real payment proof (wallet connected) ───────────────────────────────

async function buildRealPaymentProof(
  details: PaymentRequiredDetails,
  senderPubkey: PublicKey,
  signTransaction: (tx: Transaction) => Promise<Transaction>
): Promise<string> {
  const connection = new Connection(CONFIG.SOLANA_RPC_URL, "confirmed");
  const { blockhash } = await connection.getLatestBlockhash();

  // For the hackathon: we use SOL lamports to approximate USDC price.
  // Production: use SPL Token transfer to USDC mint.
  const lamports = Math.round(details.price * 0.01 * LAMPORTS_PER_SOL); // tiny SOL amount

  const tx = new Transaction({
    recentBlockhash: blockhash,
    feePayer: senderPubkey,
  }).add(
    SystemProgram.transfer({
      fromPubkey: senderPubkey,
      toPubkey: new PublicKey(details.payTo),
      lamports,
    })
  );

  const signed = await signTransaction(tx);
  const serialized = signed.serialize().toString("base64");

  const proof: PaymentProof = {
    signedTx: serialized,
    scheme: "exact",
    network: details.network,
    resource: details.resource,
  };
  return Buffer.from(JSON.stringify(proof)).toString("base64");
}

// ─── Main x402 fetch ──────────────────────────────────────────────────────────

/**
 * fetch() wrapper that handles the x402 payment handshake automatically.
 * Falls back gracefully to demo mode when no wallet is connected.
 */
export async function x402fetch(
  url: string,
  opts: X402RequestOptions = {}
): Promise<Response> {
  const { method = "GET", body, onPayment, signTransaction, demoMode = false } = opts;

  const fetchOpts: RequestInit = {
    method,
    headers: { "Content-Type": "application/json" },
    ...(body ? { body: JSON.stringify(body) } : {}),
  };

  // ── First attempt ──────────────────────────────────────────────────────────
  const firstResponse = await fetch(url, fetchOpts);

  if (firstResponse.status !== 402) {
    return firstResponse; // No payment needed
  }

  // ── Parse payment requirements ─────────────────────────────────────────────
  const paymentDetails = parsePaymentRequired(firstResponse.headers);
  if (!paymentDetails) {
    throw new Error("Server returned 402 but no X-Payment-Required header");
  }

  // ── Ask user to confirm payment (optional UI hook) ─────────────────────────
  if (onPayment) {
    const confirmed = await onPayment(paymentDetails);
    if (!confirmed) {
      throw new Error("Payment declined by user");
    }
  }

  // ── Build payment proof ────────────────────────────────────────────────────
  let paymentHeader: string;

  if (demoMode || !signTransaction) {
    paymentHeader = buildMockPaymentProof(paymentDetails);
    console.log(`[x402] Demo payment: ${paymentDetails.price} ${paymentDetails.asset}`);
  } else {
    // In production: get pubkey from wallet state
    const senderPubkey = new PublicKey(
      "DemoWa11et111111111111111111111111111111111" // replaced by real pubkey from wallet
    );
    paymentHeader = await buildRealPaymentProof(
      paymentDetails,
      senderPubkey,
      signTransaction
    );
  }

  // ── Retry with payment proof ───────────────────────────────────────────────
  const paidResponse = await fetch(url, {
    ...fetchOpts,
    headers: {
      ...fetchOpts.headers as Record<string, string>,
      "X-Payment": paymentHeader,
    },
  });

  return paidResponse;
}

// ─── Convenience hook ─────────────────────────────────────────────────────────

export interface X402Stats {
  totalSpentUSDC: number;
  scoreCallCount: number;
  voiceCallCount: number;
  lastPaymentAt: number | null;
}

/** In-memory x402 spend tracker (persisted across the session) */
class X402Tracker {
  private stats: X402Stats = {
    totalSpentUSDC: 0,
    scoreCallCount: 0,
    voiceCallCount: 0,
    lastPaymentAt: null,
  };

  record(type: "score" | "voice", priceUSDC: number) {
    this.stats.totalSpentUSDC += priceUSDC;
    this.stats.lastPaymentAt = Date.now();
    if (type === "score") this.stats.scoreCallCount++;
    else this.stats.voiceCallCount++;
  }

  get(): X402Stats {
    return { ...this.stats };
  }
}

export const x402Tracker = new X402Tracker();
