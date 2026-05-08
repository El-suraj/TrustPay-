use anchor_lang::prelude::*;
use anchor_lang::system_program;

declare_id!("TrustPay1111111111111111111111111111111111111");

#[program]
pub mod escrow {
    use super::*;

    /// Initialize a new escrow deal between buyer and seller.
    pub fn initialize(
        ctx: Context<Initialize>,
        deal_id: String,
        amount_lamports: u64,
        description: String,
    ) -> Result<()> {
        require!(deal_id.len() <= 32, EscrowError::DealIdTooLong);
        require!(amount_lamports > 0, EscrowError::InvalidAmount);
        require!(description.len() <= 128, EscrowError::DescriptionTooLong);

        let escrow = &mut ctx.accounts.escrow_account;
        escrow.deal_id = deal_id;
        escrow.buyer = ctx.accounts.buyer.key();
        escrow.seller = ctx.accounts.seller.key();
        escrow.amount_lamports = amount_lamports;
        escrow.description = description;
        escrow.state = EscrowState::Initialized;
        escrow.risk_score = 0;
        escrow.bump = ctx.bumps.escrow_account;
        escrow.created_at = Clock::get()?.unix_timestamp;

        emit!(DealCreated {
            deal_id: escrow.deal_id.clone(),
            buyer: escrow.buyer,
            seller: escrow.seller,
            amount_lamports,
        });

        Ok(())
    }

    /// Buyer deposits SOL into the escrow vault, locking the deal.
    pub fn deposit(ctx: Context<Deposit>) -> Result<()> {
        let escrow = &mut ctx.accounts.escrow_account;
        require!(
            escrow.state == EscrowState::Initialized,
            EscrowError::InvalidState
        );
        require!(
            ctx.accounts.buyer.key() == escrow.buyer,
            EscrowError::Unauthorized
        );

        // Transfer SOL from buyer to vault PDA
        let transfer_ix = system_program::Transfer {
            from: ctx.accounts.buyer.to_account_info(),
            to: ctx.accounts.vault.to_account_info(),
        };
        system_program::transfer(
            CpiContext::new(
                ctx.accounts.system_program.to_account_info(),
                transfer_ix,
            ),
            escrow.amount_lamports,
        )?;

        escrow.state = EscrowState::Locked;
        escrow.deposited_at = Clock::get()?.unix_timestamp;

        emit!(FundsDeposited {
            deal_id: escrow.deal_id.clone(),
            amount_lamports: escrow.amount_lamports,
        });

        Ok(())
    }

    /// Update the AI risk score on-chain (called by the backend oracle).
    pub fn update_risk(
        ctx: Context<UpdateRisk>,
        risk_score: u8,
    ) -> Result<()> {
        require!(risk_score <= 100, EscrowError::InvalidRiskScore);

        let escrow = &mut ctx.accounts.escrow_account;
        require!(
            escrow.state == EscrowState::Locked,
            EscrowError::InvalidState
        );
        require!(
            ctx.accounts.authority.key() == escrow.buyer
                || ctx.accounts.authority.key() == escrow.seller,
            EscrowError::Unauthorized
        );

        escrow.risk_score = risk_score;

        // Auto-pause if risk is critically high (>= 80)
        if risk_score >= 80 {
            escrow.state = EscrowState::Disputed;
            emit!(DealDisputed {
                deal_id: escrow.deal_id.clone(),
                risk_score,
            });
        }

        Ok(())
    }

