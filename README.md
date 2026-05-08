# 🛡️ TrustPay AI

**Smart Escrow + Scam Defense for Peer-to-Peer Payments in Africa**

> Funds locked on Solana. Every message scored for fraud by AI. Voice confirmation before any payment. Built for the people who need it most.

---

## Hackathon Tracks

| Track | Implementation |
|---|---|
| 🔵 **Solana** | Anchor escrow program with 5 states, PDA vault, devnet deployment |
| 🟣 **ElevenLabs** | Voice reads deal status, risk scores, and release/dispute decisions |
| 📱 **Solana Mobile** | React Native app with Mobile Wallet Adapter (Android) |

---

## Architecture

```
┌─────────────────────────────────────────────────────────┐
│                    React Native App                      │
│  HomeScreen  DealScreen  DemoScreen  NewDealScreen      │
│  useMockWallet (MWA)  RiskDashboard  VoiceButton        │
└────────────┬──────────────────────┬──────────────────────┘
             │                      │
             ▼                      ▼
┌────────────────────┐   ┌──────────────────────────────┐
│   Solana Devnet    │   │    TrustPay AI API (Node)    │
│                    │   │                              │
│  Anchor Escrow     │   │  POST /api/score             │
│  Program           │   │    → Claude claude-sonnet-4-20250514  │
│                    │   │    → RiskScore (0-100)       │
│  PDA: "escrow"     │   │                              │
│  PDA: "vault"      │   │  POST /api/voice/*           │
│                    │   │    → ElevenLabs TTS          │
│  States:           │   │    → base64 MP3              │
│  Initialized       │   │                              │
│  Locked            │   │  GET /api/demo/scam          │
│  Released          │   │  GET /api/demo/safe          │
│  Disputed          │   └──────────────────────────────┘
│  Cancelled         │
└────────────────────┘
```

---

## Folder Structure

```
trustpay-ai/
├── anchor/                    # Solana Anchor program
│   ├── programs/
│   │   └── escrow/
│   │       └── src/lib.rs     # Main escrow program
│   ├── tests/escrow.ts        # TypeScript tests
│   ├── Anchor.toml
│   └── Cargo.toml
│
├── api/                       # Node.js backend
│   └── src/
│       ├── index.ts           # Express server
│       ├── routes/index.ts    # API routes
│       ├── scoring/
│       │   └── fraudEngine.ts # AI fraud scoring (Claude)
│       └── voice/
│           └── elevenLabsService.ts  # ElevenLabs TTS
│
├── app/                       # React Native app
│   └── src/
│       ├── screens/
│       │   ├── HomeScreen.tsx
│       │   ├── DealScreen.tsx     # Chat + risk dashboard
│       │   ├── DemoScreen.tsx     # Judge demo mode
│       │   └── NewDealScreen.tsx
│       ├── components/
│       │   └── RiskDashboard.tsx
│       ├── hooks/
│       │   └── useWallet.ts       # MWA + mock wallet
│       ├── services/
│       │   ├── api.ts             # API client
│       │   └── escrowClient.ts    # Solana tx builders
│       └── utils/config.ts
│
├── .env.example               # Env vars template
├── DEMO_SCRIPT.md             # Judge demo guide
└── README.md
```

---

## Prerequisites

