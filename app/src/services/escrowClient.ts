/**
 * TrustPay AI — Solana Escrow Client
 * Wraps Anchor program calls for use from React Native.
 * Uses @solana/web3.js with Mobile Wallet Adapter for signing.
 */

import {
  Connection,
  PublicKey,
  SystemProgram,
  Transaction,
  LAMPORTS_PER_SOL,
} from "@solana/web3.js";
import { CONFIG } from "../utils/config";

const PROGRAM_ID = new PublicKey(CONFIG.PROGRAM_ID);

export interface EscrowData {
  dealId: string;
  buyer: string;
  seller: string;
  amountLamports: number;
  amountSOL: number;
  description: string;
  state: string;
  riskScore: number;
  createdAt: number;
}

// ─── PDA Helpers ──────────────────────────────────────────────────────────────

export function getEscrowPDA(dealId: string): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [Buffer.from("escrow"), Buffer.from(dealId)],
    PROGRAM_ID
  );
}

export function getVaultPDA(dealId: string): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [Buffer.from("vault"), Buffer.from(dealId)],
    PROGRAM_ID
  );
}

// ─── Connection ───────────────────────────────────────────────────────────────

export function getConnection(): Connection {
  return new Connection(CONFIG.SOLANA_RPC_URL, "confirmed");
}

// ─── Account Fetching ─────────────────────────────────────────────────────────

export async function fetchEscrowAccount(
  dealId: string
): Promise<EscrowData | null> {
  try {
    const connection = getConnection();
    const [escrowPDA] = getEscrowPDA(dealId);
    const accountInfo = await connection.getAccountInfo(escrowPDA);

    if (!accountInfo) return null;

    // Minimal manual deserialization (without full Anchor IDL in RN)
    // In production, use the generated IDL client
    const data = accountInfo.data;
    let offset = 8; // skip discriminator

    const dealIdLen = data.readUInt32LE(offset);
    offset += 4;
    const dealIdStr = data.slice(offset, offset + dealIdLen).toString("utf8");
    offset += dealIdLen;

    const buyer = new PublicKey(data.slice(offset, offset + 32));
    offset += 32;
    const seller = new PublicKey(data.slice(offset, offset + 32));
    offset += 32;

    const amountLamports = Number(data.readBigUInt64LE(offset));
    offset += 8;

    const descLen = data.readUInt32LE(offset);
    offset += 4;
    const description = data.slice(offset, offset + descLen).toString("utf8");
    offset += descLen;

    const stateEnum = data.readUInt8(offset);
    offset += 1;
    const states = ["Initialized", "Locked", "Released", "Cancelled", "Disputed"];
    const state = states[stateEnum] ?? "Unknown";

    const riskScore = data.readUInt8(offset);

    return {
      dealId: dealIdStr,
      buyer: buyer.toBase58(),
      seller: seller.toBase58(),
      amountLamports,
      amountSOL: amountLamports / LAMPORTS_PER_SOL,
      description,
      state,
      riskScore,
      createdAt: Date.now(),
    };
  } catch (err) {
    console.error("[escrow] fetchEscrowAccount error:", err);
    return null;
  }
}

// ─── Transaction Builders (unsigned — signed by MWA) ─────────────────────────

export async function buildInitializeTx(
  buyerPubkey: PublicKey,
  sellerPubkey: PublicKey,
  dealId: string,
  amountLamports: number,
  description: string
): Promise<Transaction> {
  const connection = getConnection();
  const [escrowPDA] = getEscrowPDA(dealId);
  const [vaultPDA] = getVaultPDA(dealId);
  const { blockhash } = await connection.getLatestBlockhash();

  // NOTE: In production, use the generated Anchor IDL instruction builder.
  // For the hackathon demo, these are pre-built instruction calls.
  // The instruction data encodes: discriminator + deal_id + amount + description
  const ix = buildAnchorInstruction("initialize", [
    { string: dealId },
    { u64: amountLamports },
    { string: description },
  ]);

  const tx = new Transaction({
    recentBlockhash: blockhash,
    feePayer: buyerPubkey,
  }).add({
    keys: [
      { pubkey: escrowPDA, isSigner: false, isWritable: true },
      { pubkey: vaultPDA, isSigner: false, isWritable: true },
      { pubkey: buyerPubkey, isSigner: true, isWritable: true },
      { pubkey: sellerPubkey, isSigner: false, isWritable: false },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
    ],
    programId: PROGRAM_ID,
    data: ix,
  });

  return tx;
}

