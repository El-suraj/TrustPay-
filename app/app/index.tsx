/**
 * TrustPay AI — Home Screen (Expo Router: app/index.tsx)
 */

import React, { useState } from "react";
import {
  View, Text, StyleSheet, TouchableOpacity,
  ScrollView, ActivityIndicator,
} from "react-native";
import { router } from "expo-router";
import { useMockWallet } from "../src/hooks/useWallet";
import { x402Tracker } from "../src/services/x402Client";
import { STATE_LABELS, STATE_COLORS, RISK_COLORS, CONFIG } from "../src/utils/config";

const MOCK_DEALS = [
  { id: "deal_safe_001", description: "MacBook Pro 2023", amountSOL: 1.2, state: "Locked", riskScore: 22, role: "buyer", counterparty: "Kemi A." },
  { id: "deal_risky_001", description: "iPhone 14 Pro — urgent", amountSOL: 2.5, state: "Disputed", riskScore: 87, role: "buyer", counterparty: "Unknown" },
  { id: "deal_done_001", description: "Generator 5KVA", amountSOL: 0.8, state: "Released", riskScore: 15, role: "seller", counterparty: "Emeka O." },
];

export default function HomeScreen() {
  const wallet = useMockWallet();
  const stats = x402Tracker.get();

  return (
    <ScrollView style={s.container} contentContainerStyle={s.content}>
      {/* Brand */}
      <View style={s.header}>
        <Text style={s.appName}>🛡️ TrustPay AI</Text>
        <Text style={s.tagline}>Smart Escrow · Scam Defense · Africa P2P</Text>
      </View>

      {/* Wallet card */}
      <View style={s.walletCard}>
        {wallet.connected ? (
          <>
            <Text style={s.walletLabel}>Wallet Connected (Mock)</Text>
            <View style={s.balanceRow}>
              <View>
                <Text style={s.balance}>{wallet.balanceSOL.toFixed(3)} SOL</Text>
                <Text style={s.usdcBal}>≈ {wallet.usdcBalanceUSDC.toFixed(2)} USDC</Text>
              </View>
              <TouchableOpacity style={s.disconnectBtn} onPress={wallet.disconnect}>
                <Text style={s.disconnectText}>Disconnect</Text>
              </TouchableOpacity>
            </View>

            {/* x402 spend summary */}
            <View style={s.x402Row}>
              <View style={s.x402Badge}><Text style={s.x402BadgeText}>x402</Text></View>
              <Text style={s.x402Spend}>
                ${stats.totalSpentUSDC.toFixed(4)} spent · {stats.scoreCallCount} scores · {stats.voiceCallCount} voice calls
              </Text>
            </View>
          </>
        ) : (
          <>
            <Text style={s.walletLabel}>Connect your Solana wallet</Text>
            <TouchableOpacity style={s.connectBtn} onPress={wallet.connect} disabled={wallet.connecting}>
              {wallet.connecting ? <ActivityIndicator color="#fff" /> : <Text style={s.connectBtnText}>Connect Wallet (Demo)</Text>}
            </TouchableOpacity>
          </>
        )}
      </View>

      {/* x402 explainer */}
      <View style={s.x402Card}>
        <Text style={s.x402Title}>⚡ Pay-Per-Use AI via x402</Text>
        <Text style={s.x402Desc}>
          Each fraud score costs {CONFIG.X402.PRICE_DISPLAY.score} USDC.{"\n"}
          Each voice confirmation costs {CONFIG.X402.PRICE_DISPLAY.voice} USDC.{"\n"}
          Payments are trustless — settled on Solana via the x402 protocol.
        </Text>
      </View>

      {/* Actions */}
      <TouchableOpacity style={s.newDealBtn} onPress={() => router.push("/new-deal")}>
        <Text style={s.newDealBtnText}>+ Create New Escrow Deal</Text>
      </TouchableOpacity>

      <TouchableOpacity style={s.demoBtn} onPress={() => router.push("/demo")}>
        <Text style={s.demoBtnText}>🎯 Demo Mode — Simulate Scam Detection</Text>
      </TouchableOpacity>

      {/* Deals list */}
      <Text style={s.sectionTitle}>Your Deals</Text>
      {MOCK_DEALS.map((deal) => (
        <TouchableOpacity
          key={deal.id}
          style={s.dealCard}
          onPress={() => router.push({ pathname: "/deal/[id]", params: { id: deal.id, deal: JSON.stringify(deal) } })}
        >
          <View style={s.dealHeader}>
            <Text style={s.dealDesc} numberOfLines={1}>{deal.description}</Text>
            <View style={[s.stateBadge, { backgroundColor: STATE_COLORS[deal.state] ?? "#6b7280" }]}>
              <Text style={s.stateBadgeText}>{STATE_LABELS[deal.state] ?? deal.state}</Text>
            </View>
          </View>
          <View style={s.dealMeta}>
            <Text style={s.dealAmount}>{deal.amountSOL.toFixed(3)} SOL</Text>
            <Text style={s.dealRole}>{deal.role === "buyer" ? "🛒" : "📦"} {deal.counterparty}</Text>
          </View>
          <View style={s.riskRow}>
            <Text style={s.riskLabel}>Risk</Text>
            <View style={s.riskBarBg}>
              <View style={[s.riskBarFill, {
                width: `${deal.riskScore}%` as any,
                backgroundColor: deal.riskScore < 30 ? RISK_COLORS.low : deal.riskScore < 60 ? RISK_COLORS.medium : deal.riskScore < 80 ? RISK_COLORS.high : RISK_COLORS.critical,
              }]} />
            </View>
            <Text style={s.riskNum}>{deal.riskScore}</Text>
          </View>
        </TouchableOpacity>
      ))}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#0f172a" },
  content: { padding: 20, paddingBottom: 40 },
  header: { alignItems: "center", marginBottom: 20, paddingTop: 8 },
  appName: { fontSize: 28, fontWeight: "bold", color: "#f8fafc" },
  tagline: { fontSize: 12, color: "#64748b", marginTop: 4 },
  walletCard: { backgroundColor: "#1e293b", borderRadius: 16, padding: 18, marginBottom: 14, borderWidth: 1, borderColor: "#334155" },
  walletLabel: { fontSize: 12, color: "#64748b", marginBottom: 8 },
  balanceRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  balance: { fontSize: 28, fontWeight: "bold", color: "#f8fafc" },
  usdcBal: { fontSize: 12, color: "#22d3ee", marginTop: 2 },
  disconnectBtn: { backgroundColor: "#1e3a5f", borderRadius: 8, paddingHorizontal: 12, paddingVertical: 6 },
  disconnectText: { fontSize: 12, color: "#94a3b8" },
  connectBtn: { backgroundColor: "#6366f1", borderRadius: 10, paddingVertical: 12, alignItems: "center", marginTop: 8 },
  connectBtnText: { color: "#fff", fontWeight: "bold", fontSize: 15 },
  x402Row: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: "#334155" },
  x402Badge: { backgroundColor: "#312e81", borderRadius: 5, paddingHorizontal: 6, paddingVertical: 2, borderWidth: 1, borderColor: "#6366f1" },
  x402BadgeText: { color: "#c7d2fe", fontSize: 10, fontWeight: "bold" },
  x402Spend: { fontSize: 11, color: "#64748b" },
  x402Card: { backgroundColor: "#0c1628", borderRadius: 12, padding: 14, marginBottom: 14, borderWidth: 1, borderColor: "#1e3a5f" },
  x402Title: { fontSize: 13, fontWeight: "bold", color: "#93c5fd", marginBottom: 6 },
  x402Desc: { fontSize: 12, color: "#475569", lineHeight: 19 },
  newDealBtn: { backgroundColor: "#22c55e", borderRadius: 12, paddingVertical: 15, alignItems: "center", marginBottom: 10 },
  newDealBtnText: { color: "#fff", fontWeight: "bold", fontSize: 15 },
  demoBtn: { backgroundColor: "#312e81", borderRadius: 12, paddingVertical: 13, alignItems: "center", marginBottom: 22, borderWidth: 1, borderColor: "#6366f1" },
  demoBtnText: { color: "#c7d2fe", fontWeight: "600", fontSize: 13 },
  sectionTitle: { fontSize: 17, fontWeight: "bold", color: "#f8fafc", marginBottom: 10 },
  dealCard: { backgroundColor: "#1e293b", borderRadius: 14, padding: 15, marginBottom: 10, borderWidth: 1, borderColor: "#334155" },
  dealHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 },
  dealDesc: { fontSize: 14, fontWeight: "600", color: "#f1f5f9", flex: 1, marginRight: 8 },
  stateBadge: { borderRadius: 7, paddingHorizontal: 8, paddingVertical: 3 },
  stateBadgeText: { fontSize: 11, color: "#fff", fontWeight: "bold" },
  dealMeta: { flexDirection: "row", justifyContent: "space-between", marginBottom: 8 },
  dealAmount: { fontSize: 15, fontWeight: "bold", color: "#22d3ee" },
  dealRole: { fontSize: 12, color: "#64748b" },
  riskRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  riskLabel: { fontSize: 11, color: "#64748b", width: 28 },
  riskBarBg: { flex: 1, height: 5, backgroundColor: "#334155", borderRadius: 3 },
  riskBarFill: { height: 5, borderRadius: 3 },
  riskNum: { fontSize: 11, color: "#94a3b8", width: 22, textAlign: "right" },
});
