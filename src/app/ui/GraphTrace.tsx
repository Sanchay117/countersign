import type { GraphVisit } from "@/lib/types";

const steps = [
  ["paywall", "Paywall", "Script", "Compare six exact checks"],
  ["mandate", "Mandate", "GPT-6-Luna + script", "Read the terms and the task"],
  ["review", "Second Read", "Jev + script", "Check who authorized it"],
] as const;

export function GraphTrace({ visits }: { visits: GraphVisit[] }) {
  return (
    <ol className="graph-trace" aria-label="SERV execution path">
      {steps.map(([stage, title, model, job], i) => {
        const visit = visits.find((v) => v.stage === stage);
        return (
          <li key={stage} className={visit ? "visited" : "skipped"}>
            <span className="trace-id">0{i + 1}</span>
            <div>
              <b>{title}</b>
              <small>
                {model} · {job}
              </small>
            </div>
            <div className="trace-stats">
              <span>{visit?.result ?? "skipped"}</span>
              {visit && (
                <small>
                  {visit.ms} ms{" "}
                  {visit.inputTokens !== undefined && visit.outputTokens !== undefined
                    ? " · " + (visit.inputTokens + visit.outputTokens).toLocaleString("en-US") + " tokens"
                    : ""}
                </small>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
