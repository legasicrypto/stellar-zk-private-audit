import { buildPrivateLoanOpen } from "./redaction.mjs";

export function buildPrivateLoanOpenRequest(input) {
  const { contractApiPayload, auditBundle } = buildPrivateLoanOpen(input);
  return {
    endpoint: "/api/private-audit/loan-open",
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Idempotency-Key": contractApiPayload.externalRef,
    },
    body: contractApiPayload,
    auditBundle,
  };
}

