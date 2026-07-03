import crypto from "node:crypto";

const FORBIDDEN_PUBLIC_KEYS = new Set([
  "wallet",
  "walletAddress",
  "stellarAddress",
  "vaultId",
  "vaultName",
  "loanId",
  "localLoanId",
  "collateralTxHash",
  "tx",
  "txHash",
  "borrowedAmount",
  "borrowedAmountAtomic",
  "collateralAmount",
  "collateralAmountAtomic",
  "depositAddress",
  "custodyProviderTxId",
]);

export function canonicalJson(value) {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  return `{${Object.keys(value)
    .sort()
    .map((key) => `${JSON.stringify(key)}:${canonicalJson(value[key])}`)
    .join(",")}}`;
}

export function sha256Hex(value) {
  const input = typeof value === "string" ? value : canonicalJson(value);
  return crypto.createHash("sha256").update(input).digest("hex");
}

export function hash32(value) {
  return `0x${sha256Hex(value)}`;
}

export function riskBandFromLtv(ltvBps) {
  if (ltvBps <= 5000) return 1;
  if (ltvBps <= 7500) return 2;
  return 3;
}

export function buildPrivateLoanOpen({ loan, policy, kyc, now = Math.floor(Date.now() / 1000) }) {
  const ltvBpsInteger =
    (BigInt(loan.borrowedAmountAtomic) * 10_000n) / BigInt(loan.collateralValueAtomic);
  if (ltvBpsInteger > BigInt(policy.maxLtvBps)) {
    const ltvBps = ltvBpsInteger.toString();
    throw new Error(`loan exceeds policy LTV: ${ltvBps} > ${policy.maxLtvBps}`);
  }
  const ltvBps = Number(ltvBpsInteger);
  if (!kyc.approved) {
    throw new Error("borrower is not KYC-approved");
  }

  const validUntil = now + 3600;
  const riskBand = riskBandFromLtv(ltvBps);
  const policyHash = hash32({
    policyId: policy.policyId,
    institutionId: policy.institutionId,
    maxLtvBps: policy.maxLtvBps,
    version: policy.version,
  });
  const kycRoot = kyc.root;

  const auditWitness = {
    schemaVersion: 1,
    actionKind: "LOANOPEN",
    localLoanId: loan.localLoanId,
    walletAddress: loan.walletAddress,
    vaultId: loan.vaultId,
    depositAddress: loan.depositAddress,
    collateralTxHash: loan.collateralTxHash,
    collateralAsset: loan.collateralAsset,
    collateralAmountAtomic: loan.collateralAmountAtomic,
    collateralValueAtomic: loan.collateralValueAtomic,
    borrowedAmountAtomic: loan.borrowedAmountAtomic,
    policyHash,
    ltvBps,
    riskBand,
    validUntil,
    salt: loan.auditSalt,
  };

  const publicInputs = {
    schemaVersion: 1,
    actionKind: "LOANOPEN",
    policyHash,
    kycRoot,
    auditCommitment: hash32(auditWitness),
    userNullifier: hash32({
      domain: "legasi-private-audit-user-v1",
      walletSecret: loan.walletSecret,
      kycRoot,
    }),
    positionCommitment: hash32({
      domain: "legasi-private-audit-position-v1",
      localLoanId: loan.localLoanId,
      vaultSecret: loan.vaultSecret,
      collateralTxSecret: loan.collateralTxSecret,
      salt: loan.auditSalt,
    }),
    riskBand,
    validUntil,
  };

  const privateWitness = {
    walletSecret: loan.walletSecret,
    vaultSecret: loan.vaultSecret,
    collateralTxSecret: loan.collateralTxSecret,
    kycPath: kyc.path,
    requestedAmountAtomic: loan.borrowedAmountAtomic,
    collateralValueAtomic: loan.collateralValueAtomic,
    maxLtvBps: policy.maxLtvBps,
    auditWitness,
  };

  const demoProof = `0x${sha256Hex({
    proofSystem: "demo-envelope-for-groth16-adapter",
    publicInputs,
    privateWitness,
  })}`;

  const auditBundle = {
    loanRef: loan.localLoanId,
    actionKind: "LOANOPEN",
    auditCommitment: publicInputs.auditCommitment,
    userNullifier: publicInputs.userNullifier,
    positionCommitment: publicInputs.positionCommitment,
    publicInputs,
    privateWitness,
    proofHash: hash32(demoProof),
    recompute: {
      auditCommitmentPreimage: auditWitness,
      note: "Synthetic hackathon fixture. In production this preimage is reconstructed from Legasi's private audit trail.",
    },
  };

  const contractApiPayload = {
    caller: "GDEMOAUDITCALLER0000000000000000000000000000000000000000000",
    proof: demoProof,
    publicInputs,
    externalRef: `private-audit-${publicInputs.positionCommitment.slice(2, 14)}`,
  };

  assertPublicPayloadIsRedacted(contractApiPayload, loan);

  return { publicInputs, privateWitness, auditBundle, contractApiPayload };
}

export function assertPublicPayloadIsRedacted(payload, sensitiveFixture = {}) {
  const serialized = canonicalJson(payload);
  const seen = [];

  for (const key of FORBIDDEN_PUBLIC_KEYS) {
    if (serialized.includes(JSON.stringify(key))) seen.push(`key:${key}`);
  }

  for (const [key, value] of Object.entries(sensitiveFixture)) {
    if (typeof value !== "string" && typeof value !== "number") continue;
    const text = String(value);
    if (text.length >= 6 && serialized.includes(text)) seen.push(`value:${key}`);
  }

  if (seen.length > 0) {
    throw new Error(`public payload leaks private data: ${seen.join(", ")}`);
  }
}

export function indexPrivateAuditEvents(events) {
  return events.map((event) => ({
    eventTopic: "PRIVATE_AUDIT",
    schemaVersion: event.schemaVersion,
    actionKind: event.actionKind,
    policyHash: event.policyHash,
    kycRoot: event.kycRoot,
    auditCommitment: event.auditCommitment,
    userNullifier: event.userNullifier,
    positionCommitment: event.positionCommitment,
    riskBand: event.riskBand,
    validUntil: event.validUntil,
    indexedAt: new Date().toISOString(),
  }));
}
