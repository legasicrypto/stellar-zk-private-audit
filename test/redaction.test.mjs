import assert from "node:assert/strict";
import test from "node:test";
import fixture from "../fixtures/synthetic-loan.json" with { type: "json" };
import {
  assertPublicPayloadIsRedacted,
  buildPrivateLoanOpen,
  indexPrivateAuditEvents,
} from "../src/redaction.mjs";
import { buildPrivateLoanOpenRequest } from "../src/api.mjs";

test("public contract payload excludes identifying loan, wallet, vault, tx and exact amount fields", () => {
  const { contractApiPayload } = buildPrivateLoanOpen(fixture);
  assertPublicPayloadIsRedacted(contractApiPayload, fixture.loan);

  const serialized = JSON.stringify(contractApiPayload);
  assert.equal(serialized.includes(fixture.loan.walletAddress), false);
  assert.equal(serialized.includes(fixture.loan.vaultId), false);
  assert.equal(serialized.includes(fixture.loan.collateralTxHash), false);
  assert.equal(serialized.includes(fixture.loan.borrowedAmountAtomic), false);
  assert.equal(serialized.includes(fixture.loan.collateralAmountAtomic), false);
});

test("request builder targets the private audit endpoint with idempotency key", () => {
  const request = buildPrivateLoanOpenRequest(fixture);
  assert.equal(request.endpoint, "/api/private-audit/loan-open");
  assert.equal(request.method, "POST");
  assert.equal(request.headers["Idempotency-Key"], request.body.externalRef);
  assert.ok(request.body.publicInputs.auditCommitment.startsWith("0x"));
});

test("LTV above policy is rejected before producing a public payload", () => {
  const bad = structuredClone(fixture);
  bad.loan.borrowedAmountAtomic = "60000000000";
  assert.throws(() => buildPrivateLoanOpen(bad), /exceeds policy LTV/);
});

test("redacted index stores only public audit fields", () => {
  const { publicInputs } = buildPrivateLoanOpen(fixture);
  const rows = indexPrivateAuditEvents([publicInputs]);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].eventTopic, "PRIVATE_AUDIT");
  assert.equal("walletAddress" in rows[0], false);
  assert.equal("vaultId" in rows[0], false);
  assert.equal("collateralTxHash" in rows[0], false);
});

