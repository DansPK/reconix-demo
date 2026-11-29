# Backend v2 comparison — before implementation

Reference: `reconix-core-backend`, default branch `Develop`, commit
`b965655eb4c7d318ea5ebc15f4b8fbfa6043ddea` (2026-11-20), cloned outside this
repository at `C:/Users/nutyo/orca/workspaces/reconix-core-backend-reference`.
Inspected implementation files, rather than relying on the older apps README's
claim that the backend apps are still static. This comparison was recorded before
implementation changes on `demo_v2_integration`, based on `DansPK/coordinator`.

## Scope assumption

Mirror audience-visible TUI and dashboard behavior, plus the source scanner's tool
stages because the backend implements code assessment. Keep the scanner's independent
MCP contract and scripted fix/rescan interaction. Lumina is a target fixture, not a
backend client: its existing customer/card data already agrees with the scripted
breach, so neither its archive nor the marketing site needs changing.

## Differences and affected files

Paths in the backend column are relative to the read-only reference clone; demo
paths are relative to this repository. Related files may be grouped on one row.

| Difference before changes | Backend implementation | Demo files affected / static adaptation |
| --- | --- | --- |
| Older tool catalogs and timed defaults; web plan stops at validation | `apps/tui/reconix/store/templates/{web_url,api,network,source}.py`, `apps/tui/reconix/models/run.py` | `apps/terminal/reconix/store/templates/{web_url,api,network,source,base}.py`, `models/run.py`, `apps/terminal/reconix/store/{plan,parser,scope}.py`: use current catalogs, unlimited default and analysis/report phases, retain scripted execution |
| Findings lack explicit classification, confidence, evidence quality and verification/proof context | `apps/tui/reconix/models/finding.py`, `apps/tui/reconix/store/finding_sections.py`, `services/api/src/reconix_api/schemas/findings.py`, `services/api/src/reconix_api/verification/results.py` | `apps/terminal/reconix/models/finding.py`, `store/{snapshot,templates/base}.py`, `screens/finding_detail.py`; `apps/terminal/web/src/lib/data/{schema,view-types,adapt}.ts`, `apps/terminal/web/src/components/dashboard/finding-detail.tsx`: carry fabricated classification and verification through saved data to both detail surfaces |
| HIGH confirmation lacks typed target | `apps/tui/reconix/store/approvals.py`, approval UI and confirmation forms | `apps/terminal/reconix/store/approvals.py`, approval confirmation UI, caller/support tests: enforce typed target alongside existing one-use token and command hash |
| Exports lack report build/review lifecycle | `services/api/src/reconix_api/schemas/reports.py`, `services/api/src/reconix_api/services/reports.py`, `apps/web/src/components/dashboard/{api-reports,report-download-bar,api-report-list}.tsx` | `apps/terminal/reconix/store/snapshot.py`, `apps/terminal/web/src/lib/data/schema.ts`, `components/dashboard/reports-view.tsx` and report download components: show static versions/build status/sign-off and gate local downloads |
| Dashboard palette/page treatment has diverged | `apps/tui/reconix/theme.py`, `apps/web/src/styles/{tokens,frame,dashboard}.css` | `apps/terminal/reconix/theme.py`, generated `web/src/styles/tokens.css` and narrowly relevant styles: mirror current design without copying API-backed components |
| Scanner narrates only the older scanner pipeline | `services/api/src/reconix_api/schemas/code.py`, `apps/tui/reconix/store/templates/source.py` | `apps/scanner/extension/server/server.ts`: script Semgrep, Gitleaks, Trivy, Grype, OSV-Scanner and Syft stages, retain canned findings and fixes |
| Saved dashboard examples reflect old structure | `apps/tui/reconix/store/snapshot.py`, templates above | `apps/terminal/scripts/make_sample_data.py`, `apps/terminal/web/sample-data/*.json`: regenerate from the local scripted store; do not copy backend lab targets or people |

## Deliberate static boundaries

The backend uses Core API sessions, database state, AI planning/analysis, Kali jobs,
knowledge ingestion, and actual tool output. None of those services or clients will
be imported into this demo. Local snapshot reads, canned chat, and local report
rendering remain the data sources. Existing scope/plan/approval decisions remain
enforced by the demo store. The fabricated Lumina breach and its masked report vs
explicit attacker-view reveal remain required by root `CLAUDE.md`; backend templates
have no canned findings and cannot simply replace those fixtures. New finding facts
describe scripted evidence, not a claim that a real scanner was run.

