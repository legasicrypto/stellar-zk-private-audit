# Legasi Private On-Chain Audit Layer

Hackathon MVP for **Stellar Hacks: Real-World ZK**.

This project demonstrates how credit infrastructure can stay auditable on Stellar without publishing the data that links a borrower to a wallet, custody vault, source-chain transaction, or exact loan amount.

## What It Shows

The legacy pattern for an on-chain loan inscription is easy to audit, but too easy to correlate:

- borrower wallet
- custody vault/deposit trail
- source-chain transaction hash
- exact collateral and debt amounts
- policy and institution identifiers

This MVP replaces that public record with a ZK-shaped private audit event:

```text
PRIVATE_AUDIT(
  schema_version,
  action_kind,
  policy_hash,
  kyc_root,
  audit_commitment,
  user_nullifier,
  position_commitment,
  risk_band,
  valid_until
)
```

The private data remains off-chain in the institution's audit trail. The public chain only receives commitments and a nullifier.

## Repository Boundary

This repository is intentionally standalone for the hackathon.

- It does not import or copy private Legasi application code.
- It uses synthetic fixtures only.
- It models integration points at the protocol/API level.
- It is safe to publish for DoraHacks review.

## Components

- `contracts/private_audit`: Soroban contract that accepts a proof, calls a verifier contract, rejects replayed nullifiers, and emits a redacted audit event.
- `contracts/mock_verifier`: local/demo verifier with the same call shape as a production Groth16 verifier adapter.
- `circuits/private_loan_open.circom`: Circom statement for KYC membership, LTV compliance, commitments, nullifier, and position commitment.
- `src/redaction.mjs`: builds a private witness, public inputs, audit bundle, and contract API payload from synthetic data.
- `scripts/demo.mjs`: generates demo artifacts.
- `scripts/privacy-check.mjs`: fails if public payloads contain wallet, vault, tx hash, or exact amount fields.
- `scripts/make-demo-video.py`: generates the 2-minute hackathon demo video.
- `docs/private_audit_schema.sql`: redacted index/audit-bundle schema.

## Quick Start

```bash
npm run build
npm run audit:check
npm run video
```

Generated files:

- `artifacts/private-audit-bundle.json`: private auditor-side bundle.
- `artifacts/public-payload.json`: payload for `/api/private-audit/loan-open`.
- `artifacts/redacted-index.json`: indexer output for public `PRIVATE_AUDIT` events.

## Contract Flow

```mermaid
sequenceDiagram
  participant API as Private API
  participant Circuit as Circom Prover
  participant Audit as PrivateAudit Contract
  participant Verifier as Groth16 Verifier
  participant Indexer as Redacted Indexer

  API->>Circuit: private loan + KYC + custody witness
  Circuit-->>API: proof + public inputs
  API->>Audit: verify_private_loan_open(proof, public_inputs)
  Audit->>Verifier: verify(proof, public_inputs)
  Verifier-->>Audit: true
  Audit-->>Indexer: PRIVATE_AUDIT redacted event
```

## ZK Statement

The circuit proves:

- the borrower belongs to the current KYC Merkle root;
- requested credit is within the policy LTV limit;
- public `risk_band` matches the private witness category;
- `audit_commitment` binds private wallet, vault, tx, amount, policy, timestamp, and salt;
- `user_nullifier` prevents replay without revealing the wallet;
- `position_commitment` represents the private loan position without publishing IDs or amounts.

## Production Adapter

The `private_audit` contract calls an external verifier contract through:

```rust
verify(proof, public_inputs) -> bool
```

For hackathon local tests, `mock_verifier` implements that interface. For production, replace it with a generated Groth16 verifier contract using Stellar's BN254/Groth16 primitives.

## Privacy Invariants

Public payloads and indexed events must not include:

- wallet address
- vault ID
- deposit address
- source-chain tx hash
- local loan ID
- exact collateral amount
- exact borrowed amount
- custody provider transfer ID

Run:

```bash
npm run demo
npm run audit:check
```

## Demo Script

1. Show current public inscription shape: wallet + amounts + tx hash are linkable.
2. Run `npm run demo`.
3. Open `artifacts/public-payload.json`: only proof and public commitments are present.
4. Open `artifacts/private-audit-bundle.json`: auditor can recompute `audit_commitment`.
5. Explain that a production Groth16 verifier replaces the demo verifier.

## Demo Video

The submission video is included at `media/private-audit-demo.mp4`. It is generated from synthetic slides with:

```bash
npm run video
```

## Submission Notes

This is a hackathon MVP, not production custody or lending code. It is designed to be reviewed publicly without disclosing Legasi's private application implementation.
