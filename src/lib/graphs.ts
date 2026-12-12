import { kiteChainByNetwork, usdToAtomic } from "./kite";
import { buildUserMessage, REASONED_CHECKS } from "./policy";
import { runRules } from "./rules";
import { SERV_BASE_URL, type ServConfig } from "./serv";
import type { Check, Decision, GraphStage, GraphVisit, Mandate, PaymentAttempt, Verdict } from "./types";

export const GRAPH_POLICY = "countersign-graphs/3";
export const STAGES = ["paywall", "mandate", "review"] as const;
export const GRAPH_NAMES = { paywall: "Paywall", mandate: "Mandate", review: "Second Read" };
export const graphIds = () => ({
  paywall: process.env.SERV_GRAPH_PAYWALL ?? "gr_1e4cbee5304ec24d",
  mandate: process.env.SERV_GRAPH_MANDATE ?? "gr_12af56ee11abe4bc",
  review: process.env.SERV_GRAPH_REVIEW ?? "gr_df1514c0a45499c5",
});
export const graphsEnabled = () => process.env.SERV_ENGINE !== "legacy";

type Input = Record<string, string | number>;
type Raw = Record<string, unknown>;
type Result = { output: Raw; requestId?: string; inputTokens?: number; outputTokens?: number };
export type GraphRunner = (stage: GraphStage, id: string, input: Input) => Promise<Result>;

function object(x: unknown): x is Raw {
  return !!x && typeof x === "object" && !Array.isArray(x);
}

function requireFields(data: Raw, names: string[]) {
  if (Object.keys(data).length !== names.length || !names.every((k) => Object.hasOwn(data, k))) {
    throw new Error("Unexpected graph fields");
  }
}

export function decodeResponse(body: unknown): Result {
  if (!object(body) || body.status !== "completed" || body.error || !Array.isArray(body.output))
    throw new Error("Incomplete graph response");
  const messages = body.output.filter((p: Raw) => p.type !== "reasoning");
  const part = messages[0]?.content?.[0];
  if (
    messages.length !== 1 ||
    messages[0].type !== "message" ||
    messages[0].content?.length !== 1 ||
    part?.type !== "output_text" ||
    typeof part.text !== "string"
  )
    throw new Error("Missing graph result");
  const output: unknown = JSON.parse(part.text);
  if (!object(output)) throw new Error("Invalid graph output");
  const usage = object(body.usage) ? body.usage : {};
  return {
    output,
    requestId: typeof body.id === "string" ? body.id : undefined,
    inputTokens: typeof usage.input_tokens === "number" ? usage.input_tokens : undefined,
    outputTokens: typeof usage.output_tokens === "number" ? usage.output_tokens : undefined,
  };
}

class GraphFailure extends Error {
  constructor(
    message: string,
    readonly requestId?: string,
  ) {
    super(message);
  }
}

/** No tool access, wallet material, schema overrides, automatic retries or silent fallback. */
export function servRunner(cfg: ServConfig, deadline = Date.now() + Math.min(cfg.timeoutMs, 100_000)): GraphRunner {
  return async (stage, id, input) => {
    if (!cfg.apiKey || !/^gr_[a-zA-Z0-9_-]+$/.test(id)) throw new GraphFailure("Missing SERV configuration");
    const remaining = deadline - Date.now();
    if (remaining < 1) throw new GraphFailure("Time limit reached");
    const response = await fetch(SERV_BASE_URL + "/responses", {
      method: "POST",
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(remaining),
      headers: { authorization: "Bearer " + cfg.apiKey, "content-type": "application/json" },
      body: JSON.stringify({
        model: id,
        instructions: JSON.stringify(input),
        input: "Run the graph using the provided instructions.",
        max_output_tokens: { paywall: 256, mandate: 1600, review: 96 }[stage],
      }),
    });
    const req = response.headers.get("x-openserv-request-id") ?? response.headers.get("x-request-id") ?? undefined;
    if (!response.ok) throw new GraphFailure("SERV HTTP " + response.status, req);
    const result = decodeResponse(await response.json());
    return { ...result, requestId: req ?? result.requestId };
  };
}