- **Rust + Solana CLI (Agave)** — [Install](https://solana.com/docs/intro/installation)
- **Anchor CLI** — `cargo install --git https://github.com/coral-xyz/anchor avm --force && avm install latest`
- **Node.js 18+** + **Yarn/npm**
- **Android Studio** (for React Native Android)
- **Android device or emulator** (for Solana Mobile / MWA)

Or use the one-command installer:
```bash
curl --proto '=https' --tlsv1.2 -sSfL https://solana-install.solana.workers.dev | bash
```

---

## Setup

### 1. Clone & env vars

```bash
git clone https://github.com/yourteam/trustpay-ai
cd trustpay-ai
cp .env.example .env
# Edit .env and fill in ANTHROPIC_API_KEY and ELEVENLABS_API_KEY
```

### 2. Build & Deploy Anchor Program

```bash
cd anchor

# Configure for devnet
solana config set --url devnet
solana-keygen new --outfile ~/.config/solana/id.json  # if needed
solana airdrop 2

# Build
anchor build

# Get the program ID from target/deploy/escrow-keypair.json
solana address -k target/deploy/escrow-keypair.json

# Update the declare_id! in programs/escrow/src/lib.rs with this address
# Also update Anchor.toml [programs.devnet] escrow = "YOUR_PROGRAM_ID"
# Also update .env PROGRAM_ID=YOUR_PROGRAM_ID

# Rebuild with correct ID
anchor build

# Deploy to devnet
anchor deploy

# Run tests
anchor test
```

### 3. Start the API Server

```bash
cd api
npm install
npm run dev
# Runs on http://localhost:3001
```

### 4. Run the React Native App

```bash
cd app
npm install

# Start Metro bundler
npx react-native start

# In a new terminal:
npx react-native run-android
```

> **Android emulator note**: The API URL is set to `http://10.0.2.2:3001/api` which routes to your host machine's localhost from inside the Android emulator.

---

## API Reference

| Endpoint | Method | Description |
|---|---|---|
| `/api/health` | GET | Health check |
| `/api/score` | POST | AI fraud scoring |
| `/api/demo/scam` | GET | Simulated scam conversation + score |
| `/api/demo/safe` | GET | Simulated safe conversation + score |
| `/api/voice/status` | POST | Voice: deal status announcement |
| `/api/voice/risk` | POST | Voice: risk score announcement |
| `/api/voice/decision` | POST | Voice: release/dispute decision |
| `/api/trust` | GET | Account trust score |

### Score a conversation

```bash
curl -X POST http://localhost:3001/api/score \
  -H "Content-Type: application/json" \
  -d '{
    "messages": [
      {"role": "seller", "content": "Send payment directly to avoid escrow fees", "timestamp": 1000}
    ],
    "deal": {
      "dealId": "test001",
      "amountSOL": 2.0,
      "description": "iPhone 14",
      "buyerAddress": "BuyerAddr",
      "sellerAddress": "SellerAddr"
    }
  }'
```

### Quick demo test

```bash
curl http://localhost:3001/api/demo/scam | jq '.risk'
curl http://localhost:3001/api/demo/safe | jq '.risk'
```

---

## Escrow Program States

```
Initialized → (buyer deposits) → Locked → (buyer releases) → Released
                                    ↓
                           (high risk / dispute) → Disputed
                                    ↓
                           (cancel) → Cancelled (refund buyer)
```

### Risk Score Thresholds

| Score | Level | Action |
|---|---|---|
| 0–30 | Low | ✅ Release allowed |
| 31–60 | Medium | 👁 Monitor, release allowed |
| 61–79 | High | ⏸ Pause recommended |
| 80–100 | Critical | 🚨 Auto-dispute, cancel recommended |

---

## Demo Mode

Open the app → tap **🎯 Demo Mode**

- **Scam Scenario**: Seller tries to bypass escrow, demands upfront payment, creates false urgency. AI scores it 80+, deal auto-pauses.
- **Safe Scenario**: Legitimate seller provides verification, supports escrow process. AI scores it <30, funds cleared for release.

After scoring, tap 🔊 to hear the ElevenLabs voice announcement.

---

## Environment Variables

| Variable | Required | Description |
|---|---|---|
| `ANTHROPIC_API_KEY` | ✅ | Claude AI API key |
| `ELEVENLABS_API_KEY` | ✅ | ElevenLabs TTS key |
| `ELEVENLABS_VOICE_ID` | Optional | Default: Rachel |
| `SOLANA_RPC_URL` | Optional | Default: devnet |
| `PROGRAM_ID` | After deploy | Your deployed program ID |
| `PORT` | Optional | API port (default 3001) |

---

## Production Roadmap

- **USDC escrow** — SPL Token extension with Token-2022
- **Multi-language voice** — Swahili, Yoruba, Hausa, Amharic via ElevenLabs
- **Mobile-first Africa UX** — SMS fallback for low-connectivity
- **Dispute DAO** — Community arbitration with staking
- **Seller reputation NFTs** — On-chain trust score as Soul-bound token
- **WhatsApp Bot** — Trigger escrow deals from within chat

---

## Security Notes

- All funds are held in a PDA vault — program controls, not any individual
- Risk score >= 80 automatically triggers Disputed state (on-chain)
- Release requires buyer signature + risk score < 70
- Cancellation refunds buyer in full from vault PDA
- Never store private keys in the app — MWA handles all signing

---

*TrustPay AI — Built for the builders of Africa's digital economy.*
#   T r u s t P a y -  
 