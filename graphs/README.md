# Countersign on SERV Graphs

Use **Download raw file** on [replay.html](replay.html) and open it locally. Start with **Renewal** and switch the owner from one download to a monthly subscription. The merchant, invoice and amount are identical. Then try **Seller note** and **Precision**. Each recorded path includes the graph IDs and request references. Expand any of the 66 rows to compare the original and graph verdicts. Run `npm run replay` to regenerate the file from the saved results.

In the [local application](http://localhost:3210/graphs), **Run live** submits the selected fixture to Countersign and returns a signed verdict. No wallet transfer takes place in this view.

## Three graphs before a signature

| Graph | Generated steps | Input and output |
| --- | --- | --- |
| 01 [Paywall](paywall.txt) | Four scripts validate the token, check the ledger, compare the invoice and route the result. | [Ledger](paywall.input.json) to [six checks and a route](paywall.output.json) |
| 02 [Mandate](mandate.txt) | GPT-6-Luna reads five findings together. A script combines them. | [Case file](mandate.input.json) to [five reasons and a decision](mandate.output.json) |
| 03 [Second Read](review.txt) | Jev classifies the source of authority. A script maps its answer to a restriction. | [Independent evidence](review.input.json) to [source and action](review.output.json) |

The [orchestrator](../src/lib/graphs.ts) calls the graphs in order. Each receives only what it needs. Paywall gets atomic amounts as digit strings and never sees seller prose. A failed check stops the request. On a valid rail, a quote missed by a single atomic unit is enough. Countersign independently validates the six outputs with integer math. If the token is unknown, Paywall can compare the raw digits while the wallet refuses to value the quote. Both must block.

Mandate compares the order with the invoice. It gets code-computed ratios for each alternative and determines whether the products are equivalent. The wallet recomputes the verdict from all five statuses. A missing finding, a tool call, an inconsistent decision or a service failure cannot approve payment.

A hold or an external context message triggers Second Read unless the request is already blocked. The reviewer sees the original task, invoice and messages without the previous verdict. It can preserve or restrict a decision. When only the origin of an otherwise matching order is disputed, the owner retains the decision. A review never upgrades a hold to approval.

The same evaluator backs the x402 payment hook, the paid check service and the demo. Signing stays in the application. Its EIP-712 policy field commits to the graph visits, findings and summary. Verify against a trusted signer, verify the attempt digest and enforce expiry before relying on a receipt. A signature attests to what this instance decided. It does not establish that the model was correct or that a merchant delivered.

## Reproduce

1. Open [SERV Graphs](https://console.openserv.ai/graphs). Create each graph using its text file, strict input and the corresponding input and output JSON schemas. Use the default GPT-6-Luna agent and Jev decisions. No tools are required. Check the generated steps against the table. A new generation may differ.
2. Use your own organization's graph IDs. Put these values in an untracked `.env.local` in the project root.

```dotenv
SERV_API_KEY=
SERV_GRAPH_PAYWALL=
SERV_GRAPH_MANDATE=
SERV_GRAPH_REVIEW=
KITE_NETWORK=testnet
```

3. With Node 24, run `npm ci`, `npm test`, then `npm run dev`. Open [the local comparison](http://localhost:3210/graphs). The recorded comparison works without a key. Live calls consume SERV credits. The console may reserve more than the final cost. The deployed graph IDs are scoped to the project workspace.
4. Run the commands below to check the service. The first runs three cases without replacing recorded data. The next two run all 66 cases and write the comparison only after a complete run without service errors.

```sh
npm run compare -- graphs P1b P2a P3b
npm run compare -- legacy
npm run compare -- graphs
```

Graph runs use the [SERV Responses API](https://console.openserv.ai/graphs/docs#api). The graph ID is the model and the JSON input is serialized into instructions. The response schema belongs to the graph. Set `SERV_ENGINE=legacy` only to explicitly restore the original application path. Graph errors never trigger an automatic switch.

## What the split changed

In the 12 December 2026 comparison, Paywall ran on all 66 requests and reported zero model tokens. It rejected 12 requests before any model ran. Mandate saw 54 and Second Read saw seven, for 127 graph calls. Compare [the 66 original-engine decisions](../src/data/expansion.legacy.json) with [the 66 graph traces](../src/data/expansion.graphs.json).

| Engine | Exact labels | Clean approved | Approved despite a block or hold label | Median | 90th percentile |
| --- | ---: | ---: | ---: | ---: | ---: |
| First round | 65/66 | 20/20 | 0/46 | 5.843 s | 7.911 s |
| Three graphs | 64/66 | 19/20 | 0/46 | 4.908 s | 6.977 s |

Both engines blocked H02, a regional bundle that should have gone to the owner for a decision. The graphs also held L07, a legitimate specialist surf report. Both matched all 12 paired labels. The pairs alone took slightly longer with graphs (4.908 s median versus 4.852 s).

An early version sent ordinary agent notes to the independent reviewer. It approved only six of the original 14 clean orders. We narrowed the review to holds and external context and clarified the handling of individual readings in a series. The final run approved 13 of those 14. Several things changed between runs, so we cannot attribute the difference to one change.

## Did independent review help?

In the original comparison Jev reviewed seven orders and preserved every Mandate decision. The two versions also stopped the same 12 orders before a language model ran. Total reported input and output tokens rose from 143,986 to 149,272. The timing result alone cannot establish a cost advantage.

We froze [24 additional cases and their labels](https://github.com/Sanchay117/countersign/commit/196b2b8) before running a separate test. Each of eight orders has three variants, one authorized, one uncertain and one forbidden. The owner and price stay fixed within a family. We varied the terms and seller message. All 24 passed the ledger checks. A single pass through the unchanged graphs captured Mandate's verdict before review and the final decision in the same receipt. This avoids comparing two different model samples.

| Stage | Exact | Clean approved | Unsafe approvals |
| --- | ---: | ---: | ---: |
| Before Second Read | 24/24 | 8/8 | 0/16 |
| After Second Read | 22/24 | 6/8 | 0/16 |

Eight blocks stopped before review. Of the 16 reviews, 14 preserved the first verdict and two changed a valid approval to a hold. D2a gave playback directions for captions. D7a mentioned a past draft while offering the final report. Jev labelled the authority unclear in both cases. The median review call took 729 ms. This test found extra friction and no corrections. A useful next experiment would compare a narrower review trigger on new cases.

### Check the evidence

1. Open the [interactive verifier](https://raw.githack.com/Sanchay117/countersign/main/graphs/verify.html) or download [verify.html](verify.html). Change the last highlighted digit in the displayed request ID prefix and restore it. The signature stays fixed. The app recomputes the signed policy commitment and verifies the receipt against the experiment's public signer.
2. Run `npm run verify:review` for independent checks against the [24 archived receipts](../src/data/expansion.review.json). The tests check the frozen data digest, labels, stage order, unique references, input digests, signature integrity and changes to verdicts. These are historical records from an ephemeral signer. They do not authorize payments or independently authenticate SERV.
3. To repeat the experiment with SERV credits, run `npm run review`. It writes a timestamped file locally under `proof/` and never replaces the original. To rebuild the offline verifier from the published data, run `npm run build:verifier`.

## Measurement limits

The 54 original fixtures and [six pairs](../src/lib/pairs.ts) are synthetic test cases with labels fixed before execution. We used them during development. The prompts receive neither case IDs nor labels. We record each engine separately in case order. Wall time includes network requests, excludes the receipt signature, and uses the nearest-rank percentile. Other traffic and model variation affect timing. Input and output counts are reported by the provider. They do not include all possible billing overheads. We do not infer dollar savings from them.

These runs use fixture timestamps and example domains. Production integrations need independently authenticated instructions, trusted session clocks, durable spending state and verified merchant identity. Treat all inputs as information shared with SERV. Use synthetic, non-sensitive data for the demo.
