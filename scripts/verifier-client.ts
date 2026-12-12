import { attemptDigest, verifyReceipt } from "../src/lib/receipt";
import { studyRows, studySigner } from "../src/lib/review-study";
import type { Decision } from "../src/lib/types";

const get = (id: string) => document.getElementById(id)!;
const choose = get("case") as HTMLSelectElement;
const action = get("alter") as HTMLButtonElement;
const words: Record<Decision,string> = { sign: "Approve", block: "Block", hold: "Hold" };
for (const row of studyRows) {
  choose.add(new Option(row.id+" · "+row.family+" · "+words[row.expect], row.id));
}
choose.value = "D1b";
let altered = false;
let generation = 0;

async function render() {
  const current = ++generation;
  const row = studyRows.find(r => r.id === choose.value)!;
  const receipt = structuredClone(row.receipt);
  const visits = receipt.serv.graphVisits!;
  const focus = visits.at(-1)!;
  const original = focus.requestId!;
  const changed = original[7] === "0" ? "1" : "0";
  if (altered) focus.requestId = original.slice(0,7) + changed + original.slice(8);
  action.textContent = altered ? "Restore original ID" : "Change one digit";
  get("task").textContent = row.mandate.task;
  get("invoice").textContent = row.attempt.challenge.description!;
  get("seller").textContent = row.attempt.context!;
  get("label").textContent = words[row.expect];
  get("explain").textContent = row.why;
  get("decision").textContent = words[row.after];
  get("before").textContent = words[row.before];
  get("reason").textContent = receipt.summary;
  get("path").replaceChildren(...visits.map((v,i) => {
    const li = document.createElement("li");
    const title = document.createElement("b");
    title.textContent = ["Paywall", "Mandate", "Second Read"][i];
    const status = document.createElement("span");
    status.textContent = v.result;
    const id = document.createElement("code");
    id.textContent = v.requestId!.slice(0,7);
    const digit = document.createElement(v===focus ? "mark":"span");
    digit.textContent = v.requestId![7];
    id.append(digit);
    li.append(title,status,id);
    return li;
  }));
  get("payload").textContent = JSON.stringify({mandate:row.mandate,attempt:row.attempt,receipt}, null, 2);
  get("signature").textContent = receipt.signature.slice(0,16)+"…"+receipt.signature.slice(-12);
  get("signer").textContent = studySigner;
  const badge = get("badge");
  badge.textContent = "Checking";
  const matches = receipt.attemptDigest === attemptDigest(row.mandate,row.attempt);
  const valid = matches && await verifyReceipt(receipt, studySigner);
  if (current !== generation) return;
  badge.textContent = valid ? "Verified" : "Invalid";
  badge.className = valid ? "ok" : "bad";
  get("proof").textContent = valid ? "The signed trace and request match the study record." :
    "The signature is unchanged. The graph reference no longer matches the signed trace.";
}
function update() {
  render().catch(() => {
    get("badge").textContent = "Unavailable";
    get("badge").className = "bad";
    get("proof").textContent = "Verification could not run. Open the file in a current browser.";
  });
}
choose.onchange = () => { altered = false; update(); };
action.onclick = () => { altered = !altered; update(); };
update();