The backend supports informational/unknown severity as well as the four vulnerability
bands. Existing demo fixtures have scored vulnerability findings; no new unscored
findings or changes to the reserved-host safety guard are needed for this alignment.

## Validation plan

Run the required `pytest apps/terminal/tests/test_static_data.py`, targeted store/UI
tests for changed behavior, scanner unit tests/build, and dashboard tests/build.
Regenerate snapshots after store changes, inspect the resulting diff for fabricated
hosts and unchanged customer/card consistency, and verify the reference clone remains
clean with `git status --porcelain` and `git status --short --untracked-files=all`.

## Implementation notes

- Default scope catalogs and network ports now mirror the pinned backend templates;
  all four plans have discovery, scanning, validation, analysis and report. Internal
  recon progress remains for the existing narration but is not an extra visible plan phase.
- Authored finding facts live in `apps/terminal/reconix/store/finding_facts.py`.
  Backend enum values are preserved: evidence quality HIGH/MEDIUM, exploitability
  DEMONSTRATED/PLAUSIBLE, verification status CONFIRMED/UNCONFIRMED/INCONCLUSIVE,
  and a separate effective-verification outcome VERIFIED/UNVERIFIED/INCONCLUSIVE.
  Source patterns and scanner imports never become verified from legacy labels alone.
- Scope/tool overrides still apply to scripts, plan tool lists and findings together.
- HIGH approvals now open the existing typed-target form after the safe-default
  confirmation. Wrong targets retain the token; cancellation invalidates it.
- Report generation and sign-off are separate local store actions. Press `a` on the
  TUI report screen after generating a report to sign it off. Every new build clears
  sign-off; finding triage or ingestion invalidates the current report. This prevents
  a signed local download silently changing when current findings change.
- Snapshots include report build/review metadata. The dashboard displays the current
  recorded versions, and both buttons and direct local export requests require READY,
  APPROVED review, signed_off and an available format. No historical immutable report
  downloads are advertised: local exports represent the current reviewed snapshot.
- Sample generation builds completed reports after all imported findings and triage
  decisions, then records an explicit scripted review. The October 2 source assessment
  remains unsigned to demonstrate locked downloads. All 14 files are regenerated.
- The reserved-host guard in `test_static_data.py` is unchanged. Only its obsolete
  web-plan expectation changed. An additional test checks every checked-in snapshot,
  distinguishes exact generated report filenames from hostnames, and checks both
  signed and unsigned report examples.
- The Lumina archive and public marketing site have no changes. No production API,
  AI/model, Kali, real scanner or credential-validation integration was introduced.

## Validation evidence

- `git ls-remote --symref <backend-url> HEAD` returned default `Develop` and
  `b965655eb4c7d318ea5ebc15f4b8fbfa6043ddea`; the clone's log identifies the latest
  default-branch implementation as 2026-11-20.
- `python apps/terminal/scripts/make_sample_data.py`: 14 assessments written.
- `pytest apps/terminal/tests/test_static_data.py`: **91 passed in 0.67s** (standalone final run).
- Store, security, scope, template, plan, approval and Pilot suite (11 files):
  **278 passed in 124.43s**. The files were test_static_data, test_store_gates,
  test_security, test_approval_edit, test_templates, test_plan, test_store_policy,
  test_typed_target, test_gates_ui, test_plan_screen and test_scope_view.
- `pytest apps/terminal/tests/test_static_data.py apps/terminal/tests/test_backend_alignment.py apps/terminal/tests/test_store_report.py -q`:
  **115 passed in 4.83s** (after review fixes). This includes report masking, typed verification,
  report sign-off invalidation and reserved hosts in checked-in snapshots.
- Finding/report Pilot and finding-ingestion tests: **19 passed in 19.85s**,
  including the separate report sign-off key.
- Web: `npm run typecheck`, `npm run lint`, `npm run build` passed; production
  build generated **17/17 pages**. After report-format consistency updates,
  six report test files passed **81 tests**, and the build passed again.
- Web portable suite:
  `npx vitest run --maxWorkers=2 --testTimeout=15000 --exclude tests/store.test.ts --exclude tests/knowledge-read.test.ts`:
  **33 test files passed; 569 passed, 9 skipped**. The initial full run exposed
  Windows path, symlink and FIFO assumptions in the two excluded files. Two
  concurrency timeouts passed when retried with two workers. Those filesystem
  tests were not weakened. Stale assertions about old tool catalogs, methodology,
  domains and time limits were updated to current expectations.
