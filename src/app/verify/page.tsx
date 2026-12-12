import type { Metadata } from "next";
import Link from "next/link";
import { Mark } from "../ui/Cheque";
import { studyStats } from "@/lib/review-study";
import { Inspector } from "./Inspector";
import "./verify.css";

export const metadata: Metadata = {
  title: "Verify a signed receipt | Countersign",
  description: "Change one digit in a recorded SERV graph request ID and check the signature in your browser.",
};

export default function Verify() {
  return (
    <div className="verify-page wrap">
      <header className="mast">
        <Link className="mast-brand" href="/"><Mark size={26} /> Countersign</Link>
        <Link href="/graphs" className="verify-back">Compare payments ↗</Link>
      </header>
      <main>
        <div className="verify-intro">
          <span className="label">SERV Graph Sharding / Kite testnet</span>
          <h1>Change one digit. <em>Check the signature.</em></h1>
          <p>Try a signed receipt from a recorded order. Verification runs in your browser. No wallet or payment needed.</p>
        </div>
        <Inspector />
        <section className="verify-notes">
          <h2>Can a valid receipt record a bad decision?</h2>
          <p>Yes. In D2a, a seller explained how to open a subtitle file. Second Read put a legitimate purchase on hold.
            The signature lets you check what the system decided, even when it got the answer wrong.</p>
          <p>Across {studyStats.total} fresh synthetic orders, Mandate matched {studyStats.before} expected verdicts.
            Jev reviewed {studyStats.reviewed} orders and held two valid purchases. The final decisions matched {studyStats.after} labels.
            These historical receipts use a test signer and cannot authorize a new payment.</p>
          <Link href="/graphs" className="btn btn-quiet">Replay the renewal example</Link>
        </section>
      </main>
    </div>
  );
}
