# Account and learning redesign test report

## 26 November follow-up

The Account redesign and seven-track Academy were already published. This follow-up adds real track completion counts, direct resume links and three thematic artwork assignments. The narrow Urdu topic search now wraps without overflowing. See the [final readiness report](final-production-readiness-report.md) for the deployed baseline and [image audit](final-image-quality-report.md) for the reviewed library.

- Frontend: 121 tests across 10 files, ESLint, TypeScript and the Next.js 16.4.6 static production export passed.
- Backend: 36 tests passed against the temporary MongoDB replica set. The cold-cache run outlasted the setup window while downloading MongoDB. The full rerun used the verified local binary and completed.
- Browser regression: the final export passed 192 page, language and width combinations. The focused track-card check also passed at seven widths in both English and Urdu with the learning language explicitly selected. It checked guest resume, completion totals, search-filtered navigation and the three artwork assignments. The existing responsive image, gallery and fallback checks also passed.
- Asset validation: 350 approved assets and their responsive renditions passed validation. The frontend catalog matched the backend catalog.
- Production health returned 200 with accounts and the AI provider configured. The backend still reported no reviewed evidence and generated AI disabled. The prior authenticated emulator integration remains the evidence for profile, account security and cloud learning flows.

To repeat the focused browser regression, serve `out/` locally and run `node scripts/verify-academy-track-cards.mjs` with `BASE` pointing to the static server.

## Original redesign verification

Local verification completed 17 November 2026 (Asia/Karachi). No commit, GitHub push or production deployment was performed. Existing academy work and this redesign remain on local codex/ai-academy branches in the independent frontend and backend repositories.

## Actual results

- Frontend Vitest: 121 tests passed across 10 files.
- Backend: 35 tests passed, including lesson-bookmark validation/owner isolation and partial learning-preference merge persistence.
- TypeScript: passed. ESLint: passed without warnings.
- Existing content verification: passed (114 chapters, 6,236 verses, 19 duas, 121 bilingual Hadith, 15 legacy lessons and UI coverage).
- Both secret scans: passed. No credential files or private API keys added.
- Real local Firebase SDK/Admin + temporary MongoDB account flow: passed profile synchronization, signup/login, verification/reset, simulated Google identity, guest import, isolation, logout and recent-auth deletion. This is emulator testing, not a new live Google OAuth test.
- New account/learning browser flow: passed empty-state/counter accuracy, profile edit, learning defaults persisted after reload, lesson preview, bookmark save/open/remove, step restoration, deletion dialog cancellation and sign-out.
- Account responsive checks: 14 layouts (English and Urdu, each at 320, 360, 390, 430, 768, 1024 and 1440px), no horizontal overflow.
- Academy browser integration: passed actual Firebase/Admin/Mongo session operations with controlled Groq fixture answers, follow-up context, MCQ/true-false server scoring, guest import, completion/reload/previous, unavailable-provider behavior and source-review gate.
- Academy responsive checks: 42 layouts (dashboard/workspace, EN/UR/Roman Urdu, seven widths), plus dark and reduced-motion checks. No academy WebGL canvas.
- All seven track image URLs load successfully and are distinct. Thirteen original selected images were visually inspected for people/faces/text; none observed. Responsive crops use object-fit, without stretching.

## Fixes found by tests

The first frontend test run exposed an outdated hero expectation and the jsdom lack of dialog close support when no modal was open; corrected the assertion and only close an open dialog. Added explicit preference selector labels. Browser tests exposed the backend requiring a full learning preference object while the account store sends partial patches; schema and merge logic now accept and preserve validated partial fields. Reload assertions wait for authenticated hydration rather than reading pre-hydration defaults. These failed runs are not counted as successes.

## Scope and remaining review

The 13 WebP assets cover seven distinct track themes and dedicated named historical environments. Other lessons share relevant track artwork; a unique commission for every outline is still outstanding. No missing file placeholder is shown. Profile image upload is not supported by the existing contract, so initials are used. Account counters explicitly measure academy activity; no fake all-time or legacy totals are inferred. Quiz history remains paginated rather than claiming a full total.

