# Python Online: work

The work list for this repository, in [Tasklines](https://github.com/curtcox/todo/blob/v0.2.0/docs/formats/tasklines.md):
the only record of what is done and what is left. [todo/master_plan.md](todo/master_plan.md) holds the
design and the implementation status; [todo/hosted_run_origin.md](todo/hosted_run_origin.md) the
hosted persistent home and its acceptance. Agents: see "Work tracking" in [AGENTS.md](AGENTS.md).

Published at https://curtcox.github.io/PythonOnline/.

- @curt Owner can:decide,review,release,secrets,ops,legal
- @claude Coding agent can:js,css,html,python,tests,docs
- @hashbin HashBin, in ../hashbin.org
- @fragmentkit Fragment Kit, in ../Tools-for-pages-with-state-in-URL-fragments

## Phases

From the master plan's "Phases". Each was one or a few commits pushed to `main`; the master plan's
"Implementation status (2026-10-24)" records them.

- [x] Skeleton and deploy ^skeleton done:2026-10-24
- [x] Editor and engine core: Ace, worker with streaming, stdin, auto-run, time limits, tracebacks, restore ^engine done:2026-10-24
- [x] Rich output: `display()`, IPython shim, matplotlib, sandboxed HTML, Markdown, package installs ^rich-output done:2026-10-24
- [x] turtle: recording, replay, animation controls and exports ^turtle done:2026-10-24
- [x] Sharing, is.gd shortening and QR ^sharing done:2026-10-24
- [x] HashBin store and panel, with the registered client ID ^hashbin done:2026-10-25
- [x] Mobile layout ^mobile done:2026-10-24
- [x] Gallery and docs links ^gallery done:2026-10-24
- [x] Offline/PWA ^offline done:2026-10-24
- [x] Tests, CI and docs ^ci done:2026-10-24

## Hosted persistent home

Implemented and deployed on 2026-10-28 (todo/hosted_run_origin.md). What is left is HashBin's.

- [x] Opt-in **Keep files between runs** on `hashbin.app`, with live HTTPS acceptance ^hosted-home done:2026-10-28
- [ ] Pin Pyodide 314.0.7 core bytes on HashBin from `scripts/remote-hashes.json` ^hosted-pins who:hashbin #external
  Tracked in hashbin.org as `^B14-pins`. Upload only after retention and price approval.
- [ ] Submit hashbin.app to the Public Suffix List once it is eligible ^hosted-psl who:hashbin #external
  Tracked in hashbin.org as `^B14-psl`.
- [ ] Measure real Safari seven-day retention and Firefox restart and partitioning ^hosted-retention who:hashbin #external
  Tracked in hashbin.org as `^B14-measure`.
- [x] Rotate the `CLOUDFLARE_ANALYTICS_TOKEN` Actions secret before 2027-01-26 ^rotate-analytics-token who:claude due:2027-01-20 done:2026-12-31
  Owner 2026-12-31 (asked in session): agents may finish this, with the owner signing in or approving each step and making any new token personally. It shares the $25 total agreed for live checks, from credit already there; never add money. Do this one first of the seven approved together.
  Done 2026-12-31: the owner had the agent make the new token in their browser (Account Analytics Read, one account, expires 2027-12-31). It is in the Actions secret, a HashBin deploy installed it, and the hosted-run reading at 23:00 UTC used it. The old token can be deleted by the owner.

## Ecosystem principles

One task per declared deviation's plan (AGENTS.md, "Deviations"). When a task is done, remove
its deviation from AGENTS.md in the same commit.

- [x] Remove `legacyWriter`, so new links carry the document in the `#v1.` fragment ^legacy-writer done:2026-12-31
  §5.1, §5.2. It writes `?compressed=` or `?doc=` today; the fleet's 0.8.1 readers accept `#v1.` (docs/contracts.md "legacyWriter").
  Done 2026-12-31: new links carry the document in the `#v1.` fragment; `?compressed=`, `?doc=` and plain-fragment links still load, with tests. The AGENTS.md deviation is removed.
- [x] Pass the 256t provider list from config into the worker ^t256-providers done:2026-12-31
  §6.4, §12.1.1. `src/py/t256.py` hard-codes `https://256t.us/` and `https://256t.org/` with a silent fallback.
  Done 2026-12-31: src/py/t256.py reads hashbin.contentBase, then contentFallbacks, from fragment-kit.config.json, through the sandbox and worker; no address is built in. Tests: tests/csp.test.js, sandbox.test.js, core.test.js (real engine), browser suite.
- [ ] Decide whether the in-engine CID copy stays private, since kit ES modules cannot run inside Pyodide ^t256-private needs:python,tests
  §6.4, §12.1.1. The app also keeps its own `vendor/hashbin-cache-v0.4.0.js`.
  Owner 2026-12-16 (asked in session): the private copy stays, as an approved deviation. Left: record that in AGENTS.md and test src/py/t256.py against shared 256t vectors
- [x] Generate the persistence sandbox origin in the CSP and the client ID from config, or document them as fork configuration ^origin-config done:2026-12-31
  §3.2.1.
  Done 2026-12-31: hashbinClientId and runDomain are in fragment-kit.config.json; scripts/csp.mjs writes the client ID tag and both security policies, and npm run check refuses a stale page. Policies unchanged byte for byte.
- [ ] Build `domain-migration.js`'s origin map from config, move it into the kit, or retire it when the migration window ends ^domain-migration needs:js
  §3.2.1, §12.1.1. The same fleet-wide map is copied in several apps.
  Owner 2026-12-16 (asked in session): retire it now. Show a notice first, since unmoved drafts must then be exported by hand; then delete the module and its deviation. Same in every app with a copy
- [ ] Audit §5.5 (`t256._fetch` reads without a size limit before hashing), §6.2, §10.1 (CDN destinations) and §11 ^audit-rest

## Diagnostics

- [x] Fragment Kit releases "Report a problem" (its ^diag-kit) ^diag-ready who:fragmentkit #external done:2026-12-27
  Fragment Kit v0.12.0 is released (2026-12-23) with it
  Finished in Tools-for-pages-with-state-in-URL-fragments as ^diag-kit on 2026-12-23 (tasklines audit --fix)
- [x] "Report a problem": send a diagnostic log through SubEtha ^diagnostics needs:tests who:claude after:diag-ready done:2026-12-23
  Owner decisions 2026-12-22. An app sends a log only when the person agrees: they press "Report a problem", or accept the offer made after an error. They see exactly what will be sent first. Tokens, keys and message contents are always removed. Reports are encrypted on the sender's device; only the topic's owner, and agents the owner gives a read-only key, can read them. Everyone can report, signed in or not. An unpaid user can send 5 reports an hour and 20 a day from one device; a report sent in parts counts once.
  Take it from the pinned Fragment Kit release, set this app's topic in its configuration (none in a fork until its owner sets one), and record this app's own steps and errors. Leave out the program and its input unless the person adds them. Test that reporting works signed out, that planted secrets are removed, and that nothing is sent without agreement. Disclose it where the app says what it sends.
  Claimed with --force: ^diag-ready is external and stays open here, but Fragment Kit v0.12.0 is released
  Fragment Kit v0.12.0's report with this app's steps and errors; docs/problem-reports.md says what is sent. In Chromium: unit 48/48, contracts 84 passed (problem reports ran on desktop and phone), and tests/browser/problem-reports.cjs opens a sealed report sent signed out and finds no program, input, output, key or address in it. Off until the owner makes a topic (subetha reports init @you/pythononline-reports) and sets feedback.problemReports in fragment-kit.config.json.
  Now on Fragment Kit v0.12.1: an error's message is left out of a report when the open document cannot be read.
