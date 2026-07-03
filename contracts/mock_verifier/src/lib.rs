#![no_std]

use soroban_sdk::{contract, contractimpl, contracttype, Bytes, BytesN, Env, Symbol};

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct PublicInputs {
    pub schema_version: u32,
    pub action_kind: Symbol,
    pub policy_hash: BytesN<32>,
    pub kyc_root: BytesN<32>,
    pub audit_commitment: BytesN<32>,
    pub user_nullifier: BytesN<32>,
    pub position_commitment: BytesN<32>,
    pub risk_band: u32,
    pub valid_until: u64,
}

#[contract]
pub struct MockVerifierContract;

#[contractimpl]
impl MockVerifierContract {
    pub fn verify(_env: Env, proof: Bytes, public_inputs: PublicInputs) -> bool {
        proof.len() > 0
            && public_inputs.schema_version > 0
            && public_inputs.risk_band <= 3
            && public_inputs.valid_until > 0
    }
}

