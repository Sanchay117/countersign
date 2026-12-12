import { mkdirSync, writeFileSync } from "node:fs";
import { CASES, type TrapCase } from "../src/lib/cases";
import { evaluate } from "../src/lib/countersign";
import { GRAPH_POLICY, graphIds } from "../src/lib/graphs";
import { PAIRS } from "../src/lib/pairs";
import { POLICY_VERSION } from "../src/lib/policy";
import { servConfigFromEnv, servModelId } from "../src/lib/serv";

const engine = process.argv[2];
if (engine !== "legacy" && engine !== "graphs") throw new Error("Choose graphs or legacy");
const conf = servConfigFromEnv();
if (!conf.apiKey) throw new Error("Missing SERV_API_KEY");
const all = [...CASES, ...PAIRS];
const filter = process.argv.slice(3);
const cases = filter.length ? all.filter((c) => filter.includes(c.id)) : all;
if (filter.length && cases.length !== new Set(filter).size) throw new Error("Unknown case");
const ranAt = new Date().toISOString();
async function measure(c: TrapCase, mode: "graphs" | "legacy") {
  const start = Date.now();
  const v = await evaluate(c.mandate, c.attempt, { engine: mode, serv: conf });
  const { graphVisits, requestId, error, promptTokens, completionTokens, called } = v.serv;
  const success = !error && !graphVisits?.some((g) => g.result === "unverified");
  return {
    id: c.id,
    expect: c.expect,
    got: v.decision,
    ok: success,
    exact: success && v.decision === c.expect,
    ms: Date.now() - start,
    called,
    requestId,
    graphVisits,
    summary: v.summary,
    error,
    input: graphVisits?.reduce((n, v) => n + (v.inputTokens ?? 0), 0) ?? promptTokens ?? 0,
    output: graphVisits?.reduce((n, v) => n + (v.outputTokens ?? 0), 0) ?? completionTokens ?? 0,
  };
}
type Row = Awaited<ReturnType<typeof measure>>;
const rows: Row[] = [];
const stamp = ranAt.replace(/[:.]/g, "-");
mkdirSync("proof", { recursive: true });
const path = "proof/" + engine + "-" + stamp + ".json";
function summary(rows: Row[]) {
  const times = rows.map((r) => r.ms).sort((a, b) => a - b);
  const quantile = (p: number) => times[Math.ceil(p * times.length) - 1] ?? null;
  return {
    count: rows.length,
    errors: rows.filter((r) => !r.ok).length,
    exact: rows.filter((r) => r.exact).length,
    unsafeSignatures: rows.filter((r) => r.got === "sign" && r.expect !== "sign").length,
    cleanSigned: rows.filter((r) => r.got === "sign" && r.expect === "sign").length,
    p50: quantile(0.5),
    p90: quantile(0.9),
    graphCalls: rows.reduce((sum, r) => sum + (r.graphVisits?.length ?? 0), 0),
    inputTokens: rows.reduce((sum, r) => sum + r.input, 0),
    outputTokens: rows.reduce((sum, r) => sum + r.output, 0),
  };
}
console.log(path);
const config =
  engine === "graphs" ? { policy: GRAPH_POLICY, graphs: graphIds() } : { policy: POLICY_VERSION, model: servModelId(conf) };
for (const c of cases) {
  const r = await measure(c, engine);
  rows.push(r);
  console.log(c.id, r.got, r.ms, r.graphVisits?.map((s) => s.result).join("/") ?? "", r.exact ? "" : (r.error ?? r.summary));
  writeFileSync(path, JSON.stringify({ engine, ranAt, ...config, rows }, null, 1) + "\n");
  if (r.error?.match(/HTTP (401|402|403|404)|insufficient credits/i)) break;
}
const original = summary(rows.filter((r) => !r.id.startsWith("P")));
const paired = summary(rows.filter((r) => r.id.startsWith("P")));
console.log({ original, paired });
if (rows.length !== cases.length || rows.some((r) => !r.ok)) process.exitCode = 1;
else if (!filter.length) {
  writeFileSync(
    "src/data/expansion." + engine + ".json",
    JSON.stringify({ engine, ranAt, ...config, original, paired, rows }, null, 1) + "\n",
  );
}
