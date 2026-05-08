/**
 * TrustPay AI — Demo Screen (Expo Router: app/demo.tsx)
 */

import React, { useState } from "react";
import {
  View, Text, StyleSheet, TouchableOpacity,
  ScrollView, ActivityIndicator, Alert,
} from "react-native";
import { api, Message, RiskScore } from "../src/services/api";
import { x402Tracker } from "../src/services/x402Client";
import { RiskDashboard } from "../src/components/RiskDashboard";
import { X402PaymentMeter } from "../src/components/X402PaymentMeter";
import { RISK_COLORS } from "../src/utils/config";

type DemoMode = "scam" | "safe" | null;

export default function DemoScreen() {
  const [mode, setMode] = useState<DemoMode>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [risk, setRisk] = useState<RiskScore | null>(null);
  const [loading, setLoading] = useState(false);
  const [voiceLoading, setVoiceLoading] = useState(false);
  const [x402Refresh, setX402Refresh] = useState(0);

  const runDemo = async (m: DemoMode) => {
    setMode(m); setMessages([]); setRisk(null); setLoading(true);
    try {
      const result = m === "scam" ? await api.getDemoScam() : await api.getDemoSafe();
      for (let i = 0; i < result.messages.length; i++) {
        await new Promise((r) => setTimeout(r, 850));
        setMessages((prev) => [...prev, result.messages[i]]);
      }
      setRisk(result.risk);
      setX402Refresh((n) => n + 1);
    } catch {
      Alert.alert("Error", "Is the API server running? (npm run dev in /api)");
    } finally {
      setLoading(false);
    }
  };

  const announceRisk = async () => {
    if (!risk) return;
    setVoiceLoading(true);
    try {
      const r = await api.voiceRisk(risk);
      setX402Refresh((n) => n + 1);
      Alert.alert("🔊 ElevenLabs Voice", r.text || "Not configured.", [{ text: "OK" }]);
    } finally {
      setVoiceLoading(false);
    }
  };

  return (
    <ScrollView style={s.container} contentContainerStyle={s.content}>
      <Text style={s.title}>🎯 Demo Mode</Text>
      <Text style={s.sub}>Simulate real conversations. Watch the AI score them live via x402 micropayments.</Text>

      {/* x402 meter */}
      <X402PaymentMeter usdcBalance={10.0} refreshTrigger={x402Refresh} />

      {/* x402 explainer */}
      <View style={s.x402Note}>
        <Text style={s.x402NoteText}>
          ⚡ The /demo/scam and /demo/safe endpoints are <Text style={{ color: "#22c55e", fontWeight: "bold" }}>free</Text> (no x402).{"\n"}
          The 🔊 voice button costs <Text style={{ color: "#22d3ee" }}>$0.0005 USDC</Text> per call via x402.
        </Text>
      </View>

      {/* Mode buttons */}
      <View style={s.modeRow}>
        {(["scam", "safe"] as DemoMode[]).map((m) => (
          <TouchableOpacity
            key={m} style={[s.modeBtn, mode === m && s.modeBtnActive, { borderColor: m === "scam" ? RISK_COLORS.critical : RISK_COLORS.low }]}
            onPress={() => runDemo(m)} disabled={loading}
          >
            <Text style={s.modeBtnIcon}>{m === "scam" ? "🚨" : "✅"}</Text>
            <Text style={s.modeBtnLabel}>{m === "scam" ? "Scam Scenario" : "Safe Scenario"}</Text>
            <Text style={s.modeBtnDesc}>{m === "scam" ? "Seller bypasses escrow" : "Legitimate seller"}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {loading && (
        <View style={s.loadingRow}>
          <ActivityIndicator color="#6366f1" />
          <Text style={s.loadingText}>Streaming messages...</Text>
        </View>
      )}

      {/* Messages */}
      {messages.length > 0 && (
        <View style={s.chatBox}>
          <Text style={s.chatBoxTitle}>💬 Conversation ({messages.length} messages)</Text>
          {messages.map((msg, i) => {
            const msgRisk = risk?.messageRisks.find((r) => r.index === i);
            return (
              <View key={i} style={[s.bubble, { backgroundColor: msg.role === "buyer" ? "#1e3a5f" : "#1a2e1f" }]}>
                <Text style={s.msgRole}>{msg.role === "buyer" ? "🛒 BUYER" : "📦 SELLER"}</Text>
                <Text style={s.msgText}>{msg.content}</Text>
                {msgRisk && msgRisk.risk > 20 && (
                  <View style={s.msgFlag}>
                    <Text style={s.msgFlagText}>⚠️ {msgRisk.reason} — {msgRisk.risk}/100</Text>
                  </View>
                )}
              </View>
            );
          })}
        </View>
      )}

      {/* Risk dashboard */}
      {risk && (
        <>
          <Text style={s.dashTitle}>📊 AI Fraud Analysis</Text>
          <RiskDashboard risk={risk} amountSOL={mode === "scam" ? 2.5 : 1.2} onAnnounce={announceRisk} voiceLoading={voiceLoading} />

          {/* Judge note */}
          <View style={s.judgeNote}>
            <Text style={s.judgeNoteTitle}>🏆 For Judges</Text>
            <Text style={s.judgeNoteText}>
              {mode === "scam"
                ? "Scammer tries to bypass escrow using pressure, urgency, and trust manipulation.\n\nAI flags: escrow bypass · urgency · false claims · advance payment demand\n\nResult: Deal auto-paused at risk ≥ 80. Funds locked. 🔒"
                : "Legitimate seller provides verification, respects escrow, calm communication.\n\nAI flags: none\n\nResult: Risk < 30 — buyer can safely release funds. ✅"}
            </Text>
          </View>
        </>
      )}

      {/* Track badges */}
      <View style={s.tracks}>
        {["🔵 Solana", "🟣 ElevenLabs", "📱 Solana Mobile", "⚡ x402"].map((t) => (
          <View key={t} style={s.trackBadge}>
            <Text style={s.trackText}>{t}</Text>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#0f172a" },
  content: { paddingBottom: 40 },
  title: { fontSize: 24, fontWeight: "bold", color: "#f8fafc", padding: 20, paddingBottom: 4 },
  sub: { fontSize: 13, color: "#64748b", paddingHorizontal: 20, marginBottom: 16, lineHeight: 19 },
  x402Note: { marginHorizontal: 20, marginBottom: 14, backgroundColor: "#0c1628", borderRadius: 10, padding: 12, borderWidth: 1, borderColor: "#1e3a5f" },
  x402NoteText: { fontSize: 12, color: "#64748b", lineHeight: 19 },
  modeRow: { flexDirection: "row", gap: 12, marginHorizontal: 20, marginBottom: 16 },
  modeBtn: { flex: 1, backgroundColor: "#1e293b", borderRadius: 14, padding: 14, borderWidth: 2, borderColor: "#334155", alignItems: "center" },
  modeBtnActive: { backgroundColor: "#0f172a" },
  modeBtnIcon: { fontSize: 22, marginBottom: 4 },
  modeBtnLabel: { fontSize: 13, fontWeight: "bold", color: "#f1f5f9", marginBottom: 2 },
  modeBtnDesc: { fontSize: 11, color: "#64748b", textAlign: "center" },
  loadingRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 20, marginBottom: 14 },
  loadingText: { fontSize: 13, color: "#64748b" },
  chatBox: { backgroundColor: "#1e293b", borderRadius: 14, margin: 20, marginTop: 0, padding: 14, borderWidth: 1, borderColor: "#334155", gap: 8 },
  chatBoxTitle: { fontSize: 12, fontWeight: "bold", color: "#94a3b8", marginBottom: 4 },
  bubble: { borderRadius: 12, padding: 12, borderWidth: 1, borderColor: "#334155" },
  msgRole: { fontSize: 10, color: "#475569", fontWeight: "700", marginBottom: 3 },
  msgText: { fontSize: 13, color: "#e2e8f0", lineHeight: 19 },
  msgFlag: { marginTop: 7, backgroundColor: "#450a0a", borderRadius: 6, padding: 6 },
  msgFlagText: { fontSize: 11, color: "#fca5a5" },
  dashTitle: { fontSize: 15, fontWeight: "bold", color: "#f1f5f9", paddingHorizontal: 20, marginBottom: 4 },
  judgeNote: { backgroundColor: "#1e293b", borderRadius: 14, margin: 20, marginTop: 0, padding: 16, borderWidth: 1, borderColor: "#6366f1" },
  judgeNoteTitle: { fontSize: 13, fontWeight: "bold", color: "#c7d2fe", marginBottom: 6 },
  judgeNoteText: { fontSize: 13, color: "#94a3b8", lineHeight: 20 },
  tracks: { flexDirection: "row", flexWrap: "wrap", gap: 8, paddingHorizontal: 20 },
  trackBadge: { backgroundColor: "#1e293b", borderRadius: 8, paddingHorizontal: 12, paddingVertical: 6, borderWidth: 1, borderColor: "#334155" },
  trackText: { fontSize: 12, color: "#94a3b8", fontWeight: "600" },
});
