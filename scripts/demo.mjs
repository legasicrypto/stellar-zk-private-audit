import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildPrivateLoanOpen, indexPrivateAuditEvents } from "../src/redaction.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const fixturePath = path.join(root, "fixtures", "synthetic-loan.json");
const artifactsDir = path.join(root, "artifacts");
fs.mkdirSync(artifactsDir, { recursive: true });

const fixture = JSON.parse(fs.readFileSync(fixturePath, "utf8"));
const result = buildPrivateLoanOpen(fixture);

const publicEvent = {
  schemaVersion: result.publicInputs.schemaVersion,
  actionKind: result.publicInputs.actionKind,
  policyHash: result.publicInputs.policyHash,
  kycRoot: result.publicInputs.kycRoot,
  auditCommitment: result.publicInputs.auditCommitment,
  userNullifier: result.publicInputs.userNullifier,
  positionCommitment: result.publicInputs.positionCommitment,
  riskBand: result.publicInputs.riskBand,
  validUntil: result.publicInputs.validUntil,
};

fs.writeFileSync(
  path.join(artifactsDir, "private-audit-bundle.json"),
  `${JSON.stringify(result.auditBundle, null, 2)}\n`,
);
fs.writeFileSync(
  path.join(artifactsDir, "public-payload.json"),
  `${JSON.stringify(result.contractApiPayload, null, 2)}\n`,
);
fs.writeFileSync(
  path.join(artifactsDir, "redacted-index.json"),
  `${JSON.stringify(indexPrivateAuditEvents([publicEvent]), null, 2)}\n`,
);

console.log("Generated:");
console.log(`- ${path.relative(root, path.join(artifactsDir, "private-audit-bundle.json"))}`);
console.log(`- ${path.relative(root, path.join(artifactsDir, "public-payload.json"))}`);
console.log(`- ${path.relative(root, path.join(artifactsDir, "redacted-index.json"))}`);
console.log("");
console.log("Public payload keys:", Object.keys(result.contractApiPayload).join(", "));
console.log("Redacted event:", publicEvent);

