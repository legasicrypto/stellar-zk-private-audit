#![cfg(test)]

extern crate std;

use super::{PrivateAuditContract, PrivateAuditContractClient, PublicInputs};
use mock_verifier::MockVerifierContract;
use soroban_sdk::{
    symbol_short,
    testutils::{Address as _, Ledger},
    Address, Bytes, BytesN, Env,
};

fn bytes32(env: &Env, fill: u8) -> BytesN<32> {
    BytesN::from_array(env, &[fill; 32])
}

fn sample_inputs(env: &Env, valid_until: u64) -> PublicInputs {
    PublicInputs {
        schema_version: 1,
        action_kind: symbol_short!("LOANOPEN"),
        policy_hash: bytes32(env, 1),
        kyc_root: bytes32(env, 2),
        audit_commitment: bytes32(env, 3),
        user_nullifier: bytes32(env, 4),
        position_commitment: bytes32(env, 5),
        risk_band: 1,
        valid_until,
    }
}

fn setup(env: &Env, timestamp: u64) -> PrivateAuditContractClient<'_> {
    env.mock_all_auths();
    env.ledger().with_mut(|li| li.timestamp = timestamp);

    let verifier_id = env.register(MockVerifierContract, ());
    let admin = Address::generate(env);
    let audit_id = env.register(PrivateAuditContract, (&admin, &verifier_id));
    PrivateAuditContractClient::new(env, &audit_id)
}

#[test]
fn accepts_redacted_audit_once() {
    let env = Env::default();
    let client = setup(&env, 1_000);

    let mut proof = Bytes::new(&env);
    proof.push_back(7);
    let inputs = sample_inputs(&env, 2_000);

    assert!(client.verify_private_loan_open(&proof, &inputs));
    assert!(client.is_nullifier_used(&inputs.user_nullifier));
}

#[test]
#[should_panic(expected = "nullifier already used")]
fn rejects_replay() {
    let env = Env::default();
    let client = setup(&env, 1_000);

    let mut proof = Bytes::new(&env);
    proof.push_back(7);
    let inputs = sample_inputs(&env, 2_000);

    client.verify_private_loan_open(&proof, &inputs);
    client.verify_private_loan_open(&proof, &inputs);
}

#[test]
#[should_panic(expected = "audit proof expired")]
fn rejects_expired_proof() {
    let env = Env::default();
    let client = setup(&env, 2_000);

    let mut proof = Bytes::new(&env);
    proof.push_back(7);
    let inputs = sample_inputs(&env, 1_000);
    client.verify_private_loan_open(&proof, &inputs);
}
