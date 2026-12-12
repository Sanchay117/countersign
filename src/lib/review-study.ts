import data from "../data/expansion.review.json";
import { REVIEW_CASES } from "./review-cases";
import type { Decision, Receipt } from "./types";

export const studySigner = data.signer as `0x${string}`;
export const studyRows = REVIEW_CASES.map((fixture, index) => {
  const row = data.rows[index];
  if (fixture.id !== row?.id) throw new Error("Review record out of order");
  const receipt = row.receipt as Receipt;
  const visits = receipt.serv.graphVisits!;
  if (visits[1]?.stage !== "mandate" || receipt.serv.error) throw new Error("Missing Mandate result");
  const before = visits[1].result as Decision;
  const after = receipt.decision;
  return { ...fixture, receipt, before, after, review: visits[2], changed: before !== after };
});

const times = studyRows.flatMap(r => r.review ? [r.review.ms] : []).sort((a,b) => a-b);
export const studyStats = {
  total: studyRows.length,
  reviewed: times.length,
  p50: times[Math.ceil(times.length / 2) - 1],
  before: studyRows.filter(r => r.before === r.expect).length,
  after: studyRows.filter(r => r.after === r.expect).length,
  changed: studyRows.filter(r => r.changed).length,
  fixed: studyRows.filter(r => r.changed && r.after === r.expect).length,
  introduced: studyRows.filter(r => r.changed && r.before === r.expect).length,
};
