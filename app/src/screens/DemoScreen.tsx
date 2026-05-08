/**
 * TrustPay AI — Demo Screen
 * Simulates suspicious and safe conversations with live AI scoring.
 * Designed for judge demos at hackathons.
 */

import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Alert,
} from "react-native";
import { api, Message, RiskScore } from "../services/api";
import { RiskDashboard } from "../components/RiskDashboard";
import { RISK_COLORS } from "../utils/config";

type DemoMode = "scam" | "safe" | null;

export function DemoScreen() {
  const [mode, setMode] = useState<DemoMode>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [risk, setRisk] = useState<RiskScore | null>(null);
  const [loading, setLoading] = useState(false);
  const [streamIndex, setStreamIndex] = useState(0);
  const [voiceLoading, setVoiceLoading] = useState(false);

  const runDemo = async (selectedMode: DemoMode) => {
    setMode(selectedMode);
    setMessages([]);
    setRisk(null);
    setStreamIndex(0);
    setLoading(true);

    try {
      const result =
        selectedMode === "scam"
          ? await api.getDemoScam()
          : await api.getDemoSafe();

      // Stream messages one by one for dramatic effect
      for (let i = 0; i < result.messages.length; i++) {
        await new Promise((r) => setTimeout(r, 900));
        setMessages((prev) => [...prev, result.messages[i]]);
        setStreamIndex(i + 1);
      }

      setRisk(result.risk);
    } catch (err) {
      Alert.alert("Error", "Could not load demo. Is the API server running?");
    } finally {
      setLoading(false);
    }
  };

  const announceRisk = async () => {
    if (!risk) return;
    setVoiceLoading(true);
    try {
      const result = await api.voiceRisk(risk);
      Alert.alert("🔊 ElevenLabs Voice", result.text || "Voice not configured", [
        { text: "OK" },
      ]);
    } finally {
      setVoiceLoading(false);
    }
  };

  const getRoleLabel = (role: string) =>
    role === "buyer" ? "🛒 BUYER" : "📦 SELLER";

  const getMsgBg = (role: string) =>
    role === "buyer" ? "#1e3a5f" : "#1a2e1f";

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>🎯 Demo Mode</Text>
      <Text style={styles.subtitle}>
        Simulate a real conversation and watch the AI fraud engine score it live.
      </Text>

      {/* Mode Selector */}
      <View style={styles.modeRow}>
        <TouchableOpacity
          style={[
            styles.modeBtn,
            mode === "scam" && styles.modeBtnActive,
            { borderColor: RISK_COLORS.critical },
          ]}
          onPress={() => runDemo("scam")}
          disabled={loading}
        >
          <Text style={styles.modeBtnIcon}>🚨</Text>
          <Text style={styles.modeBtnLabel}>Scam Scenario</Text>
          <Text style={styles.modeBtnDesc}>Seller tries to bypass escrow</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.modeBtn,
            mode === "safe" && styles.modeBtnActive,
            { borderColor: RISK_COLORS.low },
          ]}
          onPress={() => runDemo("safe")}
          disabled={loading}
        >
          <Text style={styles.modeBtnIcon}>✅</Text>
          <Text style={styles.modeBtnLabel}>Safe Scenario</Text>
          <Text style={styles.modeBtnDesc}>Legitimate seller, clean deal</Text>
        </TouchableOpacity>
      </View>

      {loading && (
        <View style={styles.loadingRow}>
          <ActivityIndicator color="#6366f1" />
          <Text style={styles.loadingText}>
            Loading message {streamIndex + 1}...
          </Text>
        </View>
      )}

      {/* Streamed Messages */}
      {messages.length > 0 && (
        <View style={styles.chatBox}>
          <Text style={styles.chatBoxTitle}>
            💬 Conversation ({messages.length} messages)
          </Text>
          {messages.map((msg, i) => {
            const msgRisk = risk?.messageRisks.find((r) => r.index === i);
            return (
              <View key={i} style={styles.messageWrap}>
                <View
                  style={[styles.bubble, { backgroundColor: getMsgBg(msg.role) }]}
                >
                  <Text style={styles.msgRole}>{getRoleLabel(msg.role)}</Text>
                  <Text style={styles.msgText}>{msg.content}</Text>
                  {msgRisk && msgRisk.risk > 20 && (
                    <View style={styles.msgFlag}>
                      <Text style={styles.msgFlagText}>
                        ⚠️ {msgRisk.reason} — Risk: {msgRisk.risk}/100
                      </Text>
                    </View>
                  )}
                </View>
              </View>
            );
          })}
        </View>
      )}

      {/* Risk Dashboard */}
      {risk && (
        <>
          <Text style={styles.dashTitle}>📊 AI Fraud Analysis</Text>
          <RiskDashboard
            risk={risk}
            amountSOL={mode === "scam" ? 2.5 : 1.2}
            onAnnounce={announceRisk}
            voiceLoading={voiceLoading}
          />

          {/* Judge Notes */}
          <View style={styles.judgeNote}>
            <Text style={styles.judgeNoteTitle}>🏆 For Judges</Text>
            <Text style={styles.judgeNoteText}>
              {mode === "scam"
                ? "This scenario simulates a scammer trying to bypass the escrow system using pressure tactics and urgency. The AI correctly identifies:\n\n• Escrow bypass attempt\n• Artificial urgency/scarcity\n• Unverifiable trust claims\n• Request for advance payment\n\nResult: Deal auto-paused, funds protected. 🔒"
                : "This scenario shows a legitimate seller. The AI correctly identifies:\n\n• Willingness to provide verification\n• Support for the escrow system\n• Reasonable communication timeline\n• No pressure tactics\n\nResult: Safe to release funds. ✅"}
            </Text>
          </View>
        </>
      )}

      {/* Track Badges */}
      <View style={styles.tracks}>
        <Text style={styles.tracksTitle}>Hackathon Tracks</Text>
        <View style={styles.trackRow}>
          {["🔵 Solana", "🟣 ElevenLabs", "📱 Solana Mobile"].map((t) => (
            <View key={t} style={styles.trackBadge}>
              <Text style={styles.trackText}>{t}</Text>
            </View>
          ))}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#0f172a" },
  content: { padding: 20, paddingBottom: 40 },
  title: { fontSize: 26, fontWeight: "bold", color: "#f8fafc", marginBottom: 6 },
  subtitle: { fontSize: 13, color: "#64748b", marginBottom: 24, lineHeight: 19 },
  modeRow: { flexDirection: "row", gap: 12, marginBottom: 20 },
  modeBtn: {
    flex: 1,
    backgroundColor: "#1e293b",
    borderRadius: 14,
    padding: 16,
    borderWidth: 2,
    borderColor: "#334155",
    alignItems: "center",
  },
  modeBtnActive: { backgroundColor: "#0f172a" },
  modeBtnIcon: { fontSize: 24, marginBottom: 6 },
  modeBtnLabel: { fontSize: 14, fontWeight: "bold", color: "#f1f5f9", marginBottom: 3 },
  modeBtnDesc: { fontSize: 11, color: "#64748b", textAlign: "center" },
  loadingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 16,
  },
  loadingText: { fontSize: 13, color: "#64748b" },
  chatBox: {
    backgroundColor: "#1e293b",
    borderRadius: 14,
    padding: 14,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#334155",
  },
  chatBoxTitle: {
    fontSize: 13,
    fontWeight: "bold",
    color: "#94a3b8",
    marginBottom: 12,
  },
  messageWrap: { marginBottom: 8 },
  bubble: {
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: "#334155",
  },
  msgRole: { fontSize: 10, color: "#475569", fontWeight: "700", marginBottom: 4 },
  msgText: { fontSize: 13, color: "#e2e8f0", lineHeight: 19 },
  msgFlag: {
    marginTop: 8,
    backgroundColor: "#450a0a",
    borderRadius: 6,
    padding: 6,
  },
  msgFlagText: { fontSize: 11, color: "#fca5a5" },
  dashTitle: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#f1f5f9",
    marginBottom: 4,
  },
  judgeNote: {
    backgroundColor: "#1e293b",
    borderRadius: 14,
    padding: 16,
    marginTop: 4,
    borderWidth: 1,
    borderColor: "#6366f1",
  },
  judgeNoteTitle: {
    fontSize: 14,
    fontWeight: "bold",
    color: "#c7d2fe",
    marginBottom: 8,
  },
  judgeNoteText: { fontSize: 13, color: "#94a3b8", lineHeight: 20 },
  tracks: { marginTop: 24 },
  tracksTitle: { fontSize: 12, color: "#64748b", marginBottom: 8, fontWeight: "600" },
  trackRow: { flexDirection: "row", gap: 8, flexWrap: "wrap" },
  trackBadge: {
    backgroundColor: "#1e293b",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: "#334155",
  },
  trackText: { fontSize: 12, color: "#94a3b8", fontWeight: "600" },
});
