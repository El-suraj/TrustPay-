/**
 * TrustPay AI — New Deal Screen
 */

import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Alert,
  ActivityIndicator,
} from "react-native";
import { useMockWallet } from "../hooks/useWallet";
import { LAMPORTS_PER_SOL } from "@solana/web3.js";

export function NewDealScreen({ navigation }: { navigation: any }) {
  const wallet = useMockWallet();
  const [description, setDescription] = useState("");
  const [amountSOL, setAmountSOL] = useState("");
  const [sellerAddress, setSellerAddress] = useState("");
  const [loading, setLoading] = useState(false);

  const handleCreate = async () => {
    if (!description.trim() || !amountSOL || !sellerAddress.trim()) {
      Alert.alert("Missing Fields", "Please fill in all fields.");
      return;
    }

    const amount = parseFloat(amountSOL);
    if (isNaN(amount) || amount <= 0) {
      Alert.alert("Invalid Amount", "Please enter a valid SOL amount.");
      return;
    }

    setLoading(true);

    try {
      // In production: call buildInitializeTx → signAndSendTransaction
      await new Promise((r) => setTimeout(r, 1500)); // simulate tx

      const dealId = `deal_${Date.now()}`;
      Alert.alert(
        "✅ Deal Created!",
        `Deal ID: ${dealId}\nFunds locked in Solana escrow.\nNow chat with your seller to verify the deal.`,
        [
          {
            text: "View Deal",
            onPress: () =>
              navigation.navigate("Deal", {
                deal: {
                  id: dealId,
                  description,
                  amountSOL: amount,
                  state: "Locked",
                  riskScore: 0,
                  role: "buyer",
                  counterparty: sellerAddress.slice(0, 8) + "...",
                  createdAt: Date.now(),
                },
              }),
          },
        ]
      );
    } catch (err) {
      Alert.alert("Error", "Failed to create deal. Check your connection.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Create Escrow Deal</Text>
      <Text style={styles.subtitle}>
        Funds will be locked on Solana and only released when you confirm delivery.
      </Text>

      <View style={styles.form}>
        <Label>What are you buying?</Label>
        <TextInput
          style={styles.input}
          value={description}
          onChangeText={setDescription}
          placeholder="e.g. MacBook Pro 2023, 16-inch"
          placeholderTextColor="#475569"
          maxLength={128}
        />

        <Label>Amount (SOL)</Label>
        <TextInput
          style={styles.input}
          value={amountSOL}
          onChangeText={setAmountSOL}
          placeholder="e.g. 1.5"
          placeholderTextColor="#475569"
          keyboardType="decimal-pad"
        />
        {amountSOL ? (
          <Text style={styles.usdHint}>
            ≈ ${(parseFloat(amountSOL || "0") * 145).toFixed(2)} USD
          </Text>
        ) : null}

        <Label>Seller Wallet Address</Label>
        <TextInput
          style={styles.input}
          value={sellerAddress}
          onChangeText={setSellerAddress}
          placeholder="Solana wallet address (base58)"
          placeholderTextColor="#475569"
          autoCapitalize="none"
        />

        <View style={styles.infoBox}>
          <Text style={styles.infoTitle}>How TrustPay AI protects you:</Text>
          <Text style={styles.infoText}>
            🔒 Funds locked in Solana smart contract{"\n"}
            🤖 AI monitors every chat message for fraud{"\n"}
            🔊 Voice confirmation before any payment{"\n"}
            ⚠️ Deal auto-pauses if scam risk detected
          </Text>
        </View>

        <TouchableOpacity
          style={[styles.createBtn, loading && styles.createBtnDisabled]}
          onPress={handleCreate}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.createBtnText}>🔒 Lock Funds & Create Deal</Text>
          )}
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

function Label({ children }: { children: string }) {
  return <Text style={styles.label}>{children}</Text>;
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#0f172a" },
  content: { padding: 20, paddingBottom: 40 },
  title: { fontSize: 24, fontWeight: "bold", color: "#f8fafc", marginBottom: 6 },
  subtitle: { fontSize: 13, color: "#64748b", marginBottom: 24, lineHeight: 19 },
  form: { gap: 4 },
  label: {
    fontSize: 13,
    color: "#94a3b8",
    fontWeight: "600",
    marginTop: 16,
    marginBottom: 6,
  },
  input: {
    backgroundColor: "#1e293b",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#334155",
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: "#f1f5f9",
    fontSize: 14,
  },
  usdHint: { fontSize: 11, color: "#64748b", marginTop: 4 },
  infoBox: {
    backgroundColor: "#0c1628",
    borderRadius: 12,
    padding: 16,
    marginTop: 20,
    borderWidth: 1,
    borderColor: "#1e3a5f",
  },
  infoTitle: {
    fontSize: 13,
    fontWeight: "bold",
    color: "#93c5fd",
    marginBottom: 8,
  },
  infoText: { fontSize: 13, color: "#475569", lineHeight: 22 },
  createBtn: {
    backgroundColor: "#22c55e",
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: "center",
    marginTop: 24,
  },
  createBtnDisabled: { opacity: 0.6 },
  createBtnText: { color: "#fff", fontWeight: "bold", fontSize: 16 },
});
