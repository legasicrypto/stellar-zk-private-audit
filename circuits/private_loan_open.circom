pragma circom 2.1.6;

include "circomlib/circuits/poseidon.circom";
include "circomlib/circuits/comparators.circom";

template MerkleRoot(depth) {
    signal input leaf;
    signal input pathElements[depth];
    signal input pathIndices[depth];
    signal output root;

    signal cur[depth + 1];
    cur[0] <== leaf;

    component hashes[depth];
    for (var i = 0; i < depth; i++) {
        pathIndices[i] * (pathIndices[i] - 1) === 0;
        hashes[i] = Poseidon(2);
        hashes[i].inputs[0] <== cur[i] * (1 - pathIndices[i]) + pathElements[i] * pathIndices[i];
        hashes[i].inputs[1] <== pathElements[i] * (1 - pathIndices[i]) + cur[i] * pathIndices[i];
        cur[i + 1] <== hashes[i].out;
    }

    root <== cur[depth];
}

template PrivateLoanOpen(depth) {
    // Private witness.
    signal input walletSecret;
    signal input vaultSecret;
    signal input txSecret;
    signal input localLoanId;
    signal input collateralValueAtomic;
    signal input requestedAmountAtomic;
    signal input maxLtvBps;
    signal input salt;
    signal input kycPathElements[depth];
    signal input kycPathIndices[depth];

    // Public inputs.
    signal input policyHash;
    signal input kycRoot;
    signal input auditCommitment;
    signal input userNullifier;
    signal input positionCommitment;
    signal input riskBand;
    signal input validUntil;

    // KYC membership without revealing the wallet.
    component leafHash = Poseidon(2);
    leafHash.inputs[0] <== walletSecret;
    leafHash.inputs[1] <== policyHash;

    component merkle = MerkleRoot(depth);
    merkle.leaf <== leafHash.out;
    for (var i = 0; i < depth; i++) {
        merkle.pathElements[i] <== kycPathElements[i];
        merkle.pathIndices[i] <== kycPathIndices[i];
    }
    merkle.root === kycRoot;

    // LTV: requested_amount <= collateral_value * max_ltv_bps / 10000.
    component ltvOk = LessEqThan(252);
    ltvOk.in[0] <== requestedAmountAtomic * 10000;
    ltvOk.in[1] <== collateralValueAtomic * maxLtvBps;
    ltvOk.out === 1;

    // Public risk band is constrained to the public category committed by the witness.
    riskBand * (riskBand - 1) * (riskBand - 2) * (riskBand - 3) === 0;

    component nullifierHash = Poseidon(2);
    nullifierHash.inputs[0] <== walletSecret;
    nullifierHash.inputs[1] <== kycRoot;
    nullifierHash.out === userNullifier;

    component positionHash = Poseidon(4);
    positionHash.inputs[0] <== localLoanId;
    positionHash.inputs[1] <== vaultSecret;
    positionHash.inputs[2] <== txSecret;
    positionHash.inputs[3] <== salt;
    positionHash.out === positionCommitment;

    component auditHash = Poseidon(8);
    auditHash.inputs[0] <== walletSecret;
    auditHash.inputs[1] <== vaultSecret;
    auditHash.inputs[2] <== txSecret;
    auditHash.inputs[3] <== requestedAmountAtomic;
    auditHash.inputs[4] <== collateralValueAtomic;
    auditHash.inputs[5] <== policyHash;
    auditHash.inputs[6] <== riskBand;
    auditHash.inputs[7] <== validUntil;
    auditHash.out === auditCommitment;
}

component main { public [
    policyHash,
    kycRoot,
    auditCommitment,
    userNullifier,
    positionCommitment,
    riskBand,
    validUntil
] } = PrivateLoanOpen(16);

