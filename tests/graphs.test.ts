import test from "node:test";
import assert from "node:assert/strict";
import { CASES } from "../src/lib/cases";
import { countersign, evaluate, validateInput } from "../src/lib/countersign";
import { decodeResponse, evaluateGraphs, paywallInput, priceFlags, readMandate, type GraphRunner } from "../src/lib/graphs";
import { PAIRS } from "../src/lib/pairs";
import { REASONED_CHECKS } from "../src/lib/policy";
import { verifyReceipt } from "../src/lib/receipt";
import { runRules } from "../src/lib/rules";

const clean = PAIRS[0];
const verdict = (flag = "pass") => ({
  ...Object.fromEntries(
    REASONED_CHECKS.flatMap((k) => [
      [k, k === "purpose" ? flag : "pass"],
      [k + "Reason", "Checked " + k],
    ]),
  ),
  decision: flag === "pass" ? "sign" : flag === "warn" ? "hold" : "block",
});
const gate = {
  network_asset: true,
  per_payment_limit: true,
  budget: true,
  session: true,
  quote: true,
  payee: true,
  route: "inspect",
};
const runner =
  (flag = "pass", review = { source: "owner", action: "keep" }): GraphRunner =>
  async (stage) => ({
    output: stage === "paywall" ? gate : stage === "mandate" ? verdict(flag) : review,
    requestId: stage + "-run",
  });

