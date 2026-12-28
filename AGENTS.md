# Python Online

Static GitHub Pages Python IDE. No build step or backend. Commit Fragment Kit pin changes directly on `main`; use the shared gated deployment workflow. Do not add server-side Python execution or third-party API keys.

## Contracts

- Pin Pyodide and its npm package to 314.0.7 (CPython 3.14.2). CDN prefix lives in `src/python-core.js` and `scripts/update-offline.mjs`. Load the module runtime `pyodide.mjs` and `pyodide.asm.mjs` through `hashbinSandbox.import()`; the classic SDK bootstrap must not use the unsupported `pyodide.js` classic loader.
- Python runs only inside `src/python-worker.js`, which `src/python-sandbox.js` starts with the HashBin SDK's `createSandbox()`. Opaque mode (`sandbox="allow-scripts"`, origin `null`) is the default. The explicit local **Keep files between runs** preference opts into the separate origin `https://a2eabd9ad8b904635accd7583e5241f96.hashbin.app`; the SDK validates that origin before booting code. Never execute user code with the editor's origin. Incoming program/share/CID/gallery links and imported documents must start opaque even when a prior local preference was enabled; shared documents never carry or enable persistence. Keep the exact hosted origin in `frame-src` alongside the opaque bootstrap hash, `blob:` and wasm policy. Opaque workers remove storage APIs and inherited getters. Hosted workers intentionally retain their own IndexedDB for IDBFS, while still hiding nested workers/script APIs. Restore `/home/pyodide` before executing, flush before `done`, expose storage errors, disable warm spares, and install trusted helpers outside persistent storage at `/opt/_pythononline`. Stop/timeouts can discard unflushed writes.
- Text is inert textContent/text nodes. Rich HTML/Markdown uses an iframe with an empty sandbox attribute, no scripts, no same-origin permission, and a restrictive CSP. Arbitrary SVG is an image; only our validated turtle/QR code creates inline SVG.
- Auto-run debounce is 750 ms; its 5-second execution limit starts after dependencies. Manual execution has no hard limit and always offers Stop. Busy superseded workers must be terminated; ignore stale worker events.
- Reset `__main__`, argv, cwd, stdin, turtle and figures each run. Clear the Python bridge module cache every run so output never targets a prior run. Keep all Python environment code in real importable `src/py/*.py` files.
- `input()` consumes and echoes Program input lines. Source, stdin, and Auto-run settings must survive sharing, local restore, and HashBin Publish redirects (approved or cancelled). Saves use the SDK's `publish()`, called synchronously from the click; never reintroduce OAuth tokens in this shared-origin page. Publish uses the kit's default SDK, the immutable v0.7.0 release in `vendor/fragment-kit-v0.12.1/vendor/hashbin-sdk-v0.7.0.mjs`; execution keeps the immutable v0.4.0 sandbox in `vendor/fragment-kit-v0.12.1/vendor/hashbin-sdk-v0.4.0.mjs` (its opaque bootstrap hash is in the CSP); the app keeps `vendor/hashbin-cache-v0.4.0.js` for package integrity (byte-identical to v0.6.0's `hashbin-cache.js`); `tests/sharing.test.js` checks all three against the releases' SRI hashes. Upgrade by vendoring a newer release, never by editing these files. Links never silently replace the stored program. The service worker serves only hash-verified bytes; pinned CDN hashes are in `scripts/remote-hashes.json`. Keep the Content-Security-Policy in `index.html` and `gallery.html` in step with new hosts.
- HashBin envelope: `format: hashbin-diagram`, `version: 1`, `type: python`, `src`, `python: {stdin, autorun}`. Limit 5 MiB. Registered public client ID is `app_2eabd9ad-8b90-4635-accd-7583e5241f96`, configured in `index.html`; do not invent a replacement. Return URL is exactly `https://python.hashbin.page/`.
- App engine scripts expose globals in browsers and CommonJS exports in Node; shared orchestration uses native ES modules. Avoid a bundler. Retain vendor and lineage licenses.
- Service worker caches only project scope and pinned runtime/package URLs; prefix caches with `pythononline-`. Installs are atomic and updates preserve editor work.
- Mobile at <=760 px width or <=500 px height uses Output/Code/Input tabs, More controls, and >=40 px action buttons. Input text is >=16 px on mobile.

## Maintenance and validation

1. Edit samples in both `src/examples.js` and `examples/*.py`.
2. `npm run gallery:python` executes real Pyodide and regenerates previews/fingerprints. Internet is needed for gallery packages, its PyPI sample, and saved programs the 256t samples fetch. `src/py/t256.py` resolves 256t strings; keep `examples/saved/`, `examples/256t-save.py`, and `tests/fixtures/256t/` in sync (the Python tests check it).
3. Every 256t text the gallery names is self-hosted in `256t/` (listed in `256t/index.json`; `selfHosted` in `fragment-kit.config.json`). Before a run, `src/t256-seeds.mjs` reads the listed copies through the kit's `loadContent` and sends them to the worker, where `t256.seed` rechecks each CID; `t256.text` uses them before any 256t server, so these samples run without HashBin. After adding a sample that names saved content, run `node vendor/fragment-kit-v0.12.1/tools/self-host-256t.mjs add <cid>` (`--from https://256t.org` if 256t.us is unavailable); `tests/t256-seeds.test.js` fails if a gallery CID is not hosted, and `npm run check` verifies the copies.
4. Run `python3 -m unittest discover -s tests`, `TEST_PACKAGES=1 npm test`, and relevant browser coverage.
5. After editing `docs/*.md`, run `npm run docs` to regenerate the formatted `docs/*.html` pages the site links to. After changing shipped assets, run `npm run offline`, then `npm run check`.
6. Browser tests: `npm run test:browser`; use `BROWSER=firefox` or `BROWSER=webkit`; `FULL_GALLERY=1` tests every gallery URL. Install Playwright browsers first. Node package wheels are cached in ignored `.pyodide-cache`.

## Publishing to HashBin from the shell

Use the registered **Claude Code publisher** client for HashBin saves made by an agent, such as new or changed saved programs for the 256t samples. Do not use the page's client for this.

- Client ID: `app_1932999d-125c-4cf6-bf56-806d6df1fa3a`. Redirect URI: exactly `http://127.0.0.1:8765/callback`.
- OAuth is PKCE against `https://hashbin.org`. Listen on `127.0.0.1:8765` and open `/oauth/authorize` with scope `content:write balance:read`. Use `open` to show it in the user's default browser, where the user signs in and approves; never enter credentials. Exchange the code at `POST /oauth/token` as JSON with `grant_type`, `client_id`, `code`, `redirect_uri` and `code_verifier`.
- Publish exactly as Save to HashBin does. `POST /api/content` with a Bearer token and multipart field `content`, as `application/json` named `diagram.json`, whose body is `HashBinDocuments.serialize({src, python: {stdin: '', autorun: true}})`. The returned CID must equal the one the samples use.
- Saves spend the user's balance. Before publishing, get prices from `/api/balance`, `/api/account/settings` (`default_retention_months`) and `POST /api/payments/calculate` (`{size_bytes, retention_months}`), and confirm the total with the user.
- Keep tokens out of the repo and output, and delete them afterwards. After publishing, check that `https://256t.us/<cid>` matches `tests/fixtures/256t/<cid>`. The same documents are mirrored in the 256t.org repository (`examples/python-online-*.json`, `cids/`; its R2 upload workflow is dispatched manually).

Deployment and tests remain separate workflows. Do not claim a deployment succeeded without checking the workflow or live page. HashBin registration and switching Pages to GitHub Actions are account setup actions; report them if still needed.

## Fragment Kit

Shared contracts live in `vendor/fragment-kit-v0.12.1/docs/contracts.md`. Keep runtime bytes immutable and verify the published pin. Use `fragment-kit.config.json` and the production Python document adapter. Keep the legacy writer until all consumers have v1 readers. Python isolation, persistence, document validation and t256 remain app-owned. Keep all existing `pythononline:` keys readable; do not rewrite legacy history. `src/offline-extras.js` owns package policy and read-only page updates, while the kit owns atomic app installation/repair. Gallery packages have a separate `pythononline-packages-v1` cache. Generate shared covers after real SVG previews, regenerate docs after Markdown edits and offline hashes after any shipped changes. Run `npm test`, `npm run check`, `npm run test:contracts` and the real browser suite; CI runs Chromium, Firefox and WebKit plus mobile contracts. Report only actual browser runs.

## Work tracking

Work is tracked in [TASKS.md](TASKS.md), a
[Tasklines](https://github.com/curtcox/todo/blob/v0.2.0/docs/formats/tasklines.md) list:
the only record of what is done, in progress and left.
Plans in `todo/` hold the design; their tasks link to them.
Run the command line as `npx tasklines` (below as `tl`).
Use it instead of editing the list by hand when it can make the change: its edits are read back and refused if anything else would change.

1. At the start, `tl next --who claude` lists what you can do (a hook prints it).
   `tl show REF` explains a task.
2. Before working on a listed task, claim it: `tl start REF --who claude`. Commit
   the claim on its own.
3. Add a note for the next session only when there is something it needs:
   `tl note REF "…"`, one line.
4. Finish with evidence, in the commit with the work: `tl done REF --note "…"`.
   Or give it back with a reason: `tl release REF --who claude --note "…"`. Name
   the task's `^id` in the commit message.
5. New work found along the way: `tl add "Title" [fields]`, with `after:` or
   `needs:` if it waits on something. Don't start it unless asked.

- When the owner answers a decision task in a session, tick it and quote the answer. "Not now"
  is an answer too: `tl defer REF --until DATE`, or `--after NAME` for what it waits for.
- `[/]` means someone is working on it now. When work stops, release it and say what is left.
- Put notes in single quotes, or the shell replaces `$` and backquotes.
- Never tick a task assigned to someone else, or tagged `#external`; add a note
  instead. Tasks needing secrets, dashboards, payment or legal decisions are
  `who:curt`: prepare what can be prepared in code, then say what is left.
- Never use `--force` to get past a refusal without saying why in a note.
- Steps within one session stay in the session's own todo list, not here.
- Never put secrets in the list. Name what is needed: `needs:"npm token"`.
- CI runs `tl check --strict`, so the list must stay free of warnings.

## Ecosystem principles

This repository is part of the 256t ecosystem and follows
[PRINCIPLES.md](https://github.com/curtcox/Tools-for-pages-with-state-in-URL-fragments/blob/main/PRINCIPLES.md).
Where these instructions and the principles disagree, the principles win unless a deviation below
says otherwise. Do not add an undeclared deviation: if a task needs one, ask the owner, and record
it here once approved (PRINCIPLES.md §13).

### Deviations

From the first audit against the default branch on 2026-12-09. Each entry is backed by evidence in
this repository; rules not yet checked are listed separately. Remove an entry when it is fixed.

- **§5.1, §5.2** `legacyWriter` writes new links with the document in the query (`?compressed=` or
  `?doc=`) instead of the `#v1.` fragment. Plan: remove `legacyWriter`, since the fleet's 0.8.1
  readers accept `#v1.` (docs/contracts.md "legacyWriter"). Task: `^legacy-writer`.
- **§6.4, §12.1.1** `src/py/t256.py` hard-codes the providers `['https://256t.us/', 'https://256t.org/']`
  with a silent fallback between them (content is verified), and it is a private CID implementation.
  The app also keeps its own `vendor/hashbin-cache-v0.4.0.js`. Plan: pass the provider list from
  config into the worker. Whether the in-engine copy stays private is for the owner to decide, since
  kit ES modules cannot run inside Pyodide. Tasks: `^t256-providers`, `^t256-private`.
- **§3.2.1** The persistence sandbox origin is hard-coded in the `index.html` CSP, and its client ID
  is in a meta tag rather than in config. Plan: generate both from config, or document them as fork
  configuration. Task: `^origin-config`.
- **§3.2.1, §12.1.1** `domain-migration.js` hard-codes a fleet-wide origin map (`curtcox.github.io/*`
  to `*.hashbin.page`), and the same copy is kept in several apps. Plan: build the map from config, or
  move the module into the kit, or retire it when the migration window ends (owner to decide). Task: `^domain-migration`.

Not yet audited: §5.5 (`t256._fetch` reads without a size limit before hashing), §6.2, §10.1 (CDN
destinations), §11. Task: `^audit-rest`.
