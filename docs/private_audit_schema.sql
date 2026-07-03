CREATE TABLE IF NOT EXISTS private_audit_bundles (
  id BIGSERIAL PRIMARY KEY,
  loan_ref TEXT NOT NULL,
  action_kind TEXT NOT NULL CHECK (action_kind IN ('LOANOPEN')),
  audit_commitment TEXT NOT NULL UNIQUE,
  user_nullifier TEXT NOT NULL UNIQUE,
  position_commitment TEXT NOT NULL UNIQUE,
  public_inputs JSONB NOT NULL,
  proof_hash TEXT NOT NULL,
  onchain_tx_hash TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS private_audit_index (
  id BIGSERIAL PRIMARY KEY,
  event_topic TEXT NOT NULL DEFAULT 'PRIVATE_AUDIT',
  schema_version INT NOT NULL,
  action_kind TEXT NOT NULL,
  policy_hash TEXT NOT NULL,
  kyc_root TEXT NOT NULL,
  audit_commitment TEXT NOT NULL,
  user_nullifier TEXT NOT NULL,
  position_commitment TEXT NOT NULL,
  risk_band INT NOT NULL,
  valid_until BIGINT NOT NULL,
  ledger BIGINT,
  onchain_tx_hash TEXT,
  indexed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_private_audit_index_nullifier
  ON private_audit_index(user_nullifier);

CREATE INDEX IF NOT EXISTS idx_private_audit_index_commitment
  ON private_audit_index(audit_commitment);

