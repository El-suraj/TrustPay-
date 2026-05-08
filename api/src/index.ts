/**
 * TrustPay AI — API Server
 */

import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { router } from "./routes";

dotenv.config();

const app = express();
const PORT = process.env.PORT ?? 3001;

app.use(cors());
app.use(express.json({ limit: "1mb" }));

app.use("/api", router);

app.listen(PORT, () => {
  console.log(`\n🛡️  TrustPay AI API running on http://localhost:${PORT}`);
  console.log(`   POST /api/score         — AI risk scoring`);
  console.log(`   GET  /api/demo/scam     — Demo: suspicious conversation`);
  console.log(`   GET  /api/demo/safe     — Demo: safe conversation`);
  console.log(`   POST /api/voice/status  — Voice: deal status`);
  console.log(`   POST /api/voice/risk    — Voice: risk announcement`);
  console.log(`   POST /api/voice/decision — Voice: release/cancel decision\n`);
});

export default app;
