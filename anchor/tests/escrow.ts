import * as anchor from "@coral-xyz/anchor";
import { Program, BN } from "@coral-xyz/anchor";
import { Escrow } from "../target/types/escrow";
import { PublicKey, Keypair, LAMPORTS_PER_SOL } from "@solana/web3.js";
import { assert } from "chai";

describe("TrustPay AI Escrow", () => {
  const provider = anchor.AnchorProvider.env();
  anchor.setProvider(provider);
  const program = anchor.workspace.Escrow as Program<Escrow>;

  const buyer = provider.wallet as anchor.Wallet;
  const seller = Keypair.generate();

  const DEAL_ID = "deal_test_001";
  const AMOUNT = new BN(0.1 * LAMPORTS_PER_SOL);

  let escrowPDA: PublicKey;
  let vaultPDA: PublicKey;

  before(async () => {
    [escrowPDA] = PublicKey.findProgramAddressSync(
      [Buffer.from("escrow"), Buffer.from(DEAL_ID)],
      program.programId
    );
    [vaultPDA] = PublicKey.findProgramAddressSync(
      [Buffer.from("vault"), Buffer.from(DEAL_ID)],
      program.programId
    );

    // Fund seller for rent
    const sig = await provider.connection.requestAirdrop(
      seller.publicKey,
      0.1 * LAMPORTS_PER_SOL
    );
    await provider.connection.confirmTransaction(sig);
  });

  it("✅ Initializes escrow deal", async () => {
    await program.methods
      .initialize(DEAL_ID, AMOUNT, "MacBook Pro 2023 - 16 inch")
      .accounts({
        escrowAccount: escrowPDA,
        vault: vaultPDA,
        buyer: buyer.publicKey,
        seller: seller.publicKey,
        systemProgram: anchor.web3.SystemProgram.programId,
      })
      .rpc();

    const escrow = await program.account.escrowAccount.fetch(escrowPDA);
    assert.equal(escrow.dealId, DEAL_ID);
    assert.equal(escrow.buyer.toBase58(), buyer.publicKey.toBase58());
    assert.equal(escrow.state.initialized !== undefined, true);
    assert.equal(escrow.riskScore, 0);
    console.log("  Deal created:", escrow.dealId);
  });

  it("✅ Deposits funds into vault", async () => {
    const buyerBefore = await provider.connection.getBalance(buyer.publicKey);

    await program.methods
      .deposit()
      .accounts({
        escrowAccount: escrowPDA,
        vault: vaultPDA,
        buyer: buyer.publicKey,
        systemProgram: anchor.web3.SystemProgram.programId,
      })
      .rpc();

    const vaultBalance = await provider.connection.getBalance(vaultPDA);
    assert.isAtLeast(vaultBalance, AMOUNT.toNumber());

    const escrow = await program.account.escrowAccount.fetch(escrowPDA);
    assert.equal(escrow.state.locked !== undefined, true);
    console.log("  Vault balance:", vaultBalance / LAMPORTS_PER_SOL, "SOL");
  });

  it("✅ Updates risk score (low risk)", async () => {
    await program.methods
      .updateRisk(25)
      .accounts({
        escrowAccount: escrowPDA,
        authority: buyer.publicKey,
      })
      .rpc();

    const escrow = await program.account.escrowAccount.fetch(escrowPDA);
    assert.equal(escrow.riskScore, 25);
    console.log("  Risk score set to 25 (low risk)");
  });

  it("✅ Releases funds to seller (low risk path)", async () => {
    const sellerBefore = await provider.connection.getBalance(seller.publicKey);

    await program.methods
      .release()
      .accounts({
        escrowAccount: escrowPDA,
        vault: vaultPDA,
        buyer: buyer.publicKey,
        seller: seller.publicKey,
        systemProgram: anchor.web3.SystemProgram.programId,
      })
      .rpc();

    const sellerAfter = await provider.connection.getBalance(seller.publicKey);
    assert.isAbove(sellerAfter, sellerBefore);

    const escrow = await program.account.escrowAccount.fetch(escrowPDA);
    assert.equal(escrow.state.released !== undefined, true);
    console.log(
      "  Seller received:",
      (sellerAfter - sellerBefore) / LAMPORTS_PER_SOL,
      "SOL"
    );
  });

  it("✅ High risk score auto-triggers dispute", async () => {
    const dealId2 = "deal_test_002";
    const [escrow2PDA] = PublicKey.findProgramAddressSync(
      [Buffer.from("escrow"), Buffer.from(dealId2)],
      program.programId
    );
    const [vault2PDA] = PublicKey.findProgramAddressSync(
      [Buffer.from("vault"), Buffer.from(dealId2)],
      program.programId
    );

    await program.methods
      .initialize(dealId2, AMOUNT, "Suspicious fast money deal")
      .accounts({
        escrowAccount: escrow2PDA,
        vault: vault2PDA,
        buyer: buyer.publicKey,
        seller: seller.publicKey,
        systemProgram: anchor.web3.SystemProgram.programId,
      })
      .rpc();

    await program.methods
      .deposit()
      .accounts({
        escrowAccount: escrow2PDA,
        vault: vault2PDA,
        buyer: buyer.publicKey,
        systemProgram: anchor.web3.SystemProgram.programId,
      })
      .rpc();

    // High risk → should auto-dispute
    await program.methods
      .updateRisk(85)
      .accounts({
        escrowAccount: escrow2PDA,
        authority: buyer.publicKey,
      })
      .rpc();

    const escrow2 = await program.account.escrowAccount.fetch(escrow2PDA);
    assert.equal(escrow2.state.disputed !== undefined, true);
    console.log("  ⚠️  High risk score 85 → deal auto-paused to Disputed");
  });
});