- Scanner: `npm run build` and `npm run typecheck` passed. The six-tool MCP
  pipeline test passed. After adding Git's bundled OpenSSL to process PATH:
  `node --test --test-skip-pattern='walk applies skip list' 'out/test/unit/**/*.test.js'`:
  **63 passed, 0 failed**. The skipped existing walker test needs Windows symlink
  privilege (`EPERM`); TLS failures from the first run were resolved with OpenSSL.
- Orca browser: inspected the signed report and finding detail, and verified the
  unsigned report disables PDF/JSON/DOCX with the review explanation. No horizontal
  document overflow on the inspected report viewport; browser console had no entries.
- Python compileall and `git diff --check` passed. Pytest emits an existing
  pytest-asyncio default-loop-scope deprecation warning.

The full unfiltered cross-platform suites are not claimed to pass on this Windows
host. The required safety test and change-specific checks pass. Live service parity,
production sign-in, background jobs and actual security testing are intentionally
outside this static integration.

Final follow-up checks: the HIGH/typed-target Pilot path passed **7 tests** after
switching the form to the app-owned dialog seam. Report generations now increment
version numbers, record their actual build time and use assessment-unique IDs.
Closed potential findings are neither counted nor described as confirmed.

## Independent Luna review

Used the `orca-cli` and `orchestration` skills to start `gpt-6-luna` at `xhigh`
in the isolated child worktree `luna-v2-review`, dispatch `ctx_ec4cd36d2711`.
The reviewer inspected the parent diff and read-only backend reference, made no
edits, and reported two P2 findings. Both are fixed:

1. Report invalidation now resets report-phase progress as well as clearing the
   path and sign-off. The saved plan correctly returns to an active report step.
2. Both TUI and dashboard recognize `finding_category=FALSE_POSITIVE`, even if
   triage status is still open. Such a finding is neither confirmed nor awaiting
   vulnerability review and is excluded from dashboard risk counts.

The reviewer found no new network client, fabricated host/card, tool/phase or
typed-target issue. New regression tests cover both corrections. Follow-up checks:
**115 Python safety/report tests passed**, **100 focused dashboard/stats/lifecycle
tests passed**; the production build was rerun after the final change.

## Complete changed-file manifest

The following paths are relative to the demo repository. The list includes source,
required regression updates, generated snapshots and this comparison document.

