/**
 * TrustPay AI — x402 Micropayment Middleware
 *
 * Implements the x402 "Payment Required" protocol for Express routes.
 *
 * Flow:
 *   Request (no X-Payment header)
 *     → 402 with X-Payment-Required header describing the price
 *   Request (with valid X-Payment header)
 *     → verify payment proof → execute route handler
 *
 * In production:
 *   - Use a real x402 facilitator (e.g. Coinbase x402 facilitator) to
 *     verify the signed transaction on-chain before accepting.
 *   - Use SPL USDC Token transfers, not SOL.
 *
 * For the hackathon:
 *   - We accept DEMO_* prefixed proofs (mock mode from the app).
 *   - Real signed proofs are decoded and logged but not submitted on-chain.
 */

import { Request, Response, NextFunction } from "express";
import { PublicKey } from "@solana/web3.js";

// ─── Config ───────────────────────────────────────────────────────────────────

const API_WALLET = process.env.API_WALLET_ADDRESS ?? "TrustPayWa11et1111111111111111111111111111";
const FACILITATOR_URL = process.env.X402_FACILITATOR_URL ?? "https://x402.org/facilitator";

// Prices in USDC
const PRICES: Record<string, number> = {
  "/api/score":          0.001,
  "/api/voice/status":   0.0005,
  "/api/voice/risk":     0.0005,
  "/api/voice/decision": 0.0005,
};

// ─── Types ────────────────────────────────────────────────────────────────────

interface PaymentProof {
  signedTx: string;
  scheme: "exact";
  network: string;
  resource: string;
}

// ─── Verification ─────────────────────────────────────────────────────────────

function verifyPaymentProof(
  proof: PaymentProof,
  expectedResource: string,
  expectedPrice: number
): { valid: boolean; reason?: string } {
  // Demo mode: accept DEMO_PAYMENT_ prefixed proofs
  if (proof.signedTx.startsWith("DEMO_PAYMENT_")) {
    console.log(`[x402] ✅ Demo payment accepted: ${expectedPrice} USDC for ${expectedResource}`);
    return { valid: true };
  }

  // Production: verify resource matches
  if (proof.resource !== expectedResource) {
    return { valid: false, reason: `Resource mismatch: expected ${expectedResource}` };
  }

  // Production: here you would:
  // 1. Deserialize the base64 signed transaction
  // 2. Submit to a facilitator (e.g. POST https://x402.org/facilitator/verify)
  // 3. Facilitator checks the transaction is signed, correct amount, correct recipient
  // 4. Return valid/invalid based on facilitator response
  //
  // For the hackathon we trust any non-demo proof that passes the resource check.
  console.log(`[x402] ✅ Real payment proof for ${expectedResource} (not submitted to chain in hackathon mode)`);
  return { valid: true };
}

// ─── Middleware factory ────────────────────────────────────────────────────────

/**
 * x402Required(price) — middleware that enforces micropayment for a route.
 *
 * Usage:
 *   router.post("/score", x402Required(0.001), async (req, res) => { ... });
 */
export function x402Required(priceUSDC: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const resource = req.path; // e.g. "/score"
    const fullResource = `/api${resource}`;

    const paymentHeader = req.headers["x-payment"] as string | undefined;

    // ── No payment header → send 402 ────────────────────────────────────────
    if (!paymentHeader) {
      res.setHeader(
        "X-Payment-Required",
        [
          `price=${priceUSDC}`,
          `asset=USDC`,
          `network=devnet`,
          `payTo=${API_WALLET}`,
          `facilitator=${FACILITATOR_URL}`,
          `resource=${fullResource}`,
        ].join(";")
      );
      res.setHeader("Content-Type", "application/json");
      return res.status(402).json({
        error: "Payment Required",
        message: `This endpoint costs ${priceUSDC} USDC per call via the x402 protocol.`,
        price: priceUSDC,
        asset: "USDC",
        network: "devnet",
        payTo: API_WALLET,
        facilitator: FACILITATOR_URL,
        resource: fullResource,
        docs: "https://x402.org",
      });
    }

    // ── Payment header present → decode and verify ───────────────────────────
    try {
      const decoded = Buffer.from(paymentHeader, "base64").toString("utf8");
      const proof = JSON.parse(decoded) as PaymentProof;
      const { valid, reason } = verifyPaymentProof(proof, fullResource, priceUSDC);

      if (!valid) {
        return res.status(402).json({ error: "Invalid payment proof", reason });
      }

      // Attach payment info to request for logging
      (req as any).x402 = { priceUSDC, resource: fullResource, proof };
      console.log(`[x402] 💰 ${priceUSDC} USDC → ${fullResource}`);

      return next();
    } catch (err) {
      return res.status(400).json({ error: "Malformed X-Payment header" });
    }
  };
}

// ─── Stats middleware (optional — attach to any route to log spend) ───────────

let totalRevenue = 0;
let callCount = 0;

export function x402Stats(_req: Request, res: Response, next: NextFunction) {
  const x402 = (_req as any).x402;
  if (x402) {
    totalRevenue += x402.priceUSDC;
    callCount++;
  }
  next();
}

export function getX402Revenue() {
  return { totalRevenueUSDC: totalRevenue, callCount };
}
