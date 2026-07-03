import fs from "node:fs";
import { assertPublicPayloadIsRedacted } from "../src/redaction.mjs";

const target = process.argv[2];
if (!target) {
  console.error("Usage: node scripts/privacy-check.mjs <payload.json>");
  process.exit(2);
}

const payload = JSON.parse(fs.readFileSync(target, "utf8"));
const fixture = JSON.parse(fs.readFileSync(new URL("../fixtures/synthetic-loan.json", import.meta.url)));

assertPublicPayloadIsRedacted(payload, fixture.loan);
console.log(`privacy check passed: ${target}`);

