/**
 * TrustPay AI — New Deal Screen (Expo Router: app/new-deal.tsx)
 */

import React, { useState } from "react";
import {
  View, Text, StyleSheet, TextInput,
  TouchableOpacity, ScrollView, Alert, ActivityIndicator,
} from "react-native";
import { router } from "expo-router";
import { useMockWallet } from "../src/hooks/useWallet";

export default function NewDealScreen() {
  const wallet = useMockWallet();
  const [description, setDescription] = useState("");
  const [amountSOL, setAmountSOL] = useState("");
  const [sellerAddress, setSellerAddress] = useState("");
  const [loading, setLoading] = useState(false);

  const handleCreate = async () => {
    if (!description.trim() || !amountSOL || !sellerAddress.trim()) {
      Alert.alert("Missing Fields", "Fill in all fields to create a deal."); return;
    }
    const amount = parseFloat(amountSOL);
    if (isNaN(amount) || amount <= 0) {
      Alert.alert("Invalid Amount", "Enter a valid SOL amount."); return;
    }
    setLoading(true);
    try {
      await new Promise((r) => setTimeout(r, 1400));
      const dealId = `deal_${Date.now()}`;
      const newDeal = { id: dealId, description, amountSOL: amount, state: "Locked", riskScore: 0, role: "buyer", counterparty: sellerAddress.slice(0, 8) + "..." };
      Alert.alert("✅ Deal Created!", `Funds locked in Solana escrow.\nDeal ID: ${dealId}`, [
        { text: "Open Deal", onPress: () => router.replace({ pathname: "/deal/[id]", params: { id: dealId, deal: JSON.stringify(newDeal) } }) },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const sol = parseFloat(amountSOL) || 0;

  return (
    <ScrollView style={s.container} contentContainerStyle={s.content}>
      <Text style={s.title}>Create Escrow Deal</Text>
      <Text style={s.sub}>Funds lock on Solana. Released only when you confirm delivery.</Text>

      <Text style={s.label}>What are you buying?</Text>
      <TextInput style={s.input} value={description} onChangeText={setDescription} placeholder="e.g. MacBook Pro 2023, 16-inch" placeholderTextColor="#475569" maxLength={128} />

      <Text style={s.label}>Amount (SOL)</Text>
      <TextInput style={s.input} value={amountSOL} onChangeText={setAmountSOL} placeholder="e.g. 1.5" placeholderTextColor="#475569" keyboardType="decimal-pad" />
      {sol > 0 && <Text style={s.hint}>≈ ${(sol * 145).toFixed(2)} USD</Text>}

      <Text style={s.label}>Seller Wallet Address</Text>
      <TextInput style={s.input} value={sellerAddress} onChangeText={setSellerAddress} placeholder="Solana wallet address (base58)" placeholderTextColor="#475569" autoCapitalize="none" />

      <View style={s.infoBox}>
        <Text style={s.infoTitle}>🛡️ TrustPay AI protects you:</Text>
        <Text style={s.infoText}>
          🔒 Funds locked in Solana smart contract{"\n"}
          ⚡ AI fraud scores via x402 micropayments{"\n"}
          🔊 ElevenLabs voice before every payment{"\n"}
          ⚠️ Deal auto-pauses if scam risk detected
        </Text>
      </View>

      <TouchableOpacity style={[s.createBtn, loading && { opacity: 0.6 }]} onPress={handleCreate} disabled={loading}>
        {loading ? <ActivityIndicator color="#fff" /> : <Text style={s.createBtnText}>🔒 Lock Funds & Create Deal</Text>}
      </TouchableOpacity>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#0f172a" },
  content: { padding: 20, paddingBottom: 40 },
  title: { fontSize: 22, fontWeight: "bold", color: "#f8fafc", marginBottom: 4 },
  sub: { fontSize: 13, color: "#64748b", marginBottom: 22, lineHeight: 19 },
  label: { fontSize: 13, color: "#94a3b8", fontWeight: "600", marginTop: 14, marginBottom: 6 },
  input: { backgroundColor: "#1e293b", borderRadius: 10, borderWidth: 1, borderColor: "#334155", paddingHorizontal: 13, paddingVertical: 11, color: "#f1f5f9", fontSize: 14 },
  hint: { fontSize: 11, color: "#64748b", marginTop: 4 },
  infoBox: { backgroundColor: "#0c1628", borderRadius: 12, padding: 14, marginTop: 20, borderWidth: 1, borderColor: "#1e3a5f" },
  infoTitle: { fontSize: 13, fontWeight: "bold", color: "#93c5fd", marginBottom: 7 },
  infoText: { fontSize: 12, color: "#475569", lineHeight: 21 },
  createBtn: { backgroundColor: "#22c55e", borderRadius: 13, paddingVertical: 15, alignItems: "center", marginTop: 22 },
  createBtnText: { color: "#fff", fontWeight: "bold", fontSize: 15 },
});
