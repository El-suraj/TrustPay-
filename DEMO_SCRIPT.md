# 🎬 TrustPay AI — Judge Demo Script
**Track: Solana + ElevenLabs + Solana Mobile**
**Time: ~4 minutes**

---

## Setup (Before Demo — 2 min prep)

```bash
# Terminal 1: API server
cd api && npm run dev

# Terminal 2: React Native Metro
cd app && npx react-native start
```

---

## Demo Flow

### 1. Open the App (30 sec)
> *"This is TrustPay AI — a smart escrow and scam defense app built for peer-to-peer payments across Africa, where P2P fraud is a massive problem."*

- Show the home screen with the 3 mock deals
- Point out the risk score bars — red deal is already disputed
- Show the wallet balance (5.0 SOL)

---

### 2. Scam Demo — The Core Feature (90 sec)

Tap **🎯 Demo Mode → Scam Scenario**

> *"Watch what happens when a seller tries to bypass our escrow. The AI reads every message in real time."*

Watch messages stream in one by one. After each message, the risk score climbs:
- Message 1: "Send money first before I ship" → score jumps to ~40
- Message 2: "Don't use the escrow app" → score hits 70+ ⚠️
- Message 4: "Last chance! Other buyers waiting!" → critical 85+

> *"Risk score: 85 out of 100 — Critical. The deal is automatically paused and funds are locked safely in the Solana escrow. The buyer cannot lose their money."*

Tap 🔊 to trigger ElevenLabs voice:
> *"TrustPay AI plays this aloud so even low-literacy users get a clear warning."*

---

### 3. Safe Demo (45 sec)

Tap **✅ Safe Scenario**

> *"And here's what a legitimate deal looks like. Same AI — very different result."*

Score stays low (< 30). Recommendation: **Release funds**.

> *"Green light. The buyer can confidently release payment with one tap."*

---

### 4. Create a Deal (45 sec)

Go back → **+ Create New Deal**

Fill in:
- Description: iPhone 15 Pro
- Amount: 0.5 SOL
- Seller address: any placeholder

Tap **Lock Funds & Create Deal**

> *"This submits an Anchor instruction to our Solana devnet escrow program. Funds are locked in a PDA vault — the seller cannot touch them until the buyer releases, or the dispute is resolved."*

---

### 5. Architecture Callout (30 sec)

> *"Three tracks, one product:*
> *- **Solana**: Anchor escrow with initialize, deposit, release, dispute, cancel states*
> *- **ElevenLabs**: Voice reads deal status and fraud decisions in English, and is ready for Swahili/Yoruba/Hausa*
> *- **Solana Mobile**: Mobile Wallet Adapter for Android — sign transactions directly from Solflare or Ultimate Wallet"*

---

## Key Judge Questions

**Q: Why Africa?**
> P2P fraud costs African buyers billions annually. Escrow exists but trust is the bottleneck — our AI makes trust measurable.

**Q: How does the AI work?**
> Claude Sonnet analyzes message patterns for 7 known scam vectors: escrow bypass, urgency, advance payment demands, unverifiable claims, and more. It returns a 0-100 score with per-message flags.

**Q: What's on-chain vs off-chain?**
> Escrow state and vault PDA are on-chain (Solana Anchor). AI scoring and voice are off-chain services that post risk scores back on-chain via `update_risk`. Final release/cancel is on-chain.

**Q: Production path?**
> USDC escrow (SPL Token), multi-language voice, dispute arbitration DAO, seller reputation NFTs.

---

*Built in 48 hours. TrustPay AI — escrow you can trust, scams you can't miss.*
