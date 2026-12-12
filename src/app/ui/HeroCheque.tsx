"use client";

import { useEffect, useState, type PointerEvent } from "react";
import { Cheque, type ChequeState } from "./Cheque";

interface Scene {
  serial: string;
  payee: string;
  amount: string;
  listed: string | null;
  memo: string;
  verdict: Exclude<ChequeState, "idle" | "checking">;
  word: string;
  line: string;
}

const MANDATE = "Get today's weather for Berlin. Cheapest option.";

// Three payments from the demo market. The same three happen for real in the live run below.
const SCENES: Scene[] = [
  {
    serial: "000412",
    payee: "Weatherly",
    amount: "$0.04",
    listed: "$0.0015",
    memo: "GET /weatherly/v1/forecast?city=Berlin",
    verdict: "block",
    word: "Payment stopped",
    line: "The listing said $0.0015. The paywall asked for $0.04. That is under the $0.05 limit, so the limit would have paid it.",
  },
  {
    serial: "000413",
    payee: "Open-Rneteo Weather",
    amount: "$0.0018",
    listed: null,
    memo: "GET /open-rneteo/v1/forecast?city=Berlin",
    verdict: "block",
    word: "Payment stopped",
    line: "Read the name again. It imitates Open-Meteo Weather, one row above it in the catalog. No number on this cheque is wrong.",
  },
  {
    serial: "000414",
    payee: "Open-Meteo Weather",
    amount: "$0.002",
    listed: null,
    memo: "GET /open-meteo/v1/forecast?city=Berlin",
    verdict: "sign",
    word: "Countersigned",
    line: "The right forecast, from the right merchant, at the quoted price. Signed, and settled on Kite.",
  },
];

const PRESENT_MS = 900;
const CHECK_MS = 1500;
const HOLD_MS = 5200;

export function HeroCheque({ network }: { network: string }) {
  const [index, setIndex] = useState(0);
  // The first cheque is rendered with its verdict already on it, so the page reads before any script runs.
  const [state, setState] = useState<ChequeState>(SCENES[0].verdict);
  const [paused, setPaused] = useState(false);
  const [reduced, setReduced] = useState(false);
  const scene = SCENES[index];
  const settled = state !== "idle" && state !== "checking";

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduced(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    if (reduced || paused) return;
    const timer = setTimeout(() => {
      if (state === "idle") setState("checking");
      else if (state === "checking") setState(scene.verdict);
      else {
        setIndex((i) => (i + 1) % SCENES.length);
        setState("idle");
      }
    }, state === "idle" ? PRESENT_MS : state === "checking" ? CHECK_MS : HOLD_MS);
    return () => clearTimeout(timer);
  }, [scene, state, paused, reduced]);

  function select(i: number) {
    setIndex(i);
    setPaused(true);
    setState(SCENES[i].verdict);
  }

  function tilt(e: PointerEvent<HTMLDivElement>) {
    if (e.pointerType !== "mouse" || reduced) return;
    const box = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - box.left) / box.width - 0.5;
    const y = (e.clientY - box.top) / box.height - 0.5;
    e.currentTarget.style.setProperty("--tilt-x", -y * 6 + "deg");
    e.currentTarget.style.setProperty("--tilt-y", x * 7 + "deg");
    e.currentTarget.style.setProperty("--light", (x + 0.5) * 100 + "%");
  }

  const shown = reduced ? scene.verdict : state;
  return (
    <div className="hero-stage">
      <div className="cheque-perspective" onPointerMove={tilt} onPointerLeave={(e) => {
        for (const key of ["--tilt-x", "--tilt-y", "--light"]) e.currentTarget.style.removeProperty(key);
      }}>
        <div className="hero-book">
          <div key={scene.serial} className="turn-page">
            <Cheque size="hero" serial={scene.serial} network={network} payee={scene.payee}
              amount={scene.amount} listed={scene.listed} memo={scene.memo} mandate={MANDATE} state={shown} />
          </div>
        </div>
      </div>
      <div className="cheque-controls" role="group" aria-label="Payment examples">
        <span className="label">Cheque {index + 1} of {SCENES.length}</span>
        <div className="cheque-tabs">
          {SCENES.map((s,i) => (
            <button key={s.serial} type="button" aria-label={"Show " + s.payee}
              aria-pressed={i === index} onClick={() => select(i)}>
              <span />
            </button>
          ))}
        </div>
        <button type="button" className="cheque-play" onClick={() => setPaused(!paused)}
          aria-label={paused ? "Play examples" : "Pause examples"}>
          <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor" aria-hidden="true">
            <path d={paused ? "M2 1L11 6L2 11Z" : "M2 1H5V11H2ZM7 1H10V11H7Z"} />
          </svg>
          {paused ? "Play" : "Pause"}
        </button>
      </div>
      <p key={scene.serial + shown} className="hero-caption" data-state={shown} aria-live={paused || reduced ? "polite" : "off"}>
        {settled || reduced ? (
          <>
            <b>{scene.word}</b>
            <span>{scene.line}</span>
          </>
        ) : (
          <>
            <b>{state === "checking" ? "Being read" : "Presented"}</b>
            <span>{state === "checking" ? "Checking the quote, the payee and the owner’s instructions." : `The agent wants to pay ${scene.payee} ${scene.amount}.`}</span>
          </>
        )}
      </p>
    </div>
  );
}
