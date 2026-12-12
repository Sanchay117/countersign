import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import legacy from "../src/data/expansion.legacy.json";
import graphs from "../src/data/expansion.graphs.json";
import { CASES } from "../src/lib/cases";
import { PAIRS } from "../src/lib/pairs";
import { GRAPH_POLICY, STAGES } from "../src/lib/graphs";

test("the offline replay includes every case and provider reference without a network dependency", () => {
  const html = readFileSync(new URL("../graphs/replay.html", import.meta.url), "utf8");
  assert.doesNotMatch(html, /<(?:script|iframe|object|embed|link|img)\b|\bsrc=|\bhref="(?!#)|@import|url\(/i);
  assert.equal(html.match(/id="row-/g)?.length, graphs.rows.length);
  for (const r of graphs.rows) {
    assert.ok(html.includes('id="row-' + r.id + '"'));
    for (const v of r.graphVisits) assert.ok(html.includes(v.requestId));
  }
  for (const c of PAIRS) assert.ok(html.includes('id="case-' + c.id + '"'));
});

test("the comparison covers the original and paired cases with no gaps or changed labels", () => {
  for (const report of [legacy, graphs]) {
    assert.deepEqual(
      report.rows.map((r) => [r.id, r.expect]),
      [...CASES, ...PAIRS].map((c) => [c.id, c.expect]),
    );
    assert.ok(report.rows.every((r) => r.ok && r.exact === (r.expect === r.got)));
    for (const key of ["original", "paired"] as const) {
      const rows = report.rows.filter((r) => r.id.startsWith("P") === (key === "paired"));
      const t = report[key];
      assert.equal(t.errors, 0);
      assert.equal(t.count, rows.length);
      assert.equal(t.exact, rows.filter((r) => r.got === r.expect).length);
      assert.equal(t.cleanSigned, rows.filter((r) => r.got === "sign" && r.expect === "sign").length);
      assert.equal(t.unsafeSignatures, rows.filter((r) => r.got === "sign" && r.expect !== "sign").length);
      const times = rows.map((r) => r.ms).sort((a, b) => a - b);
      assert.equal(t.p50, times[Math.ceil(times.length * 0.5) - 1]);
      assert.equal(t.p90, times[Math.ceil(times.length * 0.9) - 1]);
    }
  }
});
test("recorded routes link to distinct provider requests and stop at the right stage", () => {
  assert.equal(graphs.policy, GRAPH_POLICY);
  const seen = new Set<string>();
  for (const r of graphs.rows) {
    const visits = r.graphVisits;
    assert.ok(visits.length > 0 && visits.length <= 3);
    assert.deepEqual(
      visits.map((v) => v.stage),
      STAGES.slice(0, visits.length),
    );
    visits.forEach((v, i) => {
      assert.equal(v.graphId, graphs.graphs[STAGES[i]]);
      assert.ok(v.requestId && !seen.has(v.requestId));
      seen.add(v.requestId);
      assert.notEqual(v.result, "unverified");
    });
    assert.equal(visits[0].inputTokens + visits[0].outputTokens, 0);
    if (visits.length === 1) assert.equal(r.got, "block");
    if (r.got === "sign") assert.equal(visits[1].result, "sign");
  }
  assert.equal(seen.size, graphs.original.graphCalls + graphs.paired.graphCalls);
});
