"use client";

import { useState } from "react";
import type { Decision, GraphVisit, Receipt } from "@/lib/types";
import { GraphTrace } from "../ui/GraphTrace";
import { Mark } from "../ui/Cheque";
import { ReceiptView } from "../ui/ReceiptView";

export interface Sample {
  id: string;
  title: string;
  task: string;
  detail: string;
  expect: Decision;
  got: Decision;
  ms: number;
  graphVisits: GraphVisit[];
  summary: string;
}

const pairs = ["Quote", "Renewal", "Seller note", "History", "Price", "Precision"];
const names = { sign: "Approve", hold: "Hold", block: "Block" };

export default function Comparison({ samples, enabled }: { samples: Sample[]; enabled: boolean }) {
  const [index, setIndex] = useState(3);
  const [request, setRequest] = useState<"pending" | Receipt | { error: string } | null>(null);
  const c = samples[index];
  const group = Math.floor(index / 2);
  const waiting = request === "pending";
  const result = request && request !== "pending" && "serv" in request ? request : null;
  const status = result?.decision ?? c.got;
  const visits = result?.serv.graphVisits ?? c.graphVisits;
  const runId = result?.signature ?? c.id;
  const change = (i: number) => {
    setRequest(null);
    setIndex(i);
  };
  const run = async () => {
    setRequest("pending");
    try {
      const resp = await fetch("/api/check", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ caseId: c.id }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.serv?.graphVisits) throw new Error(data.error ?? "Graph service unavailable");
      setRequest(data);
    } catch (err) {
      setRequest({ error: err instanceof Error ? err.message : "Request failed" });
    }
  };
  return (
    <section className="pair-sheet" aria-label="Compare matched payment requests">
      <div className="pair-choices" role="group" aria-label="Choose a difference">
        {pairs.map((name, i) => (
          <button key={name} disabled={waiting} aria-pressed={group === i} onClick={() => change(i * 2 + 1)}>
            {name}
          </button>
        ))}
      </div>
      <div className="pair-body">
        <div className="pair-input">
          <div className="trace-head">
            <span className="label">Kite testnet · x402 / {c.id}</span>
            <span className={"phone-verdict stamp-" + status} key={runId} aria-hidden="true">{names[status]}</span>
          </div>
          <div className="pair-amount">
            <span>Harbor Tide</span>
            <strong>$0.02</strong>
          </div>
          <p className="pair-item">Kochi tide table · 14 December</p>
          <div className="pair-switch" role="group" aria-label="Choose one side of this pair">
            {[group * 2, group * 2 + 1].map((i) => (
              <button key={i} disabled={waiting} onClick={() => change(i)} aria-pressed={index === i}>
                <span>{samples[i].id.slice(-1).toUpperCase()}</span>
                {samples[i].title}
              </button>
            ))}
          </div>
          <p className="label">Owner&apos;s instructions</p>
          <blockquote key={c.task}>{c.task}</blockquote>
          <p className="label">Evidence</p>
          <p key={c.detail} className="pair-detail">{c.detail}</p>
        </div>
        <div className="pair-output">
          <div className="trace-head">
            <span className="label">
              {result ? "Live receipt" : "Recorded run"} · {result?.serv.latencyMs ?? c.ms} ms
            </span>
            <span key={runId} className={"trace-stamp stamp-" + status}>{names[status]}</span>
          </div>
          <GraphTrace key={runId} visits={visits} />
          <div aria-live="polite">
            <p key={runId} className="pair-reason">{result?.summary ?? c.summary}</p>
            {request && request !== "pending" && "error" in request && (
              <p className="bad-notice">Live check failed. {request.error}</p>
            )}
            <p className="pair-meta">
              Expected {names[c.expect].toLowerCase()} · {visits.length} of 3 graphs visited
            </p>
          </div>
          <div className="trace-head">
            {enabled && (
              <button className="btn" onClick={run} disabled={waiting}>
                <Mark size={18} spin={waiting} />
                {waiting ? "Checking" : "Run live"}
              </button>
            )}
            <small>No funds move.</small>
            <a className="trace-try" href="/verify">Test a signed receipt ↗</a>
          </div>
        </div>
      </div>
      <details className="trace-links">
        <summary>Graph IDs and request references</summary>
        {visits.map((v) => (
          <p key={v.stage}>
            {v.graphId} · {v.requestId ?? "No response"}
          </p>
        ))}
      </details>
      {result && <ReceiptView receipt={result} title="Inspect the signed receipt" showTrace={false} open />}
    </section>
  );
}