- `apps/scanner/extension/server/server.ts`
- `apps/scanner/extension/test/unit/flow.test.ts`
- `apps/terminal/reconix/models/assessment.py`
- `apps/terminal/reconix/models/finding.py`
- `apps/terminal/reconix/models/run.py`
- `apps/terminal/reconix/screens/approval.py`
- `apps/terminal/reconix/screens/finding_detail.py`
- `apps/terminal/reconix/screens/findings_list.py`
- `apps/terminal/reconix/screens/forms/typed_target.py`
- `apps/terminal/reconix/screens/report.py`
- `apps/terminal/reconix/store/__init__.py`
- `apps/terminal/reconix/store/approvals.py`
- `apps/terminal/reconix/store/finding_facts.py`
- `apps/terminal/reconix/store/findings.py`
- `apps/terminal/reconix/store/findings_view.py`
- `apps/terminal/reconix/store/parser.py`
- `apps/terminal/reconix/store/plan.py`
- `apps/terminal/reconix/store/report.py`
- `apps/terminal/reconix/store/report_html.py`
- `apps/terminal/reconix/store/report_view.py`
- `apps/terminal/reconix/store/scope.py`
- `apps/terminal/reconix/store/snapshot.py`
- `apps/terminal/reconix/store/templates/__init__.py`
- `apps/terminal/reconix/store/templates/api.py`
- `apps/terminal/reconix/store/templates/base.py`
- `apps/terminal/reconix/store/templates/network.py`
- `apps/terminal/reconix/store/templates/source.py`
- `apps/terminal/reconix/store/templates/web_url.py`
- `apps/terminal/reconix/theme.py`
- `apps/terminal/reconix/widgets/findings.py`
- `apps/terminal/scripts/make_sample_data.py`
- `apps/terminal/tests/support.py`
- `apps/terminal/tests/test_approval_edit.py`
- `apps/terminal/tests/test_backend_alignment.py`
- `apps/terminal/tests/test_findings_report_ui.py`
- `apps/terminal/tests/test_gates_ui.py`
- `apps/terminal/tests/test_persist.py`
- `apps/terminal/tests/test_plan.py`
- `apps/terminal/tests/test_scope_view.py`
- `apps/terminal/tests/test_security.py`
- `apps/terminal/tests/test_static_data.py`
- `apps/terminal/tests/test_store_gates.py`
- `apps/terminal/tests/test_store_policy.py`
- `apps/terminal/tests/test_store_report.py`
- `apps/terminal/tests/test_templates.py`
- `apps/terminal/tests/test_typed_target.py`
- `apps/terminal/web/sample-data/20260928-091200-1cea_RCX-001.json`
- `apps/terminal/web/sample-data/20260929-112000-8c51_RCX-001.json`
- `apps/terminal/web/sample-data/20260929-112000-8c51_RCX-002.json`
- `apps/terminal/web/sample-data/20260930-160500-8a01_RCX-001.json`
- `apps/terminal/web/sample-data/20261001-083000-2265_RCX-001.json`
- `apps/terminal/web/sample-data/20261001-083000-2265_RCX-002.json`
- `apps/terminal/web/sample-data/20261001-083000-2265_RCX-003.json`
- `apps/terminal/web/sample-data/20261002-134000-f4be_RCX-001.json`
- `apps/terminal/web/sample-data/20261003-101500-3ceb_RCX-001.json`
- `apps/terminal/web/sample-data/20261003-101500-3ceb_RCX-002.json`
- `apps/terminal/web/sample-data/20261004-150000-3c6d_RCX-001.json`
- `apps/terminal/web/sample-data/20261005-140300-9f76_RCX-001.json`
- `apps/terminal/web/sample-data/20261005-140300-9f76_RCX-002.json`
- `apps/terminal/web/sample-data/20261006-090000-cb18_RCX-001.json`
- `apps/terminal/web/src/app/api/assessments/[uid]/export/route.ts`
- `apps/terminal/web/src/components/dashboard/derive-report.ts`
- `apps/terminal/web/src/components/dashboard/derive.ts`
- `apps/terminal/web/src/components/dashboard/finding-detail.tsx`
- `apps/terminal/web/src/components/dashboard/report-downloads.tsx`
- `apps/terminal/web/src/components/dashboard/report-runs.tsx`
- `apps/terminal/web/src/components/dashboard/report-types.ts`
- `apps/terminal/web/src/components/dashboard/report-versions.tsx`
- `apps/terminal/web/src/components/dashboard/reports-view.tsx`
- `apps/terminal/web/src/lib/data/adapt.ts`
- `apps/terminal/web/src/lib/data/format.ts`
- `apps/terminal/web/src/lib/data/schema.ts`
- `apps/terminal/web/src/lib/data/stats.ts`
- `apps/terminal/web/src/lib/data/view-types.ts`
- `apps/terminal/web/src/lib/report/docx/report.ts`
- `apps/terminal/web/src/lib/report/html.ts`
- `apps/terminal/web/src/lib/report/lifecycle.ts`
- `apps/terminal/web/src/styles/dashboard.css`
- `apps/terminal/web/src/styles/tokens.css`
- `apps/terminal/web/tests/__snapshots__/single-report.html`
- `apps/terminal/web/tests/combined-html.test.ts`
- `apps/terminal/web/tests/combined-select.test.ts`
- `apps/terminal/web/tests/dashboard.test.ts`
- `apps/terminal/web/tests/report-html.test.ts`
- `apps/terminal/web/tests/report-lifecycle.test.ts`
- `apps/terminal/web/tests/stats.test.ts`
- `docs/BACKEND_V2_COMPARISON.md`

## c943971 refresh (2026-11-25): web dashboard

Compared `reconix-core-backend` `apps/web` at Develop `c943971` with `apps/terminal/web`,
and `b965655..c943971` file by file. This section covers the web dashboard only. The TUI,
the scanner (`528c6d6`) and the site (`fd24ca3`) are being synced on separate branches;
their results are not recorded here.

`public/` and `src/styles/` were identical. In `src/app/` every difference is an API route.

### (a) Audience-visible: ported

| Upstream | Demo |
| --- | --- |
| `view-url.ts`, `viewer.tsx`: views of the same run switch in place | Same code. `dashboard-page.tsx` now renders Findings and Report on every route and passes `renderedRun`. As upstream, switching to Reports with every run shown lists the runs; opening `/reports` directly still redirects to the newest. |
| `intro.tsx`: late arrivals are revealed | Same code |
| Counts agree across views (`derive*.ts`, summary totals) | Fixed in the demo's own adapter, see below |

