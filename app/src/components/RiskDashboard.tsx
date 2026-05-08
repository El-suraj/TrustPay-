/**
 * TrustPay AI — Risk Dashboard Component
 * Shows risk score, flags, explanation, and voice button.
 */

import React from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
} from "react-native";
import { RiskScore } from "../services/api";
import { RISK_COLORS, RISK_LABELS } from "../utils/config";

interface Props {
  risk: RiskScore;
  amountSOL: number;
  onAnnounce: () => void;
  voiceLoading: boolean;
}

const RECOMMENDATION_COPY = {
  release: { icon: "✅", text: "Safe to release funds", bg: "#14532d" },
  monitor: { icon: "👁", text: "Monitor — proceed with caution", bg: "#713f12" },
  pause: { icon: "⏸️", text: "Pause deal — high risk detected", bg: "#7c2d12" },
  cancel: { icon: "🚨", text: "Cancel deal — critical fraud risk", bg: "#450a0a" },
};

export function RiskDashboard({ risk, amountSOL, onAnnounce, voiceLoading }: Props) {
  const color = RISK_COLORS[risk.level];
  const rec = RECOMMENDATION_COPY[risk.recommendation];

  return (
    <View style={styles.container}>
      {/* Score + Gauge */}
      <View style={styles.topRow}>
        <View style={styles.scoreBox}>
          <Text style={[styles.scoreNumber, { color }]}>{risk.score}</Text>
          <Text style={styles.scoreMax}>/100</Text>
        </View>
        <View style={styles.scoreDetails}>
          <Text style={[styles.riskLevel, { color }]}>
            {RISK_LABELS[risk.level]}
          </Text>
          <View style={styles.barBg}>
            <View
              style={[
                styles.barFill,
                {
                  width: `${risk.score}%` as any,
                  backgroundColor: color,
                },
              ]}
            />
          </View>
          <Text style={styles.explanation} numberOfLines={2}>
            {risk.explanation}
          </Text>
        </View>

        {/* Voice button */}
        <TouchableOpacity
          style={styles.voiceBtn}
          onPress={onAnnounce}
          disabled={voiceLoading}
        >
          {voiceLoading ? (
            <ActivityIndicator size="small" color="#6366f1" />
          ) : (
            <Text style={styles.voiceBtnIcon}>🔊</Text>
          )}
        </TouchableOpacity>
      </View>

      {/* Recommendation Banner */}
      <View style={[styles.recBanner, { backgroundColor: rec.bg }]}>
        <Text style={styles.recText}>
          {rec.icon}  {rec.text}
        </Text>
      </View>

      {/* Flags */}
      {risk.flags.length > 0 && (
        <View style={styles.flagsRow}>
          {risk.flags.slice(0, 4).map((flag, i) => (
            <View key={i} style={styles.flagBadge}>
              <Text style={styles.flagText}>{flag.replace(/_/g, " ")}</Text>
            </View>
          ))}
        </View>
      )}

      {/* Metrics Grid */}
      <View style={styles.metricsRow}>
        <MetricCell label="Deal Amount" value={`${amountSOL.toFixed(3)} SOL`} />
        <MetricCell label="Risk Score" value={`${risk.score}/100`} color={color} />
        <MetricCell label="Flags" value={`${risk.flags.length}`} color={risk.flags.length > 0 ? "#ef4444" : "#22c55e"} />
        <MetricCell
          label="Decision"
          value={risk.recommendation.toUpperCase()}
          color={
            risk.recommendation === "release"
              ? "#22c55e"
              : risk.recommendation === "monitor"
              ? "#f59e0b"
              : "#ef4444"
          }
        />
      </View>
    </View>
  );
}

function MetricCell({
  label,
  value,
  color,
}: {
  label: string;
  value: string;
  color?: string;
}) {
  return (
    <View style={styles.metricCell}>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text style={[styles.metricValue, color ? { color } : {}]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: "#1e293b",
    margin: 12,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: "#334155",
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 10,
    gap: 12,
  },
  scoreBox: {
    flexDirection: "row",
    alignItems: "baseline",
  },
  scoreNumber: { fontSize: 36, fontWeight: "bold" },
  scoreMax: { fontSize: 14, color: "#64748b", marginLeft: 2 },
  scoreDetails: { flex: 1 },
  riskLevel: { fontSize: 13, fontWeight: "bold", marginBottom: 4 },
  barBg: {
    height: 6,
    backgroundColor: "#334155",
    borderRadius: 3,
    marginBottom: 6,
  },
  barFill: { height: 6, borderRadius: 3 },
  explanation: { fontSize: 11, color: "#94a3b8", lineHeight: 15 },
  voiceBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#0f172a",
    borderWidth: 1,
    borderColor: "#6366f1",
    alignItems: "center",
    justifyContent: "center",
  },
  voiceBtnIcon: { fontSize: 18 },
  recBanner: {
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
    marginBottom: 10,
  },
  recText: { color: "#fff", fontWeight: "600", fontSize: 13 },
  flagsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginBottom: 10,
  },
  flagBadge: {
    backgroundColor: "#450a0a",
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  flagText: { fontSize: 10, color: "#fca5a5" },
  metricsRow: {
    flexDirection: "row",
    borderTopWidth: 1,
    borderTopColor: "#334155",
    paddingTop: 10,
  },
  metricCell: { flex: 1, alignItems: "center" },
  metricLabel: { fontSize: 10, color: "#64748b", marginBottom: 3 },
  metricValue: { fontSize: 12, fontWeight: "bold", color: "#f1f5f9" },
});