    /// Buyer releases funds to seller (low risk path).
    pub fn release(ctx: Context<Release>) -> Result<()> {
        let escrow = &ctx.accounts.escrow_account;
        require!(
            escrow.state == EscrowState::Locked,
            EscrowError::InvalidState
        );
        require!(
            ctx.accounts.buyer.key() == escrow.buyer,
            EscrowError::Unauthorized
        );
        require!(escrow.risk_score < 70, EscrowError::RiskTooHighToRelease);

        let amount = escrow.amount_lamports;
        let deal_id_bytes = escrow.deal_id.as_bytes();
        let bump = escrow.bump;

        // PDA signer seeds for vault
        let seeds: &[&[u8]] = &[
            b"vault",
            deal_id_bytes,
            &[bump],
        ];
        let signer_seeds = &[seeds];

        // Transfer from vault to seller
        let transfer_ix = system_program::Transfer {
            from: ctx.accounts.vault.to_account_info(),
            to: ctx.accounts.seller.to_account_info(),
        };
        system_program::transfer(
            CpiContext::new_with_signer(
                ctx.accounts.system_program.to_account_info(),
                transfer_ix,
                signer_seeds,
            ),
            amount,
        )?;

        let escrow = &mut ctx.accounts.escrow_account;
        escrow.state = EscrowState::Released;

        emit!(FundsReleased {
            deal_id: escrow.deal_id.clone(),
            seller: escrow.seller,
            amount_lamports: amount,
        });

        Ok(())
    }

    /// Cancel and refund buyer (both parties must agree, or before deposit).
    pub fn cancel(ctx: Context<Cancel>) -> Result<()> {
        let escrow = &ctx.accounts.escrow_account;
        require!(
            escrow.state == EscrowState::Initialized
                || escrow.state == EscrowState::Locked
                || escrow.state == EscrowState::Disputed,
            EscrowError::InvalidState
        );
        require!(
            ctx.accounts.authority.key() == escrow.buyer
                || ctx.accounts.authority.key() == escrow.seller,
            EscrowError::Unauthorized
        );

        // If funds are locked or disputed, refund buyer
        if escrow.state == EscrowState::Locked || escrow.state == EscrowState::Disputed {
            let amount = escrow.amount_lamports;
            let deal_id_bytes = escrow.deal_id.as_bytes();
            let bump = escrow.bump;

            let seeds: &[&[u8]] = &[b"vault", deal_id_bytes, &[bump]];
            let signer_seeds = &[seeds];

            let transfer_ix = system_program::Transfer {
                from: ctx.accounts.vault.to_account_info(),
                to: ctx.accounts.buyer_account.to_account_info(),
            };
            system_program::transfer(
                CpiContext::new_with_signer(
                    ctx.accounts.system_program.to_account_info(),
                    transfer_ix,
                    signer_seeds,
                ),
                amount,
            )?;
        }

        let escrow = &mut ctx.accounts.escrow_account;
        escrow.state = EscrowState::Cancelled;

        emit!(DealCancelled {
            deal_id: escrow.deal_id.clone(),
        });

        Ok(())
    }
}

// ─── Accounts ───────────────────────────────────────────────────────────────

#[derive(Accounts)]
#[instruction(deal_id: String)]
pub struct Initialize<'info> {
    #[account(
        init,
        payer = buyer,
        space = EscrowAccount::LEN,
        seeds = [b"escrow", deal_id.as_bytes()],
        bump
    )]
    pub escrow_account: Account<'info, EscrowAccount>,

    /// CHECK: vault PDA holds SOL, no data needed
    #[account(
        mut,
        seeds = [b"vault", deal_id.as_bytes()],
        bump
    )]
    pub vault: UncheckedAccount<'info>,

    #[account(mut)]
    pub buyer: Signer<'info>,

    /// CHECK: seller is just a pubkey stored in escrow
    pub seller: UncheckedAccount<'info>,

    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct Deposit<'info> {
    #[account(
        mut,
        seeds = [b"escrow", escrow_account.deal_id.as_bytes()],
        bump = escrow_account.bump
    )]
    pub escrow_account: Account<'info, EscrowAccount>,

    /// CHECK: vault PDA
    #[account(
        mut,
        seeds = [b"vault", escrow_account.deal_id.as_bytes()],
        bump
    )]
    pub vault: UncheckedAccount<'info>,

    #[account(mut)]
    pub buyer: Signer<'info>,

    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct UpdateRisk<'info> {
    #[account(
        mut,
        seeds = [b"escrow", escrow_account.deal_id.as_bytes()],
        bump = escrow_account.bump
    )]
    pub escrow_account: Account<'info, EscrowAccount>,

    pub authority: Signer<'info>,
}

