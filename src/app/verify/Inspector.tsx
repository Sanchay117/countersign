"use client";

import { useEffect, useMemo, useState } from "react";
import { studyRows, studySigner } from "@/lib/review-study";
import { attemptDigest, verifyReceipt } from "@/lib/receipt";
import { Mark } from "../ui/Cheque";

const words = { sign: "Approve", hold: "Hold", block: "Block" };
const stages = { paywall: "Paywall", mandate: "Mandate", review: "Second Read" };
type Result = "Verified" | "Invalid" | "Unavailable";

export function Inspector() {
  const [selected, setSelected] = useState("D2a");
  const [altered, setAltered] = useState(false);
  const [checked, setChecked] = useState<Result | null>(null);
  const row = studyRows.find((r) => r.id === selected)!;
  const receipt = useMemo(() => {
    const copy = structuredClone(row.receipt);
    if (altered) {
      const last = copy.serv.graphVisits!.at(-1)!;
      const id = last.requestId!;
      last.requestId = id.slice(0, 7) + (id[7] === "0" ? "1" : "0") + id.slice(8);
    }
    return copy;
  }, [row, altered]);
  const visits = receipt.serv.graphVisits!;
  const prefix = visits.at(-1)!.requestId!.slice(0, 8);

  useEffect(() => {
    let active = true;
    async function check() {
      const matches = receipt.attemptDigest === attemptDigest(row.mandate, row.attempt);
      const valid = matches && await verifyReceipt(receipt, studySigner);
      if (active) setChecked(valid ? "Verified" : "Invalid");
    }
    check().catch(() => { if (active) setChecked("Unavailable"); });
    return () => { active = false; };
  }, [receipt, row]);

  return (
    <>
      <div className="proof-choice">
        <label htmlFor="receipt-case" className="label">Recorded order</label>
        <select id="receipt-case" value={selected} onChange={(e) => {
          if (selected === e.target.value) return;
          setChecked(null);
          setAltered(false);
          setSelected(e.target.value);
        }}>
          {studyRows.map((r) => <option value={r.id} key={r.id}>{r.id} · {r.family}</option>)}
        </select>
      </div>
      <section className="proof-desk" aria-label="Test a signed graph path">
        <div className="proof-order" key={row.id}>
          <div className="proof-top">
            <h2>{row.family}</h2><strong className="typed">${row.receipt.facts.amountUsd}</strong>
          </div>
          <dl>
            <dt className="label">Owner’s instructions</dt>
            <dd className="order-task">{row.mandate.task}</dd>
            <dt className="label">Seller message</dt>
            <dd>“{row.attempt.context}”</dd>
          </dl>
          <div className="recorded-verdict">
            <span><small>Expected</small>{words[row.expect]}</span>
            <span><small>Mandate</small>{words[row.before]}</span>
            <span><small>Final</small>{words[row.after]}</span>
          </div>
          <p>{row.why} {row.receipt.summary}</p>
        </div>
        <div className="proof-check" data-result={checked}>
          <Mark size={310} className="proof-watermark" />
          <div className="proof-top">
            <h2>Signed graph path</h2>
            <span className="verify-result" role="status"><b key={checked ?? "pending"}>{checked ?? "Checking"}</b></span>
          </div>
          <ol key={row.id} className="proof-path" aria-label="Graph visits and request ID prefixes">
            {visits.map((v) => (
              <li key={v.stage}>
                <span>{stages[v.stage]}</span>
                <span>{v.result === "sign" ? "approve" : v.result}</span>
                <code>{v.requestId!.slice(0, 8)}</code>
              </li>
            ))}
          </ol>
          <div className="prefix-label">{stages[visits.at(-1)!.stage]} / Request ID prefix</div>
          <div className="proof-prefix" aria-label={prefix}>
            {Array.from(prefix).map((digit, i) =>
              <span aria-hidden="true" key={i + digit}>{digit}</span>
            )}
          </div>
          <div className="proof-sig">EIP-712 <code>{receipt.signature.slice(0,10)}…{receipt.signature.slice(-8)}</code></div>
          <button className="btn change-id" type="button" onClick={() => {
            setChecked(null);
            setAltered(!altered);
          }}>{altered ? "Restore original ID" : "Change one digit"}</button>
          <p className="proof-message" aria-live="polite">
            {checked === "Verified" && "The order and signed graph path match."}
            {checked === "Invalid" && "The signature stayed the same. The graph request ID changed."}
            {checked === "Unavailable" && "Verification could not run in this browser."}
          </p>
        </div>
      </section>
      <details className="inspect-data">
        <summary>Inspect the full order and receipt</summary>
        <p>Test signer <code>{studySigner}</code></p>
        <pre>{JSON.stringify({ mandate: row.mandate, attempt: row.attempt, receipt }, null, 2)}</pre>
      </details>
    </>
  );
}