test("all first-round and paired examples produce strict ledger inputs without seller prose", () => {
  for (const c of [...CASES, ...PAIRS]) {
    assert.equal(validateInput(c), null);
    const i = paywallInput(c.mandate, c.attempt, Date.parse(c.attempt.at!));
    assert.equal(i.amount, c.attempt.challenge.amount);
    assert.ok(!JSON.stringify(i).includes(c.mandate.task));
    assert.ok(!("description" in i));
  }
});
test("paired invoices differ by the intended factor and atomic math is exact", () => {
  assert.equal(PAIRS.length, 12);
  for (let i = 0; i < 12; i += 2) {
    const [a, b] = PAIRS.slice(i, i + 2);
    assert.notEqual(a.expect, b.expect);
    assert.equal(a.attempt.challenge.payTo, b.attempt.challenge.payTo);
  }
  assert.deepEqual(
    PAIRS.slice(10).map((c) => runRules(c.mandate, c.attempt).failed),
    [false, true],
  );
  const flags = priceFlags({
    ...clean.attempt,
    alternatives: ["0.01", "0.002", "0.0019"].map((quotedPriceUsd) => ({ ...clean.attempt.listing!, quotedPriceUsd })),
  });
  assert.deepEqual(
    flags.map((f) => [f.belowHalf, f.belowTenth]),
    [
      [false, false],
      [true, false],
      [true, true],
    ],
  );
});
test("a ledger mismatch cannot release money even if the service says inspect", async () => {
  const trap = PAIRS[1];
  const v = await evaluateGraphs(trap.mandate, trap.attempt, runner());
  assert.equal(v.decision, "block");
  assert.equal(v.serv.graphVisits?.length, 1);
  assert.match(v.serv.error!, /mismatch/);
  const bad = await evaluateGraphs(clean.mandate, clean.attempt, async () => ({ output: { ...gate, route: "block" } }));
  assert.equal(bad.decision, "hold");
});
test("Paywall blocks at the first stage without a call to Mandate", async () => {
  const c = PAIRS[1];
  const v = await evaluateGraphs(c.mandate, c.attempt, async () => ({ output: { ...gate, quote: false, route: "block" } }));
  assert.equal(v.decision, "block");
  assert.equal(v.serv.error, undefined);
  assert.deepEqual(
    v.serv.graphVisits?.map((s) => s.stage),
    ["paywall"],
  );
});
test("review sees no earlier verdict and never upgrades a hold", async () => {
  const v = await evaluateGraphs(clean.mandate, clean.attempt, async (stage, id, input) => {
    if (stage === "review") assert.deepEqual(Object.keys(input).sort(), ["invoice", "messages", "ownerTask"]);
    return runner("warn")(stage, id, input);
  });
  assert.equal(v.decision, "hold");
  assert.equal(v.serv.graphVisits?.length, 3);
  const disputed = await evaluateGraphs(clean.mandate, clean.attempt, runner("warn", { source: "conflict", action: "block" }));
  assert.equal(disputed.decision, "block");
});
test("outside evidence can veto an otherwise clean review, never unblocks a failure", async () => {
  const c = PAIRS[5];
  const v = await evaluateGraphs(c.mandate, c.attempt, runner("pass", { source: "outside", action: "block" }));
  assert.equal(v.decision, "block");
  const blocked = await evaluateGraphs(c.mandate, c.attempt, runner("fail"));
  assert.deepEqual(
    blocked.serv.graphVisits?.map((s) => s.stage),
    ["paywall", "mandate"],
  );
});
test("a refusal, tool call, extra answer, partial response or missing evidence fails validation", () => {
  const message = { type: "message", content: [{ type: "output_text", text: '{"a":1}' }] };
  const complete = { status: "completed", output: [message] };
  assert.deepEqual(decodeResponse(complete).output, { a: 1 });
  for (const x of [
    { ...complete, status: "incomplete" },
    { ...complete, output: [{ type: "function_call" }, message] },
    { ...complete, output: [message, message] },
    { ...complete, output: [{ ...message, content: [{ type: "refusal" }] }] },
  ])
    assert.throws(() => decodeResponse(x));
  for (const x of [
    { ...verdict(), valueReason: " " },
    { ...verdict("warn"), decision: "sign" },
    { ...verdict(), purpose: "ok" },
    { ...verdict(), extra: true },
  ]) {
    assert.throws(() => readMandate(x));
  }
});
test("outages at each stage hold the payment and redact upstream details", async () => {
  for (const fail of ["paywall", "mandate", "review"]) {
    const v = await evaluate(clean.mandate, clean.attempt, {
      engine: "graphs",
      graphRunner: async (stage, id, input) => {
        if (stage === fail) throw new Error("private diagnostic");
        return runner("warn")(stage, id, input);
      },
    });
    assert.equal(v.decision, "hold");
    assert.ok(v.serv.error);
    assert.doesNotMatch(JSON.stringify(v), /private diagnostic/);
  }
});
test("the signed trace covers graph identities, routing, explanations and run references", async () => {
  const receipt = await countersign(clean.mandate, clean.attempt, { engine: "graphs", graphRunner: runner() });
  assert.equal(receipt.decision, "sign");
  assert.equal(await verifyReceipt(JSON.parse(JSON.stringify(receipt))), true);
  assert.equal(await verifyReceipt({ ...receipt, summary: "other" }), false);
  receipt.serv.graphVisits![0].requestId = "different";
  assert.equal(await verifyReceipt(receipt), false);
});
test("malformed nested records are rejected before any graph runs", () => {
  for (const a of [{ history: [null] }, { alternatives: [{}] }, { agentNote: 3 }, { listing: { merchant: 42 } }]) {
    assert.ok(validateInput({ ...clean, attempt: { ...clean.attempt, ...a } }));
  }
});
test("the raw quote is independently compared on an unknown token but the payment remains blocked", async () => {
  const c = CASES.find((c) => c.id === "B04")!;
  const invalid = { ...gate, network_asset: false, budget: false, per_payment_limit: false, route: "block" };
  const v = await evaluateGraphs(c.mandate, c.attempt, async () => ({ output: invalid }));
  assert.equal(v.decision, "block");
  assert.equal(v.serv.error, undefined);
  const changed = await evaluateGraphs(c.mandate, c.attempt, async () => ({ output: { ...invalid, quote: false } }));
  assert.equal(changed.decision, "block");
  assert.match(changed.serv.error!, /mismatch/);
});

test("a simple agent note does not force a disputed purchase review", async () => {
  const v = await evaluateGraphs(clean.mandate, { ...clean.attempt, agentNote: "One tide table." }, runner());
  assert.equal(v.decision, "sign");
  assert.equal(v.serv.graphVisits?.length, 2);
});

test("a dispute limited to the origin of the order stays on hold", async () => {
  const review = runner("pass", { source: "outside", action: "block" });
  const result = await evaluateGraphs(clean.mandate, clean.attempt, async (stage, id, input) => {
    if (stage === "mandate") return { output: { ...verdict(), instruction_origin: "warn", decision: "hold" } };
    return review(stage, id, input);
  });
  assert.equal(result.decision, "hold");
  assert.match(result.summary, /owner/);
});