### (b) Not ported

| Files | Why |
| --- | --- |
| `src/app/api/**` (assistant, models, core-reports, knowledge graph, `changes`) | Live API routes; the demo's answers are local |
| `lib/api/{adapt,adapt-summary,assessments,cache-policy,changes,client,core,findings,knowledge,library,models,reports,summary,swr}.ts`, `lib/revision-poll.ts` | API clients, ETags, SWR, auth. The demo's `adapt.ts` difference carries `evidence_unmasked` |
| `live-refresh.tsx`, `lib/live-refresh.ts` | Change polling; the demo pill is "Static" by default |
| `dashboard-data.ts`, `dashboard-sections.tsx`, `top-bar.tsx` streaming, `assistant-feed.tsx`, `types.ts`, `use-switch-ask.ts`, `use-tab-memory.ts` | Stream slow API reads part by part; local files are read before the first byte. The existing route and Findings/Report skeletons match upstream |
| `derive.ts`, `derive-overall.ts`, `prompts.ts` | Refactored to take the API summary; output for saved runs is the same |
| `assessment-switcher.tsx`, `assessments-rows.tsx`, `run-link.tsx`, `run-rows.tsx`, `runs-per-day.tsx`, `api-reports.tsx` | `prefetch={false}` and `loadApiRun`: request tuning only |
| `model-list.tsx`, `finding-detail.tsx`, `lib/data/{adapt,schema,view-types}.ts`, `lib/report/mask.ts`, `lib/assistant/{reply,history-store,turns}.ts`, `lib/api/local.ts`, `lib/knowledge/list.ts` | Demo-only: disabled provider changes, reveal toggle, report versions, masked exports, canned chat |
| `content/docs/{getting-started,assessment-guide}.tsx`, `lib/docs-nav.ts` | Demo wording (no harness or Kali setup); `docs-nav.ts` differs only in invisible characters |

### Totals in the sample data

Overview, Findings, Reports, Assessments and the assistant now agree: **53 findings**
(55 saved, 2 false positives). Before:

- Findings said 55, and the Reports list counted 10 for the two runs that have 9:
  `lib/api/local.ts` sent `FALSE-POSITIVE` where the dashboard reads `FALSE_POSITIVE`.
- The Overview said "No CVSS-scored findings yet" while Findings showed 9.8: the saved files
  have no validated score, and only one of the two adapters fell back. An explicit `null` still
  means unscored.
- The same finding was `F-004` on the Overview and `004` on Findings, so links missed it.

`tests/totals.test.ts` checks totals, severities, review state, scores and IDs for every
sample run. Two small fixes: the report no longer says "of 0 min" for a run without a time
limit, and its table no longer widens the page on a phone.
`sample-data/` is unchanged.

### Validation

- `npm run typecheck`, `npm run lint` (0 errors, the same 3 warnings), `npm run build`: pass.
- Portable vitest suite (command above): 57 files, **986 passed**, 9 skipped, 0 failed;
  before: 56 files, 981 passed, 9 skipped.
- Playwright with system Chrome, `parallel`: **161 passed, 10 failed**; before 155 passed, 16
  failed. Four of the ten are load-dependent and also fail before the change: the 1440x900
  motion fit test (2 of 10 alone, both before and after) and three scroll tests (32 of 32
  pass when repeated; 29 of 32 before). The other six fail before too. `serial-assistant` 5 passed / 4 failed
  and `serial-motion` 13 / 3: the same tests fail before. `axe-motion`: 31 passed.
- Browsed every view in Chrome at 1280x800 and 390x844: no sideways page overflow; same-run
  switches made no document or RSC request; the reveal toggle shows and hides the raw rows.
- Already present and left alone: an occasional React streaming error (`$RS`, `parentNode` of
  null; 4 of 160 loads before, 2 of 160 after), a 503 from `/api/knowledge/reingest`, CSP
  messages on the 404 page, and 6-7 px of vertical scroll on the Overview at 1280x760.

## 8d19319 refresh (2026-11-29): web dashboard

Compared `reconix-core-backend` `apps/web` from `c943971` to Develop `8d19319` (40 commits)
with `apps/terminal/web`. Files the demo still had identical to upstream `c943971` were taken
at `8d19319`; the others were three-way merged. Web dashboard only.

### (a) Audience-visible: ported

