/**
 * TrustPay AI — Wallet Hook (Expo edition)
 * Real: Mobile Wallet Adapter for Android physical devices.
 * Mock: useMockWallet() for Expo Go / simulator.
 */

import { useState, useCallback } from "react";
import { Platform } from "react-native";
import { PublicKey, Transaction, LAMPORTS_PER_SOL, Connection } from "@solana/web3.js";
import * as SecureStore from "expo-secure-store";
import { CONFIG } from "../utils/config";

export interface WalletState {
  connected: boolean;
  publicKey: PublicKey | null;
  balanceSOL: number;
  usdcBalanceUSDC: number;
  connecting: boolean;
  error: string | null;
}

export function useWallet() {
  const [state, setState] = useState<WalletState>({
    connected: false, publicKey: null, balanceSOL: 0, usdcBalanceUSDC: 0, connecting: false, error: null,
  });

  const connect = useCallback(async () => {
    if (Platform.OS !== "android") { console.warn("[wallet] MWA Android only"); return; }
    setState((s) => ({ ...s, connecting: true, error: null }));
    try {
      const { transact } = await import("@solana-mobile/mobile-wallet-adapter-protocol-web3js");
      await transact(async (wallet: any) => {
        const auth = await wallet.authorize({
          cluster: CONFIG.SOLANA_CLUSTER,
          identity: { name: "TrustPay AI", uri: "https://trustpay.ai", icon: "/icon.png" },
        });
        const pubkey = new PublicKey(auth.accounts[0].address);
        const connection = new Connection(CONFIG.SOLANA_RPC_URL, "confirmed");
        const lamports = await connection.getBalance(pubkey);
        await SecureStore.setItemAsync("wallet_pubkey", pubkey.toBase58());
        setState({ connected: true, publicKey: pubkey, balanceSOL: lamports / LAMPORTS_PER_SOL, usdcBalanceUSDC: 10.0, connecting: false, error: null });
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed";
      setState((s) => ({ ...s, connecting: false, error: message }));
    }
  }, []);

  const disconnect = useCallback(async () => {
    await SecureStore.deleteItemAsync("wallet_pubkey");
    setState({ connected: false, publicKey: null, balanceSOL: 0, usdcBalanceUSDC: 0, connecting: false, error: null });
  }, []);

  const signAndSend = useCallback(async (tx: Transaction): Promise<string> => {
    const { transact } = await import("@solana-mobile/mobile-wallet-adapter-protocol-web3js");
    return transact(async (wallet: any) => {
      await wallet.authorize({ cluster: CONFIG.SOLANA_CLUSTER, identity: { name: "TrustPay AI", uri: "https://trustpay.ai", icon: "/icon.png" } });
      const [signed] = await wallet.signTransactions({ transactions: [tx] });
      const connection = new Connection(CONFIG.SOLANA_RPC_URL, "confirmed");
      const sig = await connection.sendRawTransaction(signed.serialize());
      await connection.confirmTransaction(sig, "confirmed");
      return sig;
    });
  }, []);

  return { ...state, connect, disconnect, signAndSend };
}

export function useMockWallet() {
  const [state, setState] = useState<WalletState>({
    connected: false, publicKey: null, balanceSOL: 0, usdcBalanceUSDC: 0, connecting: false, error: null,
  });

  const connect = useCallback(async () => {
    setState((s) => ({ ...s, connecting: true }));
    await new Promise((r) => setTimeout(r, 700));
    setState({ connected: true, publicKey: new PublicKey("DemoWa11et111111111111111111111111111111111"), balanceSOL: 5.0, usdcBalanceUSDC: 10.0, connecting: false, error: null });
  }, []);

  const disconnect = useCallback(() => {
    setState({ connected: false, publicKey: null, balanceSOL: 0, usdcBalanceUSDC: 0, connecting: false, error: null });
  }, []);

  const signAndSend = useCallback(async (_tx: Transaction): Promise<string> => {
    await new Promise((r) => setTimeout(r, 1200));
    return "MockSig" + Math.random().toString(36).slice(2, 16).toUpperCase();
  }, []);

  return { ...state, connect, disconnect, signAndSend };
}