export async function buildDepositTx(
  buyerPubkey: PublicKey,
  dealId: string
): Promise<Transaction> {
  const connection = getConnection();
  const [escrowPDA] = getEscrowPDA(dealId);
  const [vaultPDA] = getVaultPDA(dealId);
  const { blockhash } = await connection.getLatestBlockhash();

  const ix = buildAnchorInstruction("deposit", []);

  const tx = new Transaction({
    recentBlockhash: blockhash,
    feePayer: buyerPubkey,
  }).add({
    keys: [
      { pubkey: escrowPDA, isSigner: false, isWritable: true },
      { pubkey: vaultPDA, isSigner: false, isWritable: true },
      { pubkey: buyerPubkey, isSigner: true, isWritable: true },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
    ],
    programId: PROGRAM_ID,
    data: ix,
  });

  return tx;
}

export async function buildReleaseTx(
  buyerPubkey: PublicKey,
  sellerPubkey: PublicKey,
  dealId: string
): Promise<Transaction> {
  const connection = getConnection();
  const [escrowPDA] = getEscrowPDA(dealId);
  const [vaultPDA] = getVaultPDA(dealId);
  const { blockhash } = await connection.getLatestBlockhash();

  const ix = buildAnchorInstruction("release", []);

  const tx = new Transaction({
    recentBlockhash: blockhash,
    feePayer: buyerPubkey,
  }).add({
    keys: [
      { pubkey: escrowPDA, isSigner: false, isWritable: true },
      { pubkey: vaultPDA, isSigner: false, isWritable: true },
      { pubkey: buyerPubkey, isSigner: true, isWritable: true },
      { pubkey: sellerPubkey, isSigner: false, isWritable: true },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
    ],
    programId: PROGRAM_ID,
    data: ix,
  });

  return tx;
}

// ─── Anchor Instruction Encoder (minimal) ─────────────────────────────────────

type FieldSpec =
  | { string: string }
  | { u64: number }
  | { u8: number };

function buildAnchorInstruction(
  ixName: string,
  fields: FieldSpec[]
): Buffer {
  // Anchor discriminator = first 8 bytes of sha256("global:<ix_name>")
  // For the demo we use placeholder bytes; replace with actual sha256 in production
  const DISCRIMINATORS: Record<string, number[]> = {
    initialize: [175, 175, 109, 31, 13, 152, 155, 237],
    deposit:    [242, 35, 198, 137, 82, 225, 242, 182],
    release:    [254, 197, 139, 197, 52, 63, 189, 248],
    cancel:     [232, 219, 223, 41, 219, 236, 220, 190],
    update_risk:[219, 236, 91, 179, 193, 109, 141, 160],
  };

  const disc = DISCRIMINATORS[ixName] ?? new Array(8).fill(0);
  const parts: Buffer[] = [Buffer.from(disc)];

  for (const field of fields) {
    if ("string" in field) {
      const strBuf = Buffer.from(field.string, "utf8");
      const lenBuf = Buffer.alloc(4);
      lenBuf.writeUInt32LE(strBuf.length, 0);
      parts.push(lenBuf, strBuf);
    } else if ("u64" in field) {
      const buf = Buffer.alloc(8);
      buf.writeBigUInt64LE(BigInt(field.u64), 0);
      parts.push(buf);
    } else if ("u8" in field) {
      parts.push(Buffer.from([field.u8]));
    }
  }

  return Buffer.concat(parts);
}
