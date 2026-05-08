/**
 * TrustPay AI — Deal Screen (Expo Router: app/deal/[id].tsx)
 * Chat + live AI scoring via x402 micropayments.
 */

import React, { useState, useRef, useCallback } from "react";
import {
  View, Text, StyleSheet, TextInput, TouchableOpacity,
  ScrollView, Alert, ActivityIndicator,
} from "react-native";
import { useLocalSearchParams } from "expo-router";
import { api, Message, RiskScore } from "../../src/services/api";
import { x402Tracker } from "../../src/services/x402Client";
import { RiskDashboard } from "../../src/components/RiskDashboard";
import { X402PaymentMeter } from "../../src/components/X402PaymentMeter";
import { STATE_LABELS, STATE_COLORS } from "../../src/utils/config";
import { useMockWallet } from "../../src/hooks/useWallet";

export default function DealScreen() {
  const params = useLocalSearchParams<{ id: string; deal: string }>();
  const deal = params.deal ? JSON.parse(params.deal) : {
    id: params.id, description: "Unknown Deal", amountSOL: 0,
    state: "Locked", riskScore: 0, role: "buyer", counterparty: "Unknown",
  };

  const wallet = useMockWallet();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [risk, setRisk] = useState<RiskScore | null>(null);
  const [scoring, setScoring] = useState(false);
  const [voiceLoading, setVoiceLoading] = useState(false);
  const [dealState, setDealState] = useState(deal.state);
  const [x402Refresh, setX402Refresh] = useState(0);
  const scrollRef = useRef<ScrollView>(null);

  const scoreMessages = useCallback(async (msgs: Message[]) => {
    if (!msgs.length) return;
    setScoring(true);
    try {
      const result = await api.scoreConversation(msgs, {
        dealId: deal.id, amountSOL: deal.amountSOL, description: deal.description,
        buyerAddress: wallet.publicKey?.toBase58() ?? "buyer", sellerAddress: "seller",
      });
      setRisk(result.risk);
      setX402Refresh((n) => n + 1); // trigger meter refresh
      if (result.risk.score >= 80 && dealState === "Locked") setDealState("Disputed");
    } catch (err) {
      console.error("[score]", err);
    } finally {
      setScoring(false);
    }
  }, [deal, dealState, wallet.publicKey]);

  const send = async () => {
    const text = input.trim();
    if (!text) return;
    const msg: Message = { role: deal.role, content: text, timestamp: Date.now() };
    const updated = [...messages, msg];
    setMessages(updated);
    setInput("");
    await scoreMessages(updated);
    scrollRef.current?.scrollToEnd({ animated: true });
  };

  const announceRisk = async () => {
    if (!risk) return;
    setVoiceLoading(true);
    try {
      const result = await api.voiceRisk(risk);
      setX402Refresh((n) => n + 1);
      Alert.alert("🔊 ElevenLabs Voice", result.text || "Voice not configured.", [{ text: "OK" }]);
    } finally {
      setVoiceLoading(false);
    }
  };

  const handleRelease = async () => {
    if (!risk || risk.score >= 70) {
      Alert.alert("Cannot Release", `Risk score ${risk?.score ?? "?"}/100 too high.`); return;
    }
    Alert.alert("Release Funds?", `Send ${deal.amountSOL.toFixed(3)} SOL? Risk: ${risk.score}/100.`, [
      { text: "Cancel", style: "cancel" },
      { text: "Release ✓", onPress: async () => {
          setDealState("Released");
          try { await api.voiceDecision("release", deal.amountSOL); setX402Refresh((n) => n + 1); } catch {}
          Alert.alert("✅ Released!", "Funds sent to seller on devnet.");
      }},
    ]);
  };

  return (
    <View style={s.container}>
      {/* Deal header */}
      <View style={s.dealHeader}>
        <View>
          <Text style={s.dealDesc} numberOfLines={1}>{deal.description}</Text>
          <Text style={s.dealAmount}>{deal.amountSOL?.toFixed(3)} SOL</Text>
        </View>
        <View style={[s.stateBadge, { backgroundColor: STATE_COLORS[dealState] ?? "#6b7280" }]}>
          <Text style={s.stateBadgeText}>{STATE_LABELS[dealState] ?? dealState}</Text>
        </View>
      </View>

      {/* x402 meter */}
      <X402PaymentMeter usdcBalance={wallet.usdcBalanceUSDC} refreshTrigger={x402Refresh} />

      {/* Scoring indicator */}
      {scoring && (
        <View style={s.scoringBanner}>
          <ActivityIndicator size="small" color="#6366f1" />
          <Text style={s.scoringText}>⚡ x402 · AI scoring message...</Text>
        </View>
      )}

      {/* Risk dashboard */}
      {risk && (
        <RiskDashboard risk={risk} amountSOL={deal.amountSOL} onAnnounce={announceRisk} voiceLoading={voiceLoading} />
      )}

      {/* Chat */}
      <ScrollView ref={scrollRef} style={s.chat} contentContainerStyle={s.chatContent}>
        {messages.length === 0 && (
          <View style={s.emptyChat}>
            <Text style={s.emptyChatText}>
              💬 Chat with {deal.counterparty}.{"\n"}
              Every message is AI-scored via x402 micropayments.
            </Text>
          </View>
        )}
        {messages.map((msg, i) => {
          const msgRisk = risk?.messageRisks.find((r) => r.index === i);
          return (
            <View key={i} style={[s.msgWrap, msg.role === deal.role && s.myMsgWrap]}>
              <View style={[s.bubble, { backgroundColor: msg.role === deal.role ? "#1e3a5f" : "#1e293b" }]}>
                <Text style={s.msgRole}>{msg.role.toUpperCase()}</Text>
                <Text style={s.msgText}>{msg.content}</Text>
                {msgRisk && msgRisk.risk > 20 && (
                  <View style={s.msgFlag}>
                    <Text style={s.msgFlagText}>⚠️ {msgRisk.reason} ({msgRisk.risk}/100)</Text>
                  </View>
                )}
              </View>
            </View>
          );
        })}
      </ScrollView>

      {/* Input */}
      {dealState === "Locked" && (
        <View style={s.inputRow}>
          <TextInput
            style={s.input} value={input} onChangeText={setInput}
            placeholder="Type a message..." placeholderTextColor="#475569"
            onSubmitEditing={send} returnKeyType="send" multiline
          />
          <TouchableOpacity style={s.sendBtn} onPress={send}>
            <Text style={s.sendBtnText}>Send</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Actions */}
      {(dealState === "Locked" || dealState === "Disputed") && (
        <View style={s.actionRow}>
          <TouchableOpacity
            style={[s.actionBtn, s.releaseBtn, (!risk || risk.score >= 70) && s.disabledBtn]}
            onPress={handleRelease} disabled={!risk || risk.score >= 70}
          >
            <Text style={s.actionBtnText}>✓ Release</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[s.actionBtn, s.disputeBtn]}
            onPress={() => { setDealState("Disputed"); Alert.alert("⚠️ Paused", "Funds locked safely."); }}
          >
            <Text style={s.actionBtnText}>⚠ Dispute</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#0f172a" },
  dealHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", padding: 14, backgroundColor: "#1e293b", borderBottomWidth: 1, borderBottomColor: "#334155" },
  dealDesc: { fontSize: 15, fontWeight: "bold", color: "#f1f5f9", maxWidth: 220 },
  dealAmount: { fontSize: 12, color: "#22d3ee", marginTop: 2 },
  stateBadge: { borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4 },
  stateBadgeText: { color: "#fff", fontWeight: "bold", fontSize: 11 },
  scoringBanner: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: "#0c1628", paddingHorizontal: 14, paddingVertical: 7, borderBottomWidth: 1, borderBottomColor: "#1e3a5f" },
  scoringText: { fontSize: 11, color: "#6366f1" },
  chat: { flex: 1 },
  chatContent: { padding: 14, gap: 8 },
  emptyChat: { alignItems: "center", padding: 28 },
  emptyChatText: { color: "#475569", textAlign: "center", lineHeight: 21 },
  msgWrap: { alignItems: "flex-start" },
  myMsgWrap: { alignItems: "flex-end" },
  bubble: { maxWidth: "82%", borderRadius: 14, padding: 12, borderWidth: 1, borderColor: "#334155" },
  msgRole: { fontSize: 9, color: "#475569", fontWeight: "700", marginBottom: 3 },
  msgText: { fontSize: 14, color: "#e2e8f0", lineHeight: 20 },
  msgFlag: { marginTop: 7, backgroundColor: "#450a0a", borderRadius: 6, padding: 6 },
  msgFlagText: { fontSize: 11, color: "#fca5a5" },
  inputRow: { flexDirection: "row", padding: 10, backgroundColor: "#1e293b", borderTopWidth: 1, borderTopColor: "#334155", gap: 8, alignItems: "flex-end" },
  input: { flex: 1, backgroundColor: "#0f172a", borderRadius: 10, borderWidth: 1, borderColor: "#334155", paddingHorizontal: 13, paddingVertical: 9, color: "#f1f5f9", fontSize: 14, maxHeight: 76 },
  sendBtn: { backgroundColor: "#6366f1", borderRadius: 10, paddingHorizontal: 16, paddingVertical: 11 },
  sendBtnText: { color: "#fff", fontWeight: "bold" },
  actionRow: { flexDirection: "row", padding: 10, gap: 10, backgroundColor: "#1e293b", borderTopWidth: 1, borderTopColor: "#334155" },
  actionBtn: { flex: 1, borderRadius: 10, paddingVertical: 13, alignItems: "center" },
  releaseBtn: { backgroundColor: "#166534" },
  disputeBtn: { backgroundColor: "#7c2d12" },
  disabledBtn: { opacity: 0.4 },
  actionBtnText: { color: "#fff", fontWeight: "bold", fontSize: 14 },
});
