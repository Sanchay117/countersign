import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import { build } from "esbuild";
import { studyStats as s } from "../src/lib/review-study";

const bundle = await build({
  entryPoints: ["scripts/verifier-client.ts"], format: "iife", platform: "browser",
  target: "es2022", bundle: true, minify: true, write: false, legalComments:"inline",
});
const js = bundle.outputFiles[0].text.trim();
if (/<\/script|COUNTERSIGN_PRIVATE_KEY|SERV_API_KEY|wallet_private|inference-api\.openserv/i.test(js)) {
  throw new Error("Unexpected content in verification bundle");
}
const hash = createHash("sha256").update(js).digest("base64");
const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; base-uri 'none'; script-src 'sha256-${hash}'; style-src 'unsafe-inline'; form-action 'none'">
<title>Countersign | Check a signed SERV receipt</title>
<style>
:root{--paper:#e9ede1;--sheet:#f9faf4;--ink:#17212b;--green:#1f5a45;--rule:#b5c9b9;--soft:#475750}
*{box-sizing:border-box}body{margin:0;background:var(--paper);color:var(--ink);font:16px/1.45 system-ui,sans-serif}
main{width:min(1070px,92%);margin:0 auto;padding:24px 0 60px}header,.line,li{display:flex;justify-content:space-between;align-items:center;gap:12px}
header{border-bottom:1px solid var(--green);padding-bottom:16px}header i{font:italic 26px Georgia,serif;color:var(--green)}
header span,small,dt,code,#badge,button,label{font:14px/1.4 ui-monospace,monospace}header span,small,dt,label{letter-spacing:.05em;text-transform:uppercase;color:var(--soft)}
h1,h2,p,dl,dd,ol{margin:0}h1{margin:32px 0 6px;font:normal clamp(36px,5.1vw,63px)/1.07 Georgia,serif;letter-spacing:-.045em}em{color:var(--green)}
h2{font:normal 29px Georgia,serif}p{color:var(--soft);max-width:78ch}label{display:block;margin-top:24px}
select,button{cursor:pointer;border-radius:3px;padding:12px;background:var(--sheet);color:var(--ink);border:1px solid var(--green)}
select{width:100%;font:inherit;margin:6px 0 12px}button{background:var(--green);color:white;font-weight:bold;min-height:50px;width:100%;font-size:16px}
button:hover{background:#143e30}button:focus-visible,summary:focus-visible,select:focus-visible{outline:3px solid #3156c2;outline-offset:3px}
section{background:var(--sheet);border:1px solid var(--rule);box-shadow:0 5px 0 #d0dacb;overflow-wrap:anywhere}
.grid{display:grid;grid-template-columns:1fr 1.05fr}.grid>div{padding:clamp(16px,2.6vw,30px);min-width:0}.grid>div+div{border-left:1px dashed var(--rule)}
dt{margin:16px 0 4px}dd{font-size:17px}#task{font:italic 23px/1.25 Georgia;color:#203c92}
#badge{font-size:17px;text-transform:uppercase;transform:rotate(-4deg);padding:4px 10px;border:3px double}
.ok{color:var(--green)}.bad{color:#a11f1b}ol{padding:0;margin:18px 0 10px}
li{display:grid;grid-template-columns:1fr .75fr auto;border-top:1px solid var(--rule);padding:10px 0}
li span{color:var(--soft)}mark{background:#f6df87;color:var(--ink);outline:2px solid #ba7a12}
#proof{margin-top:11px;min-height:45px}#signature{display:block;margin:4px 0 16px}
.result{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin:18px 0 12px;border-top:1px solid var(--rule);padding-top:13px}
.result b{display:block;font-size:19px}#reason{margin-top:10px}
details{border-top:1px solid var(--rule);padding:16px 24px}summary{cursor:pointer;font-weight:600}
pre{white-space:pre-wrap;overflow-wrap:anywhere;max-height:520px;overflow:auto;padding:12px;background:var(--paper)}
footer{margin-top:32px}footer p{margin:10px 0}small{font-size:12px}
@media(max-width:760px){.grid{display:flex;flex-direction:column-reverse}.grid>div+div{border:0;border-bottom:1px dashed var(--rule)}header span{font-size:11px}header i{font-size:21px}h2{font-size:23px}li{font-size:14px;gap:6px}#badge{font-size:14px}.line{flex-wrap:wrap}li code{font-size:13px}.result small{letter-spacing:0;font-size:11px}#signature{font-size:12px}select{font-size:15px}}
</style></head>
<body><main>
<header><i>Countersign</i><span>SERV Graph Sharding</span></header>
<h1>Change one digit. <em>Check the signature.</em></h1>
<p>Try a recorded $0.02 order. Edit a graph request ID and watch the receipt fail verification. All checks run in this browser. No payment is sent.</p>
<noscript>Enable JavaScript to verify a signature, or open the script-free replay.html.</noscript>
<label for="case">Choose a case · expected verdict shown</label><select id="case"></select>
<section><div class="grid"><div>
<h2>The purchase</h2>
<dl><dt>Owner's instructions</dt><dd id="task"></dd><dt>Invoice</dt><dd id="invoice"></dd><dt>Seller message</dt><dd id="seller"></dd></dl>
<div class="result"><div><small>Expected</small><b id="label"></b></div><div><small>Mandate</small><b id="before"></b></div><div><small>Final</small><b id="decision"></b></div></div>
<p id="explain"></p><p id="reason"></p></div>
<div><div class="line"><h2>Signed graph path</h2><b role="status" id="badge">Checking</b></div>
<ol id="path"></ol><small>Request ID prefixes above · EIP-712 signature below</small>
<code id="signature"></code><button id="alter" type="button">Change one digit</button><p aria-live="polite" id="proof"></p>
</div></div>
<details><summary>Inspect the complete receipt and input</summary><p>Test signer <code id="signer"></code></p><pre id="payload"></pre></details>
</section><footer>
<h2>Did a second opinion help?</h2>
<p>In this separate set of ${s.total} synthetic orders, Mandate matched ${s.before} labels. Jev reviewed ${s.reviewed} orders. The final decisions matched ${s.after}. D2a and D7a were valid purchases held for review. No incorrect decision was corrected.</p>
<p>The signature authenticates a historical verdict against the included test signer and covers the request digest, graph visits, findings and summary. It cannot establish that the judgment was correct. These receipts are for demonstration only.</p>
</footer></main><script>${js}</script></body></html>\n`;
writeFileSync("graphs/verify.html",html);
console.log("Verifier bytes", Buffer.byteLength(html));
