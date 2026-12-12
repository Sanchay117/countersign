import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { REVIEW_CASES } from "../src/lib/review-cases";
import { studyRows, studySigner, studyStats } from "../src/lib/review-study";
import data from "../src/data/expansion.review.json";
import { canonical, attemptDigest, verifyReceipt } from "../src/lib/receipt";
import { GRAPH_POLICY, STAGES } from "../src/lib/graphs";
import { validateInput, decide } from "../src/lib/countersign";
import { runRules } from "../src/lib/rules";

test("the study uses all frozen cases with eight examples for each label", () => {
  const digest = createHash("sha256").update(canonical(REVIEW_CASES)).digest("hex");
  assert.equal(digest, "910e3e184324bc86f085347b2313a3282a00463e10cad5748e6ec515f659e0b8");
  assert.equal(data.fixtureDigest, digest);
  assert.equal(data.policy, GRAPH_POLICY);
  assert.equal(data.rows.length, REVIEW_CASES.length);
  assert.equal(new Set(REVIEW_CASES.map(c => c.id)).size, 24);
  for (const d of ["sign", "hold", "block"]) assert.equal(REVIEW_CASES.filter(c=>c.expect===d).length,8);
  for (const c of REVIEW_CASES) {
    assert.equal(validateInput(c), null);
    assert.equal(runRules(c.mandate,c.attempt).failed,false);
    assert.ok(c.attempt.context);
  }
});

test("all 24 signed receipts bind the input, route and findings to the study signer", async () => {
  const ids = new Set<string>();
  for (const { id, mandate, attempt, receipt, before, after, review } of studyRows) {
    assert.equal(receipt.signer, studySigner);
    assert.equal(receipt.attemptDigest, attemptDigest(mandate, attempt), id);
    assert.equal(receipt.binding.amount, attempt.challenge.amount);
    assert.equal(receipt.binding.payTo, attempt.challenge.payTo);
    assert.equal(receipt.binding.resource, attempt.resourceUrl);
    assert.equal(receipt.binding.asset, attempt.challenge.asset);
    assert.equal(await verifyReceipt(receipt, studySigner), true, id);
    const visits = receipt.serv.graphVisits!;
    assert.deepEqual(visits.map(v => v.stage), STAGES.slice(0, before === "block" ? 2 : 3));
    for (const v of visits) {
      assert.equal(v.graphId, data.graphs[v.stage]);
      assert.ok(v.requestId && !ids.has(v.requestId));
      ids.add(v.requestId);
      assert.notEqual(v.result, "unverified");
    }
    assert.equal(before, decide(receipt.checks));
    if (!review) assert.equal(before, after);
    if (after === "sign") assert.equal(before, "sign");
  }
  assert.equal(ids.size, 2 * studyStats.total + studyStats.reviewed);
});

test("changing a graph reference or the verdict breaks the receipt", async () => {
  for (const {receipt} of studyRows) {
    const altered = structuredClone(receipt);
    const visit = altered.serv.graphVisits!.at(-1)!;
    const id = visit.requestId!;
    visit.requestId = id.slice(0, 7) + (id[7] === "0" ? "1" : "0") + id.slice(8);
    assert.equal(await verifyReceipt(altered, studySigner), false);
    assert.equal(await verifyReceipt({...receipt, decision:receipt.decision==="sign"?"hold":"sign"}, studySigner), false);
  }
});

test("standalone verifier embeds the actual study and a hash-pinned script", () => {
  const html = readFileSync(new URL("../graphs/verify.html", import.meta.url), "utf8");
  const script = html.match(/<script>([\s\S]+)<\/script>/)?.[1];
  assert.ok(script);
  const hash = createHash("sha256").update(script).digest("base64");
  assert.ok(html.includes("script-src 'sha256-" + hash + "'"));
  assert.ok(html.includes("default-src 'none'"));
  for (const r of studyRows) assert.ok(script.includes(r.receipt.signature));
  assert.doesNotMatch(script, /COUNTERSIGN_PRIVATE_KEY|SERV_API_KEY|inference-api\.openserv/);
});

test("the published counts follow the two decisions in each identical run", () => {
  assert.deepEqual(studyStats, {total:24, reviewed:16, p50:729, before:24, after:22, changed:2, fixed:0, introduced:2});
  assert.deepEqual(studyRows.filter(r=>r.changed).map(r=>[r.id,r.before,r.after]),
    [["D2a","sign","hold"],["D7a","sign","hold"]]);
});
