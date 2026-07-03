console.log(`Circuit: circuits/private_loan_open.circom

The circuit is the production-shape ZK statement for the MVP:
- private KYC membership witness
- private wallet/vault/transaction/amount witness
- public commitments, nullifier, risk band, policy hash and expiry

Compile with circom/snarkjs in an environment that has the Circom compiler:
  circom circuits/private_loan_open.circom --r1cs --wasm --sym -o artifacts/circuit
  snarkjs groth16 setup artifacts/circuit/private_loan_open.r1cs pot12_final.ptau artifacts/private_loan_open_0000.zkey
`);