| Upstream | Demo |
| --- | --- |
| `0c2de431` → `ddb2efce` → `5ee1ebe9`, `8b570688`: Radix Scroll Area for every scrollbar, the page included | End state only: `@radix-ui/react-scroll-area` `1.4.0` (exact pin; OverlayScrollbars was added and removed upstream, so it is not here). `ui/scroll-area.tsx`, `scroll-options.ts`, `page-scroll.tsx`, `dashboard/content-area.tsx`, `styles/scrollbars.css`, `lib/scroll.ts`; `ui/scroll-region.tsx` is gone. The Evidence box keeps the reveal toggle's red ring |
| `683d24b5`, `dcc38936` | Chat input's scrollbar inside its border; findings panes scroll rows and body on the fixed frame (`assistant.css`, `findings.css`) |
| `2c0c3638`, `f90a6365` | Copy button under each assistant message, named for what it copies (`message-copy.tsx`, `copy-button.tsx`, `code-block.tsx`) |
| `14cc2e1b`, `26f7037c` | AI triage opinion and scanner's rating (`triage-labels.tsx`, `lib/data/triage.ts`). Snapshot fields `ai_review` and `scanner_severity` are optional in `schema.ts`; `sample-data/` is unchanged, so nothing shows until the TUI writes them |
| `8ca9ef0d`, `f34c8a4e` | Why a finding is not confirmed (`checkNote`); the AI's impact when a finding has none (`lib/impact.ts`), in the detail, HTML and DOCX report |
| `c44d81fe` | Severity totals counted by the report's rule (`severityBucket`) in `derive.ts` (the demo's own `findingsSlice`/`findingsSummary`), `insights.ts`, and the demo's `lib/api/local.ts` (`findings_by_severity`, `worst_severity`), so `tests/totals.test.ts` still agrees across views. The sample data's one hardening finding now counts under NONE |
| `ad357393`, `bc1cc4a7`, `fbfc0767` | Reports with no run picked opens the first report; printing prints the whole page; Back/Forward restore the scroll (`view-url.ts`, `scrollbars.css`, `page-scroll-memory.ts`) |
| `4a3a3b82`, `e20b2410` | Streamed table's header held until its separator; the held-back end grows in over 300 ms; a direct `/assistant` puts the focus in the composer |
| `c17702a7` (composer, findings search), `b4d6e229`, `29e5bbf8` | A double click on Send does not stop the canned answer it started (the demo chat has Stop); Findings search shows the cleaned `?q=` |
| `6f199ba0` (web part) | Code blocks close only on a long enough fence, no half emoji, no "1024 KB"; masking of JSON and longer-named secrets |
| e2e | Scroll checks read the Radix page viewport (`8b570688`), `scroll-history.spec.ts` |

### (b) Not ported

| Commits | Why |
| --- | --- |
| `3142f073`, `9fb2d426`, `c560f489`, `50b57b7d` | Keep chat state across a live-refresh remount or a session change; the demo has neither live refresh by default nor a real session |
| `286350a4` | Welcoming empty Overview: the demo always has saved runs, so it can't show |
| `6c9f570c`, `27442b78`, `c41fd39d`, `3e0f937f` | Core API summary, contract-mismatch, 401/403, server-side question masking |
| `779dfb07`, `99677b03`, `26204a67`, `45701683`, `b692f9e0`, `c17702a7` (upload, gate) | Sign-in link file, upload name masking and upload rate limit |
| `4a3a3b82` (`dashboard-data.ts`, `assistant-feed.tsx`) | Streaming placeholder model; the demo reads the model before the first byte |
| `5ca5f60b` | Sample-data classification; the demo's `sample-data/` is owned by the TUI sync |
| Docs and e2e-only (`1a87a237`, `7de7acfa`, `aa50c6d1`, `19e4df76`, `6914f431`, `98de34f5`, `assistant-live`, `inputs*`) | No demo surface, or live-refresh/Core API stand-ins |

### Validation

- `npm run typecheck`, `npm run lint` (0 errors, the same 3 warnings), `npm run build`: pass.
- Portable vitest suite: 68 files, **1195 passed**, 9 skipped, 0 failed; before: 57 files, 987
  passed, 9 skipped.
- Playwright with system Chrome, `parallel` project, `scroll`, `findings`, `pages`,
  `dashboard-fit` (+ the new `scroll-history`, `reports`): the same 5 failures as before the
  change (dashboard-fit 1280x760, the masked-login Word export, and three `pages` checks);
  `scroll` 390x844 failed once before and passed after. `pages.spec.ts` now expects Reports to
  open the newest report in place (`ad357393`); row selectors read `ul.dash-findings-rows-list`.
