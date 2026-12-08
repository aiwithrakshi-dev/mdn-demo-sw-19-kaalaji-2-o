<!-- Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ -->
# Design skills used

## Evidence boundary

The open-source `claude-design-skills` repository was cloned to `/home/ubuntu/design-skills` and used as local reference material alongside the project brief, `DESIGN.md`, and `docs/DECISIONS.md`. The Manus Skills UI was not available for bulk import, so these skills are **not claimed as installed in the session**. This file intentionally does not claim that every listed `SKILL.md` was read in full or that every listed skill shaped the product.

The implementation used the project’s own Evening verandah design source of truth where it conflicts with generic advice: cream surfaces, deep ink, sage reassurance, restrained alert colours, large type, no gradients/glass/neon/purple, no real-person photos, and no motion on urgent alerts.

## Sources that are evidenced in the repository

| Source / skill family | How it was used or represented | Evidence / limitation |
|---|---|---|
| `ux-design-from-scratch`, colour, typography, layout, iconography guidance | Informed the tokenized Evening verandah direction and large-type care UI. | `DESIGN.md`, `client/src/styles/tokens.css`, and `docs/DECISIONS.md`; not a claim that every source file was read. |
| `design-taste-frontend`, `no-ai-design-slop`, `beautiful-shadows` | Used as quality-direction references for restrained cards, shadows, and non-generic care presentation. | Project design rules are implemented in CSS/source; no independent skill-by-skill certification exists. |
| GSAP/motion guidance | Informed motion token definitions and the reduced-motion/urgent-alert constraints. | `client/src/motion/tokens.ts`, `film/tokens.ts`, `DESIGN.md`; full motion-performance audit is not complete. |
| Screen/component guidance | Mapped to existing auth, workspace, form, dialog, empty, error, loading, privacy, phone-simulator, and admin components. | Source inspection confirms components; exhaustive state/language review is still pending. |
| Audit guidance and interface guidelines | Used to structure the UI audit script and report around overflow, credit/contact, console errors, and serious/critical axe findings. | `scripts/ui-audit.py`, `docs/UI_AUDIT_RESULTS.json`, `docs/UI_AUDIT_REPORT.md`; this is not a full expert/manual audit. |
| Film/proof-oriented guidance | Used as a checklist for honest status reporting, route clips, word timing, badge/contact checks, and sync evidence. | `film/QA.md`, `film/SYNC_REPORT.md`, `film/coverage.md`; all final visual/audio checks remain pending. |

## Explicitly not used

`ux-checkout-payment` was skipped because the product has no payment or checkout flow. No external database, payment gateway, real telephony account, or third-party voice API was introduced to satisfy a skill recommendation.

## Current audit limitation

The UI matrix job is still running at the reported 546-capture scope. It is not evidence of complete state, language, or manual coverage. The checked-in automated snapshot is smaller (156 captures at two viewports and two themes) and has open findings. No skill-derived screen score is reported; in particular, this file does not invent 9/10 scores.
