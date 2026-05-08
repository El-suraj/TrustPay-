/**
 * TrustPay AI — API Routes (x402-gated)
 */
import express, { Request, Response } from "express";
import { x402Required, getX402Revenue } from "../x402/middleware";
import { scoreConversation, DEMO_SCAM_MESSAGES, DEMO_SAFE_MESSAGES, computeAccountTrust, type DealContext, type Message } from "../scoring/fraudEngine";
import { announceDealStatus, announceRiskScore, announceDecision } from "../voice/elevenLabsService";

export const router = express.Router();

router.get("/health", (_req, res) => res.json({ status: "ok", service: "TrustPay AI API" }));
router.get("/x402/stats", (_req, res) => res.json({ ...getX402Revenue() }));

// x402-gated: $0.001 USDC per AI score
router.post("/score", x402Required(0.001), async (req: Request, res: Response) => {
  try {
    const { messages, deal } = req.body as { messages: Message[]; deal: DealContext };
    if (!messages || !deal) return res.status(400).json({ error: "messages and deal required" });
    const risk = await scoreConversation(messages, deal);
    return res.json({ success: true, risk });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : "Error" });
  }
});

// Free demo endpoints
router.get("/demo/scam", async (_req, res) => {
  try {
    const deal: DealContext = { dealId: "demo_scam_001", amountSOL: 2.5, description: "iPhone 14 Pro - urgent sale", buyerAddress: "Buyer111", sellerAddress: "Seller111", sellerAccountAgeDays: 3, previousDealsCompleted: 0 };
    const risk = await scoreConversation(DEMO_SCAM_MESSAGES, deal);
    return res.json({ messages: DEMO_SCAM_MESSAGES, deal, risk, mode: "demo_scam" });
  } catch (err: unknown) { return res.status(500).json({ error: err instanceof Error ? err.message : "Error" }); }
});

router.get("/demo/safe", async (_req, res) => {
  try {
    const deal: DealContext = { dealId: "demo_safe_001", amountSOL: 1.2, description: "MacBook Pro 2023", buyerAddress: "Buyer111", sellerAddress: "Seller111", sellerAccountAgeDays: 365, previousDealsCompleted: 47 };
    const risk = await scoreConversation(DEMO_SAFE_MESSAGES, deal);
    return res.json({ messages: DEMO_SAFE_MESSAGES, deal, risk, mode: "demo_safe" });
  } catch (err: unknown) { return res.status(500).json({ error: err instanceof Error ? err.message : "Error" }); }
});

// x402-gated: $0.0005 USDC per voice call
router.post("/voice/status", x402Required(0.0005), async (req: Request, res: Response) => {
  try { const r = await announceDealStatus(req.body.dealId, req.body.amountSOL, req.body.state); return res.json({ success: true, ...r }); }
  catch (err: unknown) { return res.status(500).json({ error: err instanceof Error ? err.message : "Error" }); }
});

router.post("/voice/risk", x402Required(0.0005), async (req: Request, res: Response) => {
  try { const r = await announceRiskScore(req.body); return res.json({ success: true, ...r }); }
  catch (err: unknown) { return res.status(500).json({ error: err instanceof Error ? err.message : "Error" }); }
});

router.post("/voice/decision", x402Required(0.0005), async (req: Request, res: Response) => {
  try { const r = await announceDecision(req.body.recommendation, req.body.amountSOL); return res.json({ success: true, ...r }); }
  catch (err: unknown) { return res.status(500).json({ error: err instanceof Error ? err.message : "Error" }); }
});

router.get("/trust", (req: Request, res: Response) => {
  const ageDays = parseInt(req.query.ageDays as string) || 0;
  const deals = parseInt(req.query.deals as string) || 0;
  const volume = parseFloat(req.query.volumeSOL as string) || 0;
  return res.json({ trustScore: computeAccountTrust(ageDays, deals, volume) });
});
