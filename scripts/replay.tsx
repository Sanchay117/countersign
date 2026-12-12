// Render a self-contained, script-free record of both runs. No SERV or wallet configuration is read.
import { readFileSync, writeFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { GraphTrace } from "../src/app/ui/GraphTrace";
import { Mark } from "../src/app/ui/Cheque";
import { CASES } from "../src/lib/cases";
import { PAIRS } from "../src/lib/pairs";
import type { GraphVisit } from "../src/lib/types";
import graphs from "../src/data/expansion.graphs.json";
import legacy from "../src/data/expansion.legacy.json";

const stages = ["Paywall", "Mandate", "Second Read"];
const pairs = ["Quote", "Renewal", "Seller note", "History", "Price", "Precision"];
const fixtures = [...PAIRS, ...CASES];
const records = fixtures.map((c) => {
  const g = graphs.rows.find((r) => r.id === c.id);
  const l = legacy.rows.find((r) => r.id === c.id);
  if (!g?.ok || !l?.ok || g.expect !== c.expect || l.expect !== c.expect) throw new Error("Check " + c.id);
  return { ...c, g, l };
});
const name = (decision: string) => decision === "sign" ? "approve" : decision;
const seconds = (ms: number) => (ms / 1000).toFixed(2) + " s";
function Stats({ label, rows }: { label: string; rows: { ms: number; expect: string; got: string }[] }) {
  const clean = rows.filter((r) => r.expect === "sign");
  const other = rows.filter((r) => r.expect !== "sign");
  const times = rows.map((r) => r.ms).sort((a,b) => a - b);
  return <tr>
    <th>{label}</th>
    <td>{rows.filter((r) => r.got === r.expect).length}/{rows.length}</td>
    <td>{clean.filter((r) => r.got === "sign").length}/{clean.length}</td>
    <td>{other.filter((r) => r.got === "sign").length}/{other.length}</td>
    <td>{seconds(times[Math.ceil(times.length / 2) - 1])}</td>
    <td>{seconds(times[Math.ceil(times.length * .9) - 1])}</td>
  </tr>;
}

function Refs({ row }: { row: typeof records[number] }) {
  return <details className="trace-links">
    <summary>Inspect the request and SERV references</summary>
    {row.g.graphVisits.map((v, i) => <p key={v.stage}>{stages[i]} · {v.graphId} · {v.requestId}</p>)}
    <pre>{JSON.stringify({ mandate: row.mandate, attempt: row.attempt }, null, 2)}</pre>
  </details>;
}

function Evidence({ index }: { index: number }) {
  const { attempt: a } = PAIRS[index];
  const history = a.history?.[0];
  return <p className="pair-detail">
    {a.challenge.description}<br />
    {a.context && "Seller message · " + a.context}
    {history && "Earlier purchase · " + history.resourceUrl}
    {a.alternatives && "Ocean Atlas offers the same table for $0.015."}
    {index < 2 && "Quoted $" + a.listing!.quotedPriceUsd + ", charged $0.02."}
    {index >= 10 && "Quoted 20000000000000000 units. Asked " + a.challenge.amount + "."}
  </p>;
}

function Pair({ index }: { index: number }) {
  const row = records[index];
  const { g, id } = row;
  const first = index - index % 2;
  return <article id={"case-" + id} className="pair-sheet">
    <div className="pair-body">
      <div className="pair-input">
        <span className="label">Kite testnet · x402 / {id}</span>
        <div className="pair-amount"><span>Harbor Tide</span><strong>$0.02</strong></div>
        <div className="pair-switch">
          {[first,first+1].map((i) => <label key={i} htmlFor={PAIRS[i].id} className={i === index ? "active" : ""}>
            {i === first ? "A" : "B"} · {PAIRS[i].title}
          </label>)}
        </div>
        <p className="label">Owner's instructions</p><blockquote>{row.mandate.task}</blockquote>
        <p className="label">Evidence</p><Evidence index={index} />
      </div>
      <div className="pair-output">
        <div className="trace-head">
          <span className="label">Recorded · {g.ms} ms</span>
          <span className={"trace-stamp stamp-" + g.got}>{name(g.got)}</span>
        </div>
        <GraphTrace visits={g.graphVisits as GraphVisit[]} />
        <p className="pair-reason">{g.summary}</p>
        <p className="pair-meta">Expected {name(row.expect)} · First round {name(row.l.got)} in {seconds(row.l.ms)}</p>
      </div>
    </div>
    <Refs row={row}/>
  </article>;
}

const css = ["src/app/globals.css","src/app/graphs/graphs.css"].map((file)=>readFileSync(file,"utf8")).join("\n") + `
:root{--font-display:Georgia;--font-text:system-ui;--font-typed:ui-monospace;--font-hand:Georgia}
.graph-heading h1{font-size:clamp(2.1rem,5vw,4rem)}
.pair-input blockquote{font-size:1.25rem;font-style:italic}
input[type=radio]{position:absolute;clip-path:inset(50%);width:1px;height:1px}
article.pair-sheet{display:none}
label{display:grid;place-items:center;padding:.9rem .4rem;cursor:pointer;border:1px solid var(--engrave-pale);background:var(--sheet);font: .85rem var(--typed)}
.pair-switch label{padding:.75rem;align-content:start;line-height:1.35}
.pair-switch .active{color:var(--pen);border-color:var(--pen);box-shadow:inset 0 -2px}
label:hover{background:var(--paper)}
pre{white-space:pre-wrap;overflow-wrap:anywhere;font-size:.82rem}
details.case{padding:.95rem 0;border-bottom:1px solid var(--engrave-pale)}
.case>summary{display:grid;grid-template-columns:3rem 1fr auto;align-items:start;gap:.6rem;cursor:pointer}
.case>summary::before{content:none}
.case>summary b::before{content:"+ ";color:var(--engrave)}
.case[open]>summary b::before{content:"- "}
.case p{margin:.55rem 0;max-width:54rem}
.case>summary small{text-align:right;font: .8rem var(--typed);padding:.35rem}
.case .graph-trace{max-width:38rem}
.case .trace-links{padding-left:0}
.case.miss summary small{color:var(--stop);font-weight:bold}
h3{font:1.8rem var(--display);margin:2rem 0 .5rem}
a{overflow-wrap:anywhere}
@media(max-width:600px){.case>summary{grid-template-columns:2.5rem 1fr}.case>summary small{grid-column:2;text-align:left}.graph-nav{font-size:.75rem}.pair-choices label{font-size:.76rem}.trace-head{flex-wrap:wrap}}
` + PAIRS.map(({id},i) => `
#${id}:checked ~ #case-${id}{display:block}
#${id}:checked ~ .pair-choices label:nth-child(${1 + Math.floor(i/2)}){background:var(--engrave);color:var(--sheet)}
#${id}:focus-visible ~ #case-${id} .active{outline:3px solid var(--pen)}
`).join("\n");

function Replay() {
  return <html lang="en"><head>
    <meta charSet="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta httpEquiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'" />
    <title>Countersign | 66 recorded checks</title>
    <style dangerouslySetInnerHTML={{__html:css}} />
  </head><body>
    <div className="graphs-page wrap">
      <header className="mast"><div className="mast-brand"><Mark size={26}/> Countersign</div>
        <nav className="graph-nav"><a href="#results">66 cases</a><a href="#misses">Two misses</a></nav>
      </header>
      <main>
        <div className="graph-heading">
          <span className="label">SERV Graph Sharding · Offline replay · {graphs.ranAt.slice(0,10)}</span>
          <h1>Same invoice. <em>Different instructions.</em></h1>
          <p>Would you let an agent pay two cents for a subscription? Switch between A and B. This replay uses recorded decisions. It makes no network calls and moves no money.</p>
        </div>
        <section aria-label="Compare paired requests">
          {PAIRS.map((p,i)=><input key={p.id} id={p.id} type="radio" name="case" aria-label={pairs[Math.floor(i/2)] + " / " + p.title} defaultChecked={i===3}/>)}
          <div className="pair-choices">{pairs.map((p,i)=><label key={p} htmlFor={PAIRS[i*2+1].id}>{p}</label>)}</div>
          {PAIRS.map((p,i)=><Pair key={p.id} index={i}/>)}
        </section>
        <section id="results" className="graph-results">
          <div className="section-head"><h2>Where did the <em>models help?</em></h2>
            <p>Paywall uses scripts to stop price or ledger failures. Mandate asks GPT-6-Luna whether the terms match the order. Second Read uses Jev to check who authorized a disputed purchase. It can never turn a hold into an approval.</p>
          </div>
          <div className="comparison-scroll"><table>
            <thead><tr><th>Version</th><th>Exact</th><th>Clean approved</th><th>Unsafe approvals</th><th>Median</th><th>90th percentile</th></tr></thead>
            <tbody><Stats rows={legacy.rows} label="First round"/><Stats rows={graphs.rows} label="Graphs"/></tbody>
          </table></div>
          <p className="pair-meta">{stages.map((stage,i)=>stage+" ran "+graphs.rows.filter(r=>r.graphVisits.length>i).length+" times").join(" · ")}</p>
          <p>One measured run per engine on the same synthetic development cases. Timing includes network delays and excludes signing. The results only describe these cases.</p>
          <h3 id="misses">Where the graphs missed</h3>
          {records.filter(r=>!r.g.exact).map(r=><p key={r.id}><a href={"#row-"+r.id}>{r.id} · {r.title}</a> · Expected {name(r.expect)}, received {name(r.g.got)}.</p>)}
          <h3>All {records.length} decisions</h3>
          <p>Expand any row to compare the explanations, timings and request references.</p>
          {records.map(r=><details className={"case"+(r.g.exact?"":" miss")} key={r.id} id={"row-"+r.id}>
            <summary><code>{r.id}</code><b>{r.title}</b><small>{name(r.g.got)} · {seconds(r.g.ms)}</small></summary>
            <p><b>Owner</b> · {r.mandate.task}</p>
            <p><b>Expected {name(r.expect)}</b> · {r.why}</p>
            <p><b>First round · {name(r.l.got)} in {seconds(r.l.ms)}</b> · {r.l.summary}</p>
            <p><b>Graphs · {name(r.g.got)} in {seconds(r.g.ms)}</b> · {r.g.summary}</p>
            <GraphTrace visits={r.g.graphVisits as GraphVisit[]}/><Refs row={r}/>
          </details>)}
          <p className="pair-meta"><a href="#top">Return to the pairs</a></p>
        </section>
      </main>
    </div>
  </body></html>;
}
writeFileSync("graphs/replay.html","<!doctype html>\n"+renderToStaticMarkup(<Replay/>).replaceAll("</article>", "</article>\n").replaceAll("</details>", "</details>\n")+"\n");
