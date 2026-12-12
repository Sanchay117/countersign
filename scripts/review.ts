/** One sequential pass. Preserve incomplete attempts locally, publish only complete runs. */
import { mkdirSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { REVIEW_CASES } from "../src/lib/review-cases";
import { countersign, validateInput } from "../src/lib/countersign";
import { GRAPH_POLICY, graphIds } from "../src/lib/graphs";
import { attemptDigest, canonical, receiptSigner, verifyReceipt } from "../src/lib/receipt";
import type { Receipt } from "../src/lib/types";

if (!process.env.SERV_API_KEY?.trim()) throw new Error("Set SERV_API_KEY for live measurements");
// Never use the deployed signer for an experiment. No wallet or settlement code runs.
delete process.env.COUNTERSIGN_PRIVATE_KEY;
const signer = receiptSigner();
const ranAt = new Date().toISOString();
const fixtureDigest = createHash("sha256").update(canonical(REVIEW_CASES)).digest("hex");
const rows: { id: string; receipt: Receipt }[] = [];
const output = { fixtureDigest, ranAt, policy: GRAPH_POLICY, graphs: graphIds(), signer, rows };
const file = "proof/review-" + ranAt.replace(/[:.]/g, "-") + ".json";
mkdirSync("proof", { recursive: true });
console.log(file, fixtureDigest);
for (const c of REVIEW_CASES) {
  const problem = validateInput(c);
  if (problem) throw new Error(problem);
  const receipt = await countersign(c.mandate, c.attempt, { engine: "graphs" });
  rows.push({ id: c.id, receipt });
  writeFileSync(file, JSON.stringify(output, null, 1) + "\n");
  const visits = receipt.serv.graphVisits;
  if (receipt.serv.error || !visits || visits.some(v => !v.requestId || v.result === "unverified") ||
      visits[1]?.stage !== "mandate" || !(await verifyReceipt(receipt, signer)) ||
      attemptDigest(c.mandate, c.attempt) !== receipt.attemptDigest) {
    throw new Error(c.id + " incomplete: " + (receipt.serv.error ?? "trace or signature"));
  }
  console.log(c.id, c.expect, visits[1].result, visits[2]?.result ?? "skipped", receipt.decision);
}
console.log("Completed", rows.length, "signed verdicts in", file);