Twenty-one historical outlines still await appropriate reviewed, licensed source mappings. Illustration review does not certify historical architecture, geography or narrative authenticity. No scholarly certification, semantic-entailment guarantee, live academy Groq generation or production auth verification is claimed. See academy-source-policy.md and ai-academy-content-review.md.

## Reproduction

Use the loopback demo setup in docs/backend-setup.md, with ACADEMY_TEST_FIXTURES=1 only on the guarded local backend. Then run npm run verify:auth, npm run verify:academy and npm run verify:account-learning. Test browser artifacts are ignored under .openai/account-learning and .openai/academy. Run the production build in a separate shell without demo emulator variables.

## Production build and dependency advisory

The Node 24 production build compiled, passed TypeScript and generated the static pages. Its first run exited with Next.js SecurityFatalError for installed Next.js 16.4.2; the requested retry completed successfully, retaining the upgrade warning. A passing retry does not resolve that advisory. Upgrade to an appropriate patched release before production publication and rerun the build/regression checks. Official advisory index: https://github.com/vercel/next.js/security/advisories . No dependency upgrade was silently bundled into this redesign.

Both repositories passed git diff --check (line-ending normalization notices only). Local demo servers were stopped after verification. The final production build used a separate shell without emulator variables.


## AI upgrade verification — 26 November 2026

The existing Account/Academy changes are preserved. The chat composer now supports four answer styles and authenticated validated progressive delivery, with genuine retrieval/generation/validation statuses, Stop and explicit retry. Backend token controls, source review and progress ownership remain server-side.

Current frontend suite: 126 passing tests; lint, TypeScript and production build pass. The AI browser check passed 21 language/viewport combinations and four mode selections using API fixtures. Image validation passed with 350 approved originals across seven categories. Real Google OAuth and deployed SSE were not revalidated in this task. The sibling backend report documents 67 passing tests and the distinct live-completion/source-coverage limitations. No deployment or push was made.


## Screenshot greeting and composer regression

The exact reported Roman Urdu greeting now returns a real local-backend greeting without a model call. Joined salaam spellings and bounded small talk work; mixed greeting plus religious questions still require evidence. Short “Hi” messages are accepted consistently. The composer now uses a scoped grid, a single outer focus frame and viewport-bounded conversation scrolling. A real-local-greeting plus synthetic-long-answer browser test passes 30 responsive size/language cases, checking overlap, document overflow and unobstructed Send. Backend tests: 70 passed; frontend: 126 passed; lint, typecheck and build passed. Existing source approval requirements remain in place.

## Islamic AI explanation follow-up — 27 November 2026

General educational replies now display AI explanation and Not checked against reviewed sources, without invented citation cards. Saved conversation/education modes retain their labels. AssistantText safely renders headings, emphasis and lists as React nodes; model HTML and generated links are not executed. Composer controls and long replies passed thirty responsive language/viewport combinations against the local application. Long educational content in this layout check was a fixture, not a factual evaluation.

Latest checks: 130 frontend tests, lint and typecheck pass. Production build compiled and generated static pages successfully. Backend has 101 passing tests. Two bounded live Badr/follow-up requests returned labelled model explanations through Groq fallback. Historical framing still requires review; delivery tests do not certify accuracy. No publication or deployment was performed.

## Automatic AI chat saving — 27 November 2026

Signed-in chats now save automatically, including greetings. Saved conversation lists load on sign-in, selection opens messages immediately, and the active account-specific chat ID restores after a same-tab refresh. Session storage contains an ID only; account messages remain server-side. Removed Load saved conversations and the save checkbox. New Chat starts a fresh thread without deleting account history. Guests remain unsaved. Older messages from a previously unsaved session are not migrated.

The assistant retains a completed answer if the history list fails to refresh. Initial restoration ignores stale account/unmount results, and chat submission waits for restoration. The client allows seventy seconds for the backend's sixty-second deadline plus transport. Full suite: 133 tests passed; the nine affected assistant tests passed again after final cleanup edits. Lint and typecheck passed. Thirty responsive language/viewport combinations passed. A bounded backend live FreeModel follow-up returned in about seven seconds and saved both turns in a temporary database. Generated historical text remains unchecked. Nothing was pushed or deployed.
