# Final hackathon pitch deck verification

Reviewed 30 November 2026 against the supplied organizer checklist and FINAL_PRODUCT_EVOLUTION_REPORT.md. Scope was presentation and verification. The original 15-slide HTML presentation remains available under docs/submission/pitch-deck.

| Slide | Selectable content in the PDF |
|---|---|
| 1 | Prototype positioning, headline and Wispr Flow × Scaler Build for Bharat identification |
| 2 | Form friction as a hypothesis, conversational submission and the proposed test of usefulness |
| 3 | Post-delivery transaction example, original widget screenshot, clarification, correction, confirmation and local versus public inbox |
| 4 | Initial business and customer segments with an illustrative bottom-up opportunity model |
| 5 | Speech, language profiles, deterministic analysis, hosting, storage and fallbacks |
| 6 | Three-stage proposed launch, growth channels, possible business model and verified project links |

## Submission checks

| Requirement | Result | Evidence |
|---|---|---|
| Working prototype | PASS | Latest release report records typed iframe submission, receipt and stored synthetic inbox retrieval. |
| Public repository | PASS | GitHub labels mb5pace/BoloBack Public. |
| Exact docker-compose.yml filename | FAIL | Repository contains compose.yaml, which Docker Compose loads successfully. Organizer filename differs. |
| Docker startup and port | PASS | docker compose up -d --wait reported healthy. localhost:3000 returned HTTP 200. compose.yaml maps loopback 3000 to container 8080. Earlier release verification inspected the landing interface. |
| Keyless local startup without an existing .env | PASS | No root .env present. Compose starts the local Node/SQLite service without credential inputs. |
| Safe .env.example for optional hosted variables | FAIL | No root .env.example found. README documents the optional Turso URL and token names. |
| Approximately 300 original lines | PASS | 1,421 nonblank source lines across server.mjs and five first-party frontend modules, excluding vendored QR, dependencies, tests and docs. Repository history and prior implementation reports support project provenance. This is supporting evidence, not an independent authorship certification. |
| Public or unlisted YouTube demo, at most three minutes | NOT VERIFIED | Project has a script and recording checklist. No verified BoloBack YouTube link or recording duration was available. |
| Optional live deployment | PASS | https://boloback.vercel.app returned HTTP 200. |
| Pitch PDF and four evaluation criteria | PASS | Six nonblank pages at 960 × 540 PDF points. Extracted text on each page with pypdf. Problem/solution on page 2, market on 4, dependencies and fallback on 5, launch and growth on 6. Page 6 has two PDF link annotations. |
| Visual review | PASS | Rendered all six PDF pages with Poppler and inspected the renders. Content stayed inside the page; no visible clipping or overlaps. Screenshot is supporting evidence; essential product claims appear in selectable type. |

## Assumptions and source limits

The market slide uses the supplied bottom-up scenario, dated November 2026. Twenty hypothetical merchants multiplied by fifty eligible monthly interactions gives 1,000 opportunities. This represents invitation capacity. Completion, adoption and willingness to pay remain unknown. The proposed initial recruitment of 5–10 merchants is a separate pilot target. Project research and evidence are in docs/submission/RESEARCH.md. The deck makes no national market-size claim.

The two supplied YouTube reference pages returned their titles, but accessible output did not expose footage or a transcript. The deck follows the supplied visual brief. Neither reference was used as the submission video.

## Delivery

- Editable: docs/submission/exports/BoloBack_Pitch_Deck.pptx
- Submission PDF: docs/submission/exports/BoloBack_Pitch_Deck.pdf
- Deadline supplied by owner: 30 November 2026, 11:59 PM IST.
- Outstanding before submission: verify a qualifying demo video, resolve exact Compose filename and missing environment example against the organizer checklist. Physical multilingual speech remains unverified and is disclosed in the presentation. No application files were modified and no submission was sent.
