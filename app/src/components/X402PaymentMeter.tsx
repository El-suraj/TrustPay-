/**
 * TrustPay AI — x402 Payment Meter
 * Shows the user their micropayment spend in real time.
 * Appears as a compact bar at the top of the Deal and Demo screens.
 */

import React, { useEffect, useState } from "react";
import { View, Text, StyleSheet, Animated } from "react-native";
import { x402Tracker, X402Stats } from "../services/x402Client";
import { CONFIG } from "../utils/config";

interface Props {
  usdcBalance: number;
  refreshTrigger?: number; // increment to force refresh
}

export function X402PaymentMeter({ usdcBalance, refreshTrigger = 0 }: Props) {
  const [stats, setStats] = useState<X402Stats>(x402Tracker.get());
  const [flashAnim] = useState(new Animated.Value(1));

  useEffect(() => {
    const updated = x402Tracker.get();
    setStats(updated);

    // Flash the meter when a payment happens
    Animated.sequence([
      Animated.timing(flashAnim, { toValue: 0.3, duration: 120, useNativeDriver: true }),
      Animated.timing(flashAnim, { toValue: 1, duration: 300, useNativeDriver: true }),
    ]).start();
  }, [refreshTrigger]);

  const remaining = Math.max(0, usdcBalance - stats.totalSpentUSDC);
  const spentDisplay = stats.totalSpentUSDC.toFixed(4);
  const remainDisplay = remaining.toFixed(4);

  return (
    <Animated.View style={[styles.container, { opacity: flashAnim }]}>
      {/* Left: protocol badge */}
      <View style={styles.badge}>
        <Text style={styles.badgeText}>x402</Text>
      </View>

      {/* Center: call counts */}
      <View style={styles.callsRow}>
        <CallPill
          icon="🤖"
          count={stats.scoreCallCount}
          price={CONFIG.X402.PRICE_DISPLAY.score}
          label="scores"
        />
        <CallPill
          icon="🔊"
          count={stats.voiceCallCount}
          price={CONFIG.X402.PRICE_DISPLAY.voice}
          label="voice"
        />
      </View>

      {/* Right: spend */}
      <View style={styles.spendBox}>
        <Text style={styles.spentLabel}>spent</Text>
        <Text style={styles.spentAmount}>${spentDisplay}</Text>
      </View>
    </Animated.View>
  );
}

function CallPill({
  icon, count, price, label,
}: {
  icon: string; count: number; price: string; label: string;
}) {
  return (
    <View style={styles.pill}>
      <Text style={styles.pillIcon}>{icon}</Text>
      <Text style={styles.pillCount}>{count}×</Text>
      <Text style={styles.pillPrice}>{price}</Text>
    </View>
  );
}

/**
 * X402PaymentToast — shown briefly when a payment is made
 */
export function X402PaymentToast({
  visible,
  priceDisplay,
  endpoint,
}: {
  visible: boolean;
  priceDisplay: string;
  endpoint: string;
}) {
  const [opacity] = useState(new Animated.Value(0));

  useEffect(() => {
    if (visible) {
      Animated.sequence([
        Animated.timing(opacity, { toValue: 1, duration: 200, useNativeDriver: true }),
        Animated.delay(1800),
        Animated.timing(opacity, { toValue: 0, duration: 400, useNativeDriver: true }),
      ]).start();
    }
  }, [visible]);

  return (
    <Animated.View style={[styles.toast, { opacity }]}>
      <Text style={styles.toastText}>
        ⚡ x402 · {priceDisplay} USDC → {endpoint}
      </Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#0c1628",
    borderBottomWidth: 1,
    borderBottomColor: "#1e3a5f",
    paddingHorizontal: 12,
    paddingVertical: 7,
    gap: 10,
  },
  badge: {
    backgroundColor: "#312e81",
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: "#6366f1",
  },
  badgeText: { color: "#c7d2fe", fontWeight: "bold", fontSize: 11, fontFamily: "monospace" },
  callsRow: { flex: 1, flexDirection: "row", gap: 8 },
  pill: { flexDirection: "row", alignItems: "center", gap: 3 },
  pillIcon: { fontSize: 11 },
  pillCount: { fontSize: 11, color: "#94a3b8", fontWeight: "600" },
  pillPrice: { fontSize: 10, color: "#475569" },
  spendBox: { alignItems: "flex-end" },
  spentLabel: { fontSize: 9, color: "#475569" },
  spentAmount: { fontSize: 13, color: "#22d3ee", fontWeight: "bold", fontFamily: "monospace" },
  toast: {
    position: "absolute",
    bottom: 80,
    alignSelf: "center",
    backgroundColor: "#1e293b",
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: "#6366f1",
    zIndex: 999,
  },
  toastText: { color: "#c7d2fe", fontSize: 13, fontWeight: "600" },
});
