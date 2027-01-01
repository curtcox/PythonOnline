# Python Online

Write Python in your browser and see it run: [Python Online](https://python.hashbin.page/) · [sample gallery](https://python.hashbin.page/gallery.html).

A static, build-free GitHub Pages app. CPython **3.14.2** runs as WebAssembly through **Pyodide 314.0.7**, in a dedicated Web Worker. No Python execution server, account, or API key is required.

- Ace editor with Python completion, a draggable divider, error annotations, and Ctrl/Cmd+Enter to run.
- Auto-run after a 750 ms pause; execution stops after 5 seconds. Turn Auto-run off or press Run for manual execution with a running timer, a 60 second reminder, and Stop.
- Program input supplies `input()` and `sys.stdin`. Inputs are echoed like a terminal; exhausted input explains how to add more lines.
- Ordered console, matplotlib SVG/PNG figures, turtle drawings with replay and skip controls, pandas tables, Pillow images, HTML, SVG, and Markdown.
- Packages from the Pyodide distribution load from imports. Pure-Python PyPI packages can be installed with `await micropip.install(...)` or PEP 723 metadata.
- Share source and input in compressed links, opt out of running on open, shorten through is.gd, or export a QR code. HashBin loads CIDs and supports authenticated saves.
- Save a function to HashBin once, then call it from later programs by its 256t string with the built-in [`t256` module](docs/256t-calls.md).
- Download source, console text, figures, and turtle SVG/PNG. Phone layouts have Output / Code / Input tabs and More controls.
- Installable PWA, atomic offline setup, and first-use package caching. Optional gallery-package caching makes NumPy, matplotlib, pandas, Pillow, and micropip available offline.

## Local development

```sh
npm ci
npm run serve
# Open http://localhost:8000/
```

The site itself needs no Node build. Node is used for tests and preview maintenance. The first browser run downloads about 12 MB of pinned runtime assets. Matplotlib and its dependencies download on first import. Unsaved source, input, and Auto-run are stored locally unless a shared URL overrides them.

```sh
python3 -m unittest discover -s tests
npm test
TEST_PACKAGES=1 npm test       # also exercises real matplotlib; downloads on first use
npm run gallery               # runs all gallery samples with pinned Pyodide; requires internet for PyPI and 256t servers
npm run offline               # regenerate after changing any shipped file
npm run check                 # JS syntax, source/preview fingerprints, offline content hashes
npx playwright install chromium firefox webkit
npm run test:browser
BROWSER=firefox npm run test:browser
BROWSER=webkit FULL_GALLERY=1 npm run test:browser
```

Browser tests start their own HTTP server, serve the exact pinned npm runtime and downloaded wheels as a local CDN mirror, and exercise real workers, timing, rich output, sharing, mobile layout, and offline reload. Run `npm run gallery` first to populate `.pyodide-cache`. CI runs Python and Node checks plus a Chromium/Firefox/WebKit matrix independently of deployment. Local test screenshots go into ignored `test-results/`.

## Programs and packages

The gallery also includes compact adaptations of Andrej Karpathy's [micrograd](https://github.com/karpathy/micrograd), [makemore](https://github.com/karpathy/makemore), and [minbpe](https://github.com/karpathy/minbpe). Fit a line with automatic differentiation, generate names from character-pair counts, or train a byte-pair tokenizer. The latter two use Program input as their training data. These examples need no model downloads or API keys; the first two use Pyodide's matplotlib package. Source links and the original MIT notices are retained in each sample.

The [microgpt example](https://gist.github.com/karpathy/8627fe009c40f57531cb18360106ce95) trains a small transformer from scratch using scalar automatic differentiation, causal attention, and Adam, then generates names. It uses only Python's standard library and takes its training names from Program input. Its smaller model and 60 training steps keep the demo quick; for longer training, turn off Auto-run, increase `steps`, and press Run.

The [nanochat example](https://github.com/karpathy/nanochat) demonstrates an end-to-end chat training pipeline: word tokenization, text pretraining, assistant-only supervised fine-tuning, and reply sampling. Edit the `question | answer` pairs in Program input and rerun to train a fresh model and plot both training stages. This educational version uses a small NumPy feed-forward language model in place of nanochat's PyTorch transformer, with no model downloads or API keys. Its displayed losses and replies use the training data, so they demonstrate learning and memorization rather than general chat ability.

The [PyBot example](https://github.com/huggingface/pybot) runs Hugging Face's Apache-2.0 rule-based chatbot (~640,000 lines of plain Python across 528 files, with no model weights or ML). On first run, it dynamically downloads and SHA-512-verifies 9 HashBin (`256t`) archive chunks (8.28 MiB) while streaming download and module-import progress, then chats through the messages in Program input and reports each turn's winning module and arbiter candidates. It opens with Auto-run turned off so initial loading is not cut short by the 5-second Auto-run limit; subsequent runs reuse the loaded modules in the same worker. Requires internet.

The gallery includes Shiny reactive totals and a Gradio Interface pipeline. Both use real, pinned packages and Program input; change the input and rerun. Shiny's table is a static snapshot. Full interactive web interfaces require Shinylive or Gradio Lite because rich output here does not run scripts. These two samples require internet to install their PyPI dependencies.

```python
name = input("Name: ")
print(f"Hello, {name}!")

from IPython.display import HTML, Markdown, display
display(HTML("<b>It works.</b>"))
display(Markdown("## A heading\n**Bold** and `code`"))
```

Matplotlib uses the noninteractive Agg backend. `plt.show()`, `fig.show()`, and figures left open at program completion produce SVG previews and 2× PNG downloads. PNGs are captured with each figure so download works after a worker has been stopped. This is a deliberate eager-capture tradeoff; there is no server-side figure session.

```python
# /// script
# dependencies = ["humanize==4.14.0"]
# ///
import humanize
print(humanize.naturalsize(123456789))
```

The [turtle subset](docs/turtle.md) supports beginner drawing programs, loops, fills, text, circles, stamps, multiple turtles, and recursion. Event-based Tk programs are unsupported. Turtle timing and stamp shapes are approximations; there is no live cursor. A drawing is limited to 200,000 commands. Markdown supports escaped headings, inline emphasis/code, simple lists, and HTTP(S) links.

Each run gets a fresh `__main__`, reset stdin and turtle state, closed figures, default argv/working directory, and removal of imported working-directory modules. Installed packages and files remain inside the worker until Stop/replacement. Stop kills the worker because GitHub Pages cannot provide the headers needed for cooperative interruption. Desktop devices keep a warm spare; low-memory/mobile devices restart lazily. Auto-run's limit starts after dependency loading, so installing a package may take longer than five seconds. `time.sleep()` blocks Python's worker, but the page remains responsive. Console text is capped at 1 MiB or 20,000 lines.

Python code has network access, including `pyfetch` and PyPI installs. Auto-run may repeat network side effects; turn it off when needed. PyPI installations require an internet connection even after the app is available offline.

## Shared URLs and HashBin

New links carry source, input and settings in the `#v1.` fragment, which browsers never send to a server. `#<encoded source>`, `#<cid>` and `?example=<id>` also work, as do older links with the document in `?compressed=` or `?doc=`. Add `?run=0` to suppress the initial run. QR uses a saved CID link when the editor still matches that save; otherwise it includes the current document.

HashBin documents use this envelope; bare `.py` content also loads:

```json
{"format":"hashbin-diagram","version":1,"type":"python","src":"print(input())","python":{"stdin":"hello\n","autorun":true}}
```

Choose **Save to HashBin**, then **Review on HashBin**. HashBin Publish shows the size, retention, exact price and your balance, and you approve each save on hashbin.org; this app never holds a HashBin credential. If the popup is blocked, documents up to 512 KiB go through a redirect, and source, input and Auto-run are restored on return, including after a cancelled save. The HashBin SDK v0.4.0 release is vendored in `vendor/`, so it loads offline and its bytes are checked against the release hashes. Programs run in the SDK's opaque-origin sandbox by default. **More → Keep files between runs** explicitly enables the separate hashbin.app run origin; links always start opaque. See the [persistent files guide](docs/persistent-files.html). Tokens left by the earlier OAuth flow are revoked on the next load. Source plus input is limited to 5 MiB, including the JSON envelope.

Program URLs always open the linked source, Program input and Auto-run settings, regardless of this browser's saved work. The homepage opens the default sample. Use **More → Resume saved work** to recover a local draft explicitly; recovery waits for you to press Run. Viewing or running a link leaves saved drafts intact. Editing starts a new local draft and retains previous drafts for recovery. If browser storage is unavailable or full, download your work to keep it.

**HashBin registration:** “Python Online” is registered with public client ID `app_2eabd9ad-8b90-4635-accd-7583e5241f96`, set as `hashbinClientId` in `fragment-kit.config.json`. Its return URL is exactly **`https://python.hashbin.page/`** (including the trailing slash). If the registration changes, update the config, then run `node scripts/csp.mjs` (it writes the `hashbin-client-id` tag and the run origin in the security policy) and `npm run offline`.

**Shared origin.** Every app under `curtcox.github.io` shares this origin's storage. Share, sample and CID links ask before replacing the program kept in this browser. The service worker serves only cached files that match the SHA-256 hashes in `offline-assets.js` (local files), `scripts/remote-hashes.json` (pinned Pyodide and lz-string files) or the pinned Pyodide lockfile (packages), so another app cannot poison the offline cache. A Content-Security-Policy limits scripts to this site and the pinned HashBin SDK. Python runs in a cross-origin sandbox and cannot access the editor's storage. Opt-in persistent run storage is shared between programs and can be reached by other apps on the same embedding origin; keep no secrets there.

## Worker and output boundaries

Python runs only in a worker, without the DOM or localStorage/sessionStorage. In opaque mode, worker CacheStorage, IndexedDB, importScripts, and nested-worker constructors are made unavailable before user code starts, including inherited getters. Hosted mode intentionally keeps its own IndexedDB for saved files, while hiding the other APIs. Output messages are treated as data. Text uses text nodes, HTML and Markdown use script-disabled opaque sandboxed iframes with a restrictive CSP, arbitrary SVG uses inert blob images, and turtle SVG is generated from escaped text and validated numeric coordinates. These measures isolate rendered output and direct storage APIs; Python still has the network access described above. Do not treat this tool as a hardened hostile-code sandbox.

The service worker handles only this project's scope and pinned CDN URLs. It precaches the complete app and Pyodide core atomically. The pinned engine requires module workers and ships `pyodide.asm.mjs` (the plan anticipated a classic worker and `.js` loader). Updates offer **Update and reload**, preserving source first. CDN failures leave the previous complete cache available.

## Deployment

Pushes to `main` deploy the repository root through `.github/workflows/deploy.yml`; there is no build step, and unit, shared-contract and real-engine browser tests gate deployment. Enable **Settings → Pages → Source → GitHub Actions**. The public path and HashBin return URL must retain `PythonOnline` casing. Tests can also run independently. Do not commit `node_modules`, package caches, or test results.

## Credits and licenses

This unofficial tool is not affiliated with the Python Software Foundation or Pyodide. Python is a PSF trademark; the app uses its own icon. CPython is PSF-licensed and Pyodide is MPL-2.0; both are loaded unmodified from the pinned CDN, and packages retain their own licenses.

The editor and interface lineage comes from GraphvizOnline, ManimOnline, and GnuplotOnline. See [LICENSE-graphvizonline](LICENSE-graphvizonline). Ace is BSD-licensed ([notice](ace/LICENSE)); svg-pan-zoom is BSD-licensed ([notice](LICENSE-svg-pan-zoom)); the QR encoder is Project Nayuki's MIT-licensed implementation, with its notice retained in `vendor/fragment-kit-v0.3.5/src/qr/encode.js`. lz-string's notice is in `vendor/LICENSE-lz-string`. `src/py/turtle.py` is an original implementation, not a copy of CPython's Tk module.

## Canonical HashBin address

The production app is [https://python.hashbin.page/](https://python.hashbin.page/). Deployment is managed by [HashBin's first-party deployment tool](https://github.com/curtcox/hashbin.org/blob/main/scripts/deploy-owned-apps.mjs).

Shared application tools now come from the published Fragment Kit v0.4.3 pin. See the [app guide](docs/index.html) and [migration details](docs/fragment-kit-migration.html). Runtime pins stay exact; shared workflows use the immutable `v2` tag.

## Compact interface

This app uses released Fragment Kit v0.4.3 for compact controls, readable dialogs,
and individual-pane or split workspace views. On phones, primary feedback stays
visible while status details are available in More.
Current deployment evidence is recorded in the [shared rollout status](https://github.com/curtcox/Tools-for-pages-with-state-in-URL-fragments/blob/main/todo/rollout-status.md).