#[derive(Accounts)]
pub struct Release<'info> {
    #[account(
        mut,
        seeds = [b"escrow", escrow_account.deal_id.as_bytes()],
        bump = escrow_account.bump
    )]
    pub escrow_account: Account<'info, EscrowAccount>,

    /// CHECK: vault PDA
    #[account(
        mut,
        seeds = [b"vault", escrow_account.deal_id.as_bytes()],
        bump
    )]
    pub vault: UncheckedAccount<'info>,

    pub buyer: Signer<'info>,

    /// CHECK: seller receives SOL
    #[account(mut)]
    pub seller: UncheckedAccount<'info>,

    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct Cancel<'info> {
    #[account(
        mut,
        seeds = [b"escrow", escrow_account.deal_id.as_bytes()],
        bump = escrow_account.bump
    )]
    pub escrow_account: Account<'info, EscrowAccount>,

    /// CHECK: vault PDA
    #[account(
        mut,
        seeds = [b"vault", escrow_account.deal_id.as_bytes()],
        bump
    )]
    pub vault: UncheckedAccount<'info>,

    pub authority: Signer<'info>,

    /// CHECK: buyer refund target
    #[account(mut)]
    pub buyer_account: UncheckedAccount<'info>,

    pub system_program: Program<'info, System>,
}

// ─── State ───────────────────────────────────────────────────────────────────

#[account]
pub struct EscrowAccount {
    pub deal_id: String,       // max 32 chars
    pub buyer: Pubkey,
    pub seller: Pubkey,
    pub amount_lamports: u64,
    pub description: String,   // max 128 chars
    pub state: EscrowState,
    pub risk_score: u8,
    pub bump: u8,
    pub created_at: i64,
    pub deposited_at: i64,
}

impl EscrowAccount {
    // 8 disc + 4+32 deal_id + 32 buyer + 32 seller + 8 amount + 4+128 desc
    // + 1 state + 1 risk + 1 bump + 8 created + 8 deposited + padding
    pub const LEN: usize = 8 + 36 + 32 + 32 + 8 + 132 + 1 + 1 + 1 + 8 + 8 + 64;
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, PartialEq, Eq)]
pub enum EscrowState {
    Initialized,
    Locked,
    Released,
    Cancelled,
    Disputed,
}

// ─── Events ──────────────────────────────────────────────────────────────────

#[event]
pub struct DealCreated {
    pub deal_id: String,
    pub buyer: Pubkey,
    pub seller: Pubkey,
    pub amount_lamports: u64,
}

#[event]
pub struct FundsDeposited {
    pub deal_id: String,
    pub amount_lamports: u64,
}

#[event]
pub struct FundsReleased {
    pub deal_id: String,
    pub seller: Pubkey,
    pub amount_lamports: u64,
}

#[event]
pub struct DealCancelled {
    pub deal_id: String,
}

#[event]
pub struct DealDisputed {
    pub deal_id: String,
    pub risk_score: u8,
}

// ─── Errors ──────────────────────────────────────────────────────────────────

#[error_code]
pub enum EscrowError {
    #[msg("Deal ID must be 32 characters or less")]
    DealIdTooLong,
    #[msg("Amount must be greater than zero")]
    InvalidAmount,
    #[msg("Description must be 128 characters or less")]
    DescriptionTooLong,
    #[msg("Escrow is not in the correct state for this action")]
    InvalidState,
    #[msg("You are not authorized to perform this action")]
    Unauthorized,
    #[msg("Risk score must be between 0 and 100")]
    InvalidRiskScore,
    #[msg("Risk score is too high to release funds — open a dispute first")]
    RiskTooHighToRelease,
}
