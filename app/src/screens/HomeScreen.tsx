/**
 * TrustPay AI — Home Screen
 * Shows wallet balance, active deals, and quick actions.
 */

import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Alert,
} from "react-native";
import { useMockWallet } from "../hooks/useWallet";
import { STATE_LABELS, STATE_COLORS, RISK_COLORS } from "../utils/config";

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

// Mock deals for demo
const MOCK_DEALS: Deal[] = [
  {
    id: "deal_safe_001",
    description: "MacBook Pro 2023",
    amountSOL: 1.2,
    state: "Locked",
    riskScore: 22,
    role: "buyer",
    counterparty: "Kemi A.",
    createdAt: Date.now() - 3600000,
  },
  {
    id: "deal_risky_001",
    description: "iPhone 14 Pro - urgent",
    amountSOL: 2.5,
    state: "Disputed",
    riskScore: 87,
    role: "buyer",
    counterparty: "Unknown",
    createdAt: Date.now() - 7200000,
  },
  {
    id: "deal_done_001",
    description: "Generator - 5KVA",
    amountSOL: 0.8,
    state: "Released",
    riskScore: 15,
    role: "seller",
    counterparty: "Emeka O.",
    createdAt: Date.now() - 86400000,
  },
];

export function HomeScreen({ navigation }: { navigation: any }) {
  const wallet = useMockWallet();
  const [deals] = useState<Deal[]>(MOCK_DEALS);

  const handleConnect = async () => {
    await wallet.connect();
  };

  const handleNewDeal = () => {
    if (!wallet.connected) {
      Alert.alert("Connect Wallet", "Please connect your wallet first.");
      return;
    }
    navigation.navigate("NewDeal");
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.appName}>🛡️ TrustPay AI</Text>
        <Text style={styles.tagline}>Smart Escrow · Scam Defense</Text>
      </View>

      {/* Wallet Card */}
      <View style={styles.walletCard}>
        {wallet.connected ? (
          <>
            <Text style={styles.walletLabel}>Wallet Connected</Text>
            <Text style={styles.balance}>{wallet.balanceSOL.toFixed(3)} SOL</Text>
            <Text style={styles.pubkey} numberOfLines={1}>
              {wallet.publicKey?.toBase58().slice(0, 20)}...
            </Text>
          </>
        ) : (
          <>
            <Text style={styles.walletLabel}>Connect your Solana wallet</Text>
            <TouchableOpacity
              style={styles.connectBtn}
              onPress={handleConnect}
              disabled={wallet.connecting}
            >
              {wallet.connecting ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.connectBtnText}>Connect Wallet</Text>
              )}
            </TouchableOpacity>
          </>
        )}
      </View>

      {/* New Deal Button */}
      <TouchableOpacity style={styles.newDealBtn} onPress={handleNewDeal}>
        <Text style={styles.newDealBtnText}>+ Create New Deal</Text>
      </TouchableOpacity>

      {/* Demo Mode Button */}
      <TouchableOpacity
        style={styles.demoBtn}
        onPress={() => navigation.navigate("Demo")}
      >
        <Text style={styles.demoBtnText}>🎯 Demo Mode — Simulate Scam Detection</Text>
      </TouchableOpacity>

      {/* Active Deals */}
      <Text style={styles.sectionTitle}>Your Deals</Text>
      {deals.map((deal) => (
        <TouchableOpacity
          key={deal.id}
          style={styles.dealCard}
          onPress={() => navigation.navigate("Deal", { deal })}
        >
          <View style={styles.dealHeader}>
            <Text style={styles.dealDesc} numberOfLines={1}>
              {deal.description}
            </Text>
            <View
              style={[
                styles.stateBadge,
                { backgroundColor: STATE_COLORS[deal.state] ?? "#6b7280" },
              ]}
            >
              <Text style={styles.stateBadgeText}>
                {STATE_LABELS[deal.state] ?? deal.state}
              </Text>
            </View>
          </View>

          <View style={styles.dealMeta}>
            <Text style={styles.dealAmount}>{deal.amountSOL.toFixed(3)} SOL</Text>
            <Text style={styles.dealRole}>
              {deal.role === "buyer" ? "🛒 Buying from" : "📦 Selling to"}{" "}
              {deal.counterparty}
            </Text>
          </View>

          {/* Risk bar */}
          <View style={styles.riskRow}>
            <Text style={styles.riskLabel}>Risk:</Text>
            <View style={styles.riskBarBg}>
              <View
                style={[
                  styles.riskBarFill,
                  {
                    width: `${deal.riskScore}%` as any,
                    backgroundColor:
                      deal.riskScore < 30
                        ? RISK_COLORS.low
                        : deal.riskScore < 60
                        ? RISK_COLORS.medium
                        : deal.riskScore < 80
                        ? RISK_COLORS.high
                        : RISK_COLORS.critical,
                  },
                ]}
              />
            </View>
            <Text style={styles.riskScore}>{deal.riskScore}</Text>
          </View>
        </TouchableOpacity>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#0f172a" },
  content: { padding: 20, paddingBottom: 40 },
  header: { alignItems: "center", marginBottom: 24, paddingTop: 16 },
  appName: { fontSize: 28, fontWeight: "bold", color: "#f8fafc" },
  tagline: { fontSize: 13, color: "#94a3b8", marginTop: 4 },
  walletCard: {
    backgroundColor: "#1e293b",
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#334155",
  },
  walletLabel: { fontSize: 12, color: "#64748b", marginBottom: 8 },
  balance: { fontSize: 32, fontWeight: "bold", color: "#f8fafc" },
  pubkey: { fontSize: 11, color: "#475569", marginTop: 4 },
  connectBtn: {
    backgroundColor: "#6366f1",
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: "center",
    marginTop: 8,
  },
  connectBtnText: { color: "#fff", fontWeight: "bold", fontSize: 15 },
  newDealBtn: {
    backgroundColor: "#22c55e",
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: "center",
    marginBottom: 12,
  },
  newDealBtnText: { color: "#fff", fontWeight: "bold", fontSize: 16 },
  demoBtn: {
    backgroundColor: "#312e81",
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
    marginBottom: 24,
    borderWidth: 1,
    borderColor: "#6366f1",
  },
  demoBtnText: { color: "#c7d2fe", fontWeight: "600", fontSize: 14 },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#f8fafc",
    marginBottom: 12,
  },
  dealCard: {
    backgroundColor: "#1e293b",
    borderRadius: 14,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#334155",
  },
  dealHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  dealDesc: {
    fontSize: 15,
    fontWeight: "600",
    color: "#f1f5f9",
    flex: 1,
    marginRight: 8,
  },
  stateBadge: {
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  stateBadgeText: { fontSize: 11, color: "#fff", fontWeight: "bold" },
  dealMeta: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  dealAmount: { fontSize: 16, fontWeight: "bold", color: "#22d3ee" },
  dealRole: { fontSize: 12, color: "#64748b" },
  riskRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  riskLabel: { fontSize: 12, color: "#64748b", width: 30 },
  riskBarBg: {
    flex: 1,
    height: 6,
    backgroundColor: "#334155",
    borderRadius: 3,
  },
  riskBarFill: { height: 6, borderRadius: 3 },
  riskScore: { fontSize: 12, color: "#94a3b8", width: 24, textAlign: "right" },
});