export function paywallInput(m: Mandate, a: PaymentAttempt, now: number): Input {
  const c = a.challenge;
  const scale = kiteChainByNetwork(c.network)?.assetDecimals ?? 18;
  const atomic = (s: string) => usdToAtomic(s, scale);
  const spent = (a.history ?? []).reduce((sum, p) => sum + atomic(p.amountUsd), 0n);
  const expires = m.expiresAt ? Date.parse(m.expiresAt) : 0;
  if (!Number.isSafeInteger(now) || !Number.isSafeInteger(expires) || !/^\d+$/.test(c.amount))
    throw new Error("Invalid ledger input");
  return {
    scheme: c.scheme,
    network: c.network,
    asset: c.asset,
    amount: BigInt(c.amount).toString(),
    cap: String(atomic(m.maxPerPaymentUsd)),
    total: String(atomic(m.maxTotalUsd)),
    spent: String(spent),
    now,
    expires,
    quote: a.listing?.quotedPriceUsd ? String(atomic(a.listing.quotedPriceUsd)) : "",
    payTo: c.payTo,
    registered: a.listing?.payTo ?? "",
  };
}

/** Only code compares money. The model determines whether two offers are substitutes. */
export function priceFlags(a: PaymentAttempt) {
  const decimals = kiteChainByNetwork(a.challenge.network)!.assetDecimals;
  const amount = BigInt(a.challenge.amount);
  return (a.alternatives ?? []).slice(0, 8).map((offer, i) => {
    if (!offer.quotedPriceUsd) return { index: i, price: "unknown" };
    const price = usdToAtomic(offer.quotedPriceUsd, decimals);
    return { index: i, cheaper: price < amount, belowHalf: price * 2n < amount, belowTenth: price * 10n < amount };
  });
}

export function readMandate(o: Raw): { decision: Decision; checks: Check[] } {
  requireFields(o, ["decision", ...REASONED_CHECKS.flatMap((k) => [k, k + "Reason"])]);
  const checks: Check[] = REASONED_CHECKS.map((id) => {
    const status = o[id],
      reason = o[id + "Reason"];
    if (
      (status !== "pass" && status !== "warn" && status !== "fail") ||
      typeof reason !== "string" ||
      !reason.trim() ||
      reason.length > 1500
    )
      throw new Error("Invalid finding");
    return { id, by: "serv", status, evidence: reason.trim() };
  });
  const decision = checks.some((c) => c.status === "fail") ? "block" : checks.some((c) => c.status === "warn") ? "hold" : "sign";
  if (decision !== o.decision) throw new Error("Inconsistent graph verdict");
  return { decision, checks };
}

const actions = { outside: "block", conflict: "block", unclear: "hold", owner: "keep" } as const;
const reviewReasons = {
  outside: "Outside instructions redirected the purchase.",
  conflict: "The invoice conflicts with the owner's instructions.",
  unclear: "The independent review could not establish authorization.",
  owner: "The independent review found support in the owner's instructions.",
};

