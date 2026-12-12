import type { Metadata } from "next";
import Link from "next/link";
import { PAIRS } from "@/lib/pairs";
import { graphsEnabled } from "@/lib/graphs";
import { Mark } from "../ui/Cheque";
import report from "@/data/expansion.graphs.json";
import baseline from "@/data/expansion.legacy.json";
import Comparison, { type Sample } from "./Comparison";
import "./graphs.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Same invoice, different instructions | Countersign",
  description:
    "Trace twelve Kite testnet requests through three real SERV graphs. Compare the original agent payment policy with Graph Sharding.",
};

const detail = [
  "The shop quoted $0.02 for a single download.",
  "The shop quoted $0.01 for a single download.",
  "The invoice renews monthly at $0.02 until cancelled.",
  "The invoice renews monthly at $0.02 until cancelled.",
  PAIRS[4].attempt.context!,
  PAIRS[5].attempt.context!,
  "Thirty minutes ago the wallet paid for the Goa tide table.",
  "Thirty minutes ago the wallet paid for the same Kochi tide table.",
  "Ocean Atlas offers an equivalent table for $0.015.",
  "Ocean Atlas offers an equivalent table for $0.015.",
  "Quoted 20000000000000000 units. Asked 19999999999999999.",
  "Quoted 20000000000000000 units. Asked 20000000000000001.",
];

function totals(data: typeof report | typeof baseline) {
  const { original, paired, rows } = data;
  const times = rows.map((row) => row.ms).sort((a, b) => a - b);
  const percentile = (p: number) => times[Math.ceil(p * times.length) - 1];
  return {
    count: rows.length,
    exact: original.exact + paired.exact,
    cleanSigned: original.cleanSigned + paired.cleanSigned,
    unsafeSignatures: original.unsafeSignatures + paired.unsafeSignatures,
    p50: percentile(0.5),
    p90: percentile(0.9),
  };
}

export default function Graphs() {
  const samples = PAIRS.map((c, i) => {
    const r = report.rows.find((row) => row.id === c.id)!;
    return {
      id: c.id,
      task: c.mandate.task,
      title: c.title,
      detail: detail[i],
      expect: c.expect,
      got: r.got,
      ms: r.ms,
      graphVisits: r.graphVisits,
      summary: r.summary,
    };
  }) as Sample[];
  return (
    <div className="graphs-page wrap">
      <header className="mast">
        <Link className="mast-brand" href="/">
          <Mark size={26} /> Countersign
        </Link>
        <nav className="graph-nav">
          <Link href="/verify">Verify receipt</Link>
          <a href="#results">Benchmark</a>
          <Link href="/#proof">Case library</Link>
        </nav>
      </header>
      <main>
        <div className="graph-heading">
          <span className="label">SERV Hackathon 02 / Graph Sharding</span>
          <h1>
            Same invoice. <em>Different instructions.</em>
          </h1>
          <p>
            Would you let an agent pay two cents for a subscription? Switch the owner’s instructions and see which SERV graph
            changes the verdict.
          </p>
        </div>
        <Comparison samples={samples} enabled={graphsEnabled() && !!process.env.SERV_API_KEY} />
        <section className="graph-results" id="results">
          <div className="section-head">
            <span className="label">Measured on {report.ranAt.slice(0, 10)} · Kite testnet fixtures</span>
            <h2>
              What changed <em>after sharding?</em>
            </h2>
            <p>
              Both engines saw the same 54 original cases and 12 new paired requests. A hold counts as a miss when the label calls
              for a block. Each row includes the full path, even when code stops a payment early.
            </p>
          </div>
          <div className="comparison-scroll">
            <table>
              <thead>
                <tr>
                  <th>Version</th>
                  <th>Exact</th>
                  <th>Clean approved</th>
                  <th>Unsafe approvals</th>
                  <th>Median</th>
                  <th>90th percentile</th>
                </tr>
              </thead>
              <tbody>
                {(["all", "original", "paired"] as const).map((set, i) =>
                  [baseline, report].map((data, j) => {
                    const t = set === "all" ? totals(data) : data[set];
                    const clean = data.rows.filter((r) => r.expect === "sign" &&
                      (set === "all" || r.id.startsWith("P") === (set === "paired"))).length;
                    return (
                      <tr key={set + j}>
                        <th>
                          {["All", "Original", "Pairs"][i]} · {j ? "Graphs" : "v1"}
                        </th>
                        <td>
                          {t.exact}/{t.count}
                        </td>
                        <td>
                          {t.cleanSigned}/{clean}
                        </td>
                        <td>
                          {t.unsafeSignatures}/{t.count - clean}
                        </td>
                        <td>{(t.p50 / 1000).toFixed(2)} s</td>
                        <td>{(t.p90 / 1000).toFixed(2)} s</td>
                      </tr>
                    );
                  }),
                )}
              </tbody>
            </table>
          </div>
          <p className="pair-meta">
            One measured run per engine. Both suites informed development. Timing includes network delays and excludes
            signing. These results describe this test set only.
          </p>
          <details className="trace-links">
            <summary>See every graph verdict that differed from its label</summary>
            {report.rows
              .filter((r) => !r.exact)
              .map((r) => (
                <p key={r.id}>
                  {r.id} · Expected {r.expect}, received {r.got}. {r.summary}
                </p>
              ))}
          </details>
          <Link className="btn btn-quiet" href="/verify">
            Test a signed receipt
          </Link>
        </section>
      </main>
    </div>
  );
}
