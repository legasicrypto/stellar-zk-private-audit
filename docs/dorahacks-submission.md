# DoraHacks Submission Draft

## Project Name

Legasi Private On-Chain Audit Layer

## One-Liner

ZK audit attestations for Stellar credit infrastructure: prove a loan is compliant without publishing the borrower wallet, custody vault, source-chain tx, or exact amounts.

## What We Built

We built a standalone hackathon MVP that turns a credit operation into a redacted on-chain audit event. The private details remain available to an authorized auditor off-chain, while Stellar receives only a proof, commitments, a nullifier, and a risk band.

## Why Stellar

Stellar is strong for real-world financial settlement, stablecoins, compliance, and institutional workflows. Those same workflows need privacy: public transparency should prove correctness, not leak borrower identity or transaction history.

## ZK Role

The ZK statement proves KYC membership, LTV compliance, risk band correctness, commitment consistency, and replay resistance through a nullifier. ZK is load-bearing because the public chain no longer receives the raw data needed to verify those facts directly.

## Demo

Video: `media/private-audit-demo.mp4`

Run:

```bash
npm run build
npm run audit:check
npm run video
```

Review:

- `artifacts/public-payload.json`
- `artifacts/private-audit-bundle.json`
- `artifacts/redacted-index.json`

## Notes

This repo intentionally contains no private Legasi application code. It uses synthetic fixtures and protocol-level integration boundaries so it can be reviewed publicly.
