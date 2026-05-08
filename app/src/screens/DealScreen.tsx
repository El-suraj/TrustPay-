/**
 * TrustPay AI — Deal Screen
 * Chat interface with live AI fraud scoring and voice confirmation.
 */

import React, { useState, useRef, useEffect, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Alert,
  ActivityIndicator,
  Platform,
} from "react-native";
import { api, Message, RiskScore } from "../services/api";
import { RISK_COLORS, RISK_LABELS, STATE_LABELS, STATE_COLORS } from "../utils/config";
import { RiskDashboard } from "../components/RiskDashboard";

interface Deal {
  id: string;
  description: string;
  amountSOL: number;
  state: string;
  riskScore: number;
  role: "buyer" | "seller";
  counterparty: string;
  createdAt: number;
}

export function DealScreen({ route, navigation }: { route: any; navigation: any }) {
  const { deal } = route.params as { deal: Deal };
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState("");
  const [risk, setRisk] = useState<RiskScore | null>(null);
  const [scoring, setScoring] = useState(false);
  const [voiceLoading, setVoiceLoading] = useState(false);
  const [dealState, setDealState] = useState(deal.state);
  const scrollRef = useRef<ScrollView>(null);

  const scoreMessages = useCallback(
    async (msgs: Message[]) => {
      if (msgs.length === 0) return;
      setScoring(true);
      try {
        const result = await api.scoreConversation(msgs, {
          dealId: deal.id,
          amountSOL: deal.amountSOL,
          description: deal.description,
          buyerAddress: "BuyerAddr111",
          sellerAddress: "SellerAddr111",
        });
        setRisk(result.risk);

        // Auto-pause deal if critical
        if (result.risk.score >= 80 && dealState === "Locked") {
          setDealState("Disputed");
        }
      } catch (err) {
        console.error("Scoring error:", err);
      } finally {
        setScoring(false);
      }
    },
    [deal, dealState]
  );

  const sendMessage = async () => {
    const text = inputText.trim();
    if (!text) return;

    const newMsg: Message = {
      role: deal.role,
      content: text,
      timestamp: Date.now(),
    };

    const updated = [...messages, newMsg];
    setMessages(updated);
    setInputText("");

    // Score after each message
    await scoreMessages(updated);
    scrollRef.current?.scrollToEnd({ animated: true });
  };

  const handleRelease = async () => {
    if (!risk || risk.score >= 70) {
      Alert.alert(
        "Cannot Release",
        `Risk score ${risk?.score ?? "?"} is too high. Reduce risk before releasing funds.`
      );
      return;
    }

    Alert.alert(
      "Release Funds?",
      `Send ${deal.amountSOL.toFixed(3)} SOL to seller? Risk score is ${risk.score}/100 (${risk.level}).`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Release ✓",
          onPress: async () => {
            // In production: call buildReleaseTx → signAndSendTransaction
            setDealState("Released");
            await announceDecision("release");
            Alert.alert("✅ Payment Released!", "Funds sent to seller on Solana devnet.");
          },
        },
      ]
    );
  };

  const handleDispute = async () => {
    setDealState("Disputed");
    await announceDecision("pause");
    Alert.alert(
      "⚠️ Deal Paused",
      "This deal has been flagged for review. Your funds remain safe in escrow."
    );
  };

  const announceDecision = async (rec: string) => {
    setVoiceLoading(true);
    try {
      await api.voiceDecision(rec, deal.amountSOL);
      // In production: play audioBase64 via react-native-sound
    } catch (err) {
      console.error("Voice error:", err);
    } finally {
      setVoiceLoading(false);
    }
  };

  const announceRisk = async () => {
    if (!risk) return;
    setVoiceLoading(true);
    try {
      const result = await api.voiceRisk(risk);
      console.log("[voice] Script:", result.text);
      Alert.alert(
        "🔊 Voice Confirmation",
        result.text || "ElevenLabs voice not configured.",
        [{ text: "OK" }]
      );
    } finally {
      setVoiceLoading(false);
    }
  };

  const getRoleColor = (role: string) =>
    role === "buyer" ? "#6366f1" : "#22c55e";

  return (
    <View style={styles.container}>
      {/* Deal Header */}
      <View style={styles.dealHeader}>
        <View>
          <Text style={styles.dealDesc} numberOfLines={1}>
            {deal.description}
          </Text>
          <Text style={styles.dealAmount}>{deal.amountSOL.toFixed(3)} SOL</Text>
        </View>
        <View
          style={[
            styles.stateBadge,
            { backgroundColor: STATE_COLORS[dealState] ?? "#6b7280" },
          ]}
        >
          <Text style={styles.stateBadgeText}>
            {STATE_LABELS[dealState] ?? dealState}
          </Text>
        </View>
      </View>

      {/* Risk Dashboard */}
      {risk && (
        <RiskDashboard
          risk={risk}
          amountSOL={deal.amountSOL}
          onAnnounce={announceRisk}
          voiceLoading={voiceLoading}
        />
      )}
      {scoring && (
        <View style={styles.scoringBanner}>
          <ActivityIndicator size="small" color="#6366f1" />
          <Text style={styles.scoringText}>AI analyzing conversation...</Text>
        </View>
      )}

      {/* Chat Messages */}
      <ScrollView
        ref={scrollRef}
        style={styles.chatArea}
        contentContainerStyle={styles.chatContent}
      >
        {messages.length === 0 && (
          <View style={styles.emptyChat}>
            <Text style={styles.emptyChatText}>
              💬 Start chatting with {deal.counterparty}.{"\n"}Every message is
              analyzed for fraud in real time.
            </Text>
          </View>
        )}
        {messages.map((msg, i) => {
          const msgRisk = risk?.messageRisks.find((r) => r.index === i);
          return (
            <View key={i} style={[styles.messageWrap, msg.role === deal.role && styles.myMessageWrap]}>
              <View
                style={[
                  styles.bubble,
                  { backgroundColor: msg.role === deal.role ? "#1e3a5f" : "#1e293b" },
                ]}
              >
                <Text style={styles.msgRole}>{msg.role.toUpperCase()}</Text>
                <Text style={styles.msgText}>{msg.content}</Text>
                {msgRisk && msgRisk.risk > 20 && (
                  <View style={styles.msgRiskBadge}>
                    <Text style={styles.msgRiskText}>
                      ⚠️ {msgRisk.reason} ({msgRisk.risk}/100)
                    </Text>
                  </View>
                )}
              </View>
            </View>
          );
        })}
      </ScrollView>

      {/* Chat Input */}
      {dealState === "Locked" && (
        <View style={styles.inputRow}>
          <TextInput
            style={styles.input}
            value={inputText}
            onChangeText={setInputText}
            placeholder="Type a message..."
            placeholderTextColor="#475569"
            onSubmitEditing={sendMessage}
            returnKeyType="send"
            multiline
          />
          <TouchableOpacity style={styles.sendBtn} onPress={sendMessage}>
            <Text style={styles.sendBtnText}>Send</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Action Buttons */}
      {(dealState === "Locked" || dealState === "Disputed") && (
        <View style={styles.actionRow}>
          <TouchableOpacity
            style={[styles.actionBtn, styles.releaseBtn]}
            onPress={handleRelease}
            disabled={!risk || risk.score >= 70}
          >
            <Text style={styles.actionBtnText}>✓ Release</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.actionBtn, styles.disputeBtn]}
            onPress={handleDispute}
          >
            <Text style={styles.actionBtnText}>⚠ Dispute</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#0f172a" },
  dealHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 16,
    backgroundColor: "#1e293b",
    borderBottomWidth: 1,
    borderBottomColor: "#334155",
  },
  dealDesc: { fontSize: 16, fontWeight: "bold", color: "#f1f5f9", maxWidth: 220 },
  dealAmount: { fontSize: 13, color: "#22d3ee", marginTop: 2 },
  stateBadge: { borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4 },
  stateBadgeText: { color: "#fff", fontWeight: "bold", fontSize: 12 },
  scoringBanner: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#1e293b",
    paddingHorizontal: 16,
    paddingVertical: 8,
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#334155",
  },
  scoringText: { fontSize: 12, color: "#94a3b8" },
  chatArea: { flex: 1 },
  chatContent: { padding: 16, gap: 10 },
  emptyChat: { alignItems: "center", padding: 32 },
  emptyChatText: { color: "#475569", textAlign: "center", lineHeight: 22 },
  messageWrap: { alignItems: "flex-start" },
  myMessageWrap: { alignItems: "flex-end" },
  bubble: {
    maxWidth: "82%",
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: "#334155",
  },
  msgRole: { fontSize: 10, color: "#475569", fontWeight: "600", marginBottom: 4 },
  msgText: { fontSize: 14, color: "#e2e8f0", lineHeight: 20 },
  msgRiskBadge: {
    marginTop: 8,
    backgroundColor: "#450a0a",
    borderRadius: 6,
    padding: 6,
  },
  msgRiskText: { fontSize: 11, color: "#fca5a5" },
  inputRow: {
    flexDirection: "row",
    padding: 12,
    backgroundColor: "#1e293b",
    borderTopWidth: 1,
    borderTopColor: "#334155",
    gap: 8,
    alignItems: "flex-end",
  },
  input: {
    flex: 1,
    backgroundColor: "#0f172a",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#334155",
    paddingHorizontal: 14,
    paddingVertical: 10,
    color: "#f1f5f9",
    fontSize: 14,
    maxHeight: 80,
  },
  sendBtn: {
    backgroundColor: "#6366f1",
    borderRadius: 10,
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  sendBtnText: { color: "#fff", fontWeight: "bold" },
  actionRow: {
    flexDirection: "row",
    padding: 12,
    gap: 12,
    backgroundColor: "#1e293b",
    borderTopWidth: 1,
    borderTopColor: "#334155",
  },
  actionBtn: { flex: 1, borderRadius: 10, paddingVertical: 14, alignItems: "center" },
  releaseBtn: { backgroundColor: "#166534" },
  disputeBtn: { backgroundColor: "#7c2d12" },
  actionBtnText: { color: "#fff", fontWeight: "bold", fontSize: 15 },
});