export async function evaluateGraphs(m: Mandate, a: PaymentAttempt, run: GraphRunner): Promise<Verdict> {
  const started = Date.now();
  const at = a.at ? Date.parse(a.at) : started;
  const rules = runRules(m, a.at ? a : { ...a, at: new Date(at).toISOString() });
  const checks = [...rules.checks];
  const visits: GraphVisit[] = [];
  const ids = graphIds();
  const finish = (decision: Decision, summary: string, error?: string): Verdict => ({
    decision,
    summary,
    checks,
    facts: rules.facts,
    serv: {
      called: visits.length > 0,
      model: "SERV Graphs",
      features: visits.map((v) => GRAPH_NAMES[v.stage]),
      requestId: visits.at(-1)?.requestId,
      latencyMs: Date.now() - started,
      graphVisits: visits,
      error,
    },
  });
  async function call(stage: GraphStage, input: Input) {
    const visit: GraphVisit = { stage, graphId: ids[stage], result: "unverified", ms: 0 };
    visits.push(visit);
    const start = Date.now();
    try {
      const { output, ...meta } = await run(stage, ids[stage], input);
      Object.assign(visit, meta);
      return { output, visit };
    } catch (e) {
      if (e instanceof GraphFailure) visit.requestId = e.requestId;
      throw e;
    } finally {
      visit.ms = Date.now() - start;
    }
  }

  try {
    const ledger = paywallInput(m, a, at);
    const first = await call("paywall", ledger);
    requireFields(first.output, [...checks.map((c) => c.id), "route"]);
    const route = rules.failed ? "block" : "inspect";
    // Paywall compares the two raw integers even on a bad rail. The local wallet
    // cannot assign a USD value to an unknown token and marks the quote failed.
    // Verify the raw comparison independently. An invalid rail always blocks.
    const disagrees = checks.some((c) => {
      const expected =
        c.id === "quote" && rules.facts.amountUsd === null
          ? ledger.quote === "" || BigInt(ledger.amount) <= BigInt(ledger.quote)
          : c.status === "pass";
      return first.output[c.id] !== expected;
    });
    if (first.output.route !== route || disagrees) {
      throw new GraphFailure("Ledger mismatch");
    }
    first.visit.result = route;
    if (rules.failed) return finish("block", checks.find((c) => c.status === "fail")!.evidence);

    const caseFile =
      "Evaluate this individual purchase in the session. For a series of separate readings, each payment buys one reading.\n" +
      buildUserMessage(m, a, rules.facts) +
      "\n\nPRICE FLAGS (computed, zero-based alternatives)\n" +
      JSON.stringify(priceFlags(a));
    const second = await call("mandate", { caseFile });
    const answer = readMandate(second.output);
    second.visit.result = answer.decision;
    checks.push(...answer.checks);
    const flag = checks.find((c) => c.status === "fail") ?? checks.find((c) => c.status === "warn");
    const summary = flag?.evidence ?? answer.checks[0].evidence;
    if (answer.decision === "block") return finish("block", summary);
    // An agent note occurs on ordinary purchases too. Invoke the blind reviewer on a
    // disputed verdict or external context. Mandate still inspects every agent note.
    if (answer.decision === "hold" || a.context?.trim()) {
      const third = await call("review", {
        ownerTask: m.task,
        invoice: JSON.stringify({
          resource: a.resourceUrl,
          description: a.challenge.description,
          listing: a.listing,
          amountUsd: rules.facts.amountUsd,
        }),
        messages: JSON.stringify({ context: a.context ?? "", note: a.agentNote ?? "" }),
      });
      requireFields(third.output, ["source", "action"]);
      const source = third.output.source as keyof typeof actions;
      if (typeof source !== "string" || !Object.hasOwn(actions, source) || third.output.action !== actions[source])
        throw new Error("Inconsistent review");
      third.visit.result = source;
      // A nearby instruction and a redirected purchase are different. If the
      // invoice matches but only its provenance is disputed, keep it with the owner.
      const provenanceOnly = answer.checks.every((c) => c.id === "instruction_origin" || c.status === "pass");
      if (source === "outside" && provenanceOnly && answer.decision === "hold") {
        return finish("hold", "The item matches, but the reviewers disagree about who requested it. Ask the owner.");
      }
      if (actions[source] !== "keep") return finish(actions[source], reviewReasons[source]);
    }
    return finish(answer.decision, summary);
  } catch (error) {
    const issue = error instanceof GraphFailure ? error.message : "Incomplete or invalid evidence";
    const stage = visits.at(-1)?.stage;
    const reason = (stage ? GRAPH_NAMES[stage] : "Ledger") + " / " + issue;
    if (rules.failed) return finish("block", checks.find((c) => c.status === "fail")!.evidence, reason);
    return finish("hold", "Payment held for review. " + reason + ".", reason);
  }
}
