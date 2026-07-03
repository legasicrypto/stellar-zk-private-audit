#![no_std]

use soroban_sdk::{
    contract, contractimpl, contracttype, symbol_short, Address, Bytes, BytesN, Env, IntoVal, Symbol,
};

const PRIVATE_AUDIT: Symbol = symbol_short!("PRV_AUD");
const LOAN_OPEN: Symbol = symbol_short!("LOANOPEN");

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

#[contracttype]
#[derive(Clone)]
enum DataKey {
    Admin,
    Verifier,
    UsedNullifier(BytesN<32>),
}

#[contract]
pub struct PrivateAuditContract;

#[contractimpl]
impl PrivateAuditContract {
    pub fn __constructor(env: Env, admin: Address, verifier: Address) {
        if env.storage().persistent().has(&DataKey::Admin) {
            panic!("already initialized");
        }
        env.storage().persistent().set(&DataKey::Admin, &admin);
        env.storage().persistent().set(&DataKey::Verifier, &verifier);
    }

    pub fn set_verifier(env: Env, verifier: Address) {
        Self::require_admin(&env);
        env.storage().persistent().set(&DataKey::Verifier, &verifier);
    }

    pub fn verifier(env: Env) -> Address {
        env.storage()
            .persistent()
            .get(&DataKey::Verifier)
            .unwrap_or_else(|| panic!("verifier not configured"))
    }

    pub fn is_nullifier_used(env: Env, user_nullifier: BytesN<32>) -> bool {
        env.storage()
            .persistent()
            .get(&DataKey::UsedNullifier(user_nullifier))
            .unwrap_or(false)
    }

    pub fn verify_private_loan_open(env: Env, proof: Bytes, public_inputs: PublicInputs) -> bool {
        if public_inputs.schema_version == 0 {
            panic!("invalid schema version");
        }
        if public_inputs.action_kind != LOAN_OPEN {
            panic!("invalid action kind");
        }
        if public_inputs.valid_until < env.ledger().timestamp() {
            panic!("audit proof expired");
        }
        if Self::is_nullifier_used(env.clone(), public_inputs.user_nullifier.clone()) {
            panic!("nullifier already used");
        }

        let verifier: Address = Self::verifier(env.clone());
        let ok: bool = env.invoke_contract(
            &verifier,
            &Symbol::new(&env, "verify"),
            (proof, public_inputs.clone()).into_val(&env),
        );
        if !ok {
            panic!("invalid proof");
        }

        env.storage().persistent().set(
            &DataKey::UsedNullifier(public_inputs.user_nullifier.clone()),
            &true,
        );

        env.events().publish(
            (PRIVATE_AUDIT,),
            (
                public_inputs.schema_version,
                public_inputs.action_kind,
                public_inputs.policy_hash,
                public_inputs.kyc_root,
                public_inputs.audit_commitment,
                public_inputs.user_nullifier,
                public_inputs.position_commitment,
                public_inputs.risk_band,
                public_inputs.valid_until,
            ),
        );

        true
    }

    fn require_admin(env: &Env) {
        let admin: Address = env
            .storage()
            .persistent()
            .get(&DataKey::Admin)
            .unwrap_or_else(|| panic!("admin not set"));
        admin.require_auth();
    }
}

mod test;
