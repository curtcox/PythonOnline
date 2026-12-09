# PyBot by Hugging Face (Apache-2.0): https://github.com/huggingface/pybot
# ~640,000 lines of plain Python across 528 files — no weights, no ML, just rules.
# Dynamically loads 9 verified HashBin (256t) chunks (8.28 MiB) on first run, then
# reuses them while this worker stays open. Edit Program input to chat and press Run.
import asyncio
import importlib
import io
import os
import pkgutil
import random
import sys
import tarfile
import time
import t256

ROOT = "/tmp/pybot"
SERVERS = ["https://256t.us/", "https://256t.org/"]
# Deterministic tar.xz of huggingface/pybot@7d63c7f (LICENSE, pybot.py, bot/), 9 chunks <= 1 MB.
CHUNKS = [
    "AAAAD0JAqynzY1Hl3fmI2t9Xqudpitd3HZfcPIfheNYc2oqmIuY3WfegghPrw_AT6bhRvfwRzl2WCBlksvhkF0jVVrIJqw",
    "AAAAD0JAVeoxSi_5g4cXFL6Id4jDbtAQZtDzjELBOSoBxaSgNc3y7bcwax8xS6cPVwmIpXJ7KJOcrgWuJ7Z91Sk6qC-4Iw",
    "AAAAD0JAhEnM5sbVOFEHZzAu7BxIwiMfDU6Y0goNWS6A10t4vzL-I9dtG9gklQ6RecjMUzQ-Sh5rZppmUP-dzBcIiXXAkw",
    "AAAAD0JAMGCq1kIXcMwMhWxmHKVNkFESn2lBfL73jbdTXLGY38s40o6Soll2YpVAE_1wSkH7IUrmbEw9vXV8UH31hpd4Bw",
    "AAAAD0JAzLjKSP_Oh5U4lLaDvaIIyfsLo_sJ6ocoL2b0N1n9Gct2ecsuZRVdaxOMAC5kvBIcTQfM7DHpgdQtPhxZOfYClQ",
    "AAAAD0JAwxzuPIPHuyN_bAzRtNCmFQuP4pUcoRPB81Ewox051cDy3G08EGG0sY_uN5eS6MFqmREVFLAQvr5SlAEuDJpwlQ",
    "AAAAD0JAJG9jPH8Lii9ZcKzf9bvnXZe2P55PtBaBLWSr7PYg9AIyVrryymzk6TR1fxn_Rw8BmXTxNPkabM6KcdmaOwDdYg",
    "AAAAD0JApyTOFJ3Smn6GniUpimrPothIOgwq0oMUT6xp4MdAAf7zVko84EynSANdyQiB4k91w4trlnla9jcGYIQE2LIgIA",
    "AAAACljkiID1Sk1CUzCB6s_XDpA4L8zSWEYXl-e-REMCd4Uj31A84Thq1OAvJcQ7L0rkY3vVcjcwYJRvhnK68ji9jBYEPQ",
]


async def fetch_chunk(cid):
    data = t256.seeded(cid)  # Python Online's own verified copy, when it has one
    if data is not None:
        return data
    for server in SERVERS:
        try:
            try:
                from pyodide.http import pyfetch
                response = await pyfetch(server + cid)
                if not response.ok:
                    continue
                data = await response.bytes()
            except ImportError:
                from urllib.request import Request, urlopen
                with urlopen(Request(server + cid, headers={"User-Agent": "PythonOnline"}), timeout=60) as r:
                    data = r.read()
        except Exception:
            continue
        if t256.cid(data) == cid:
            return data
    raise RuntimeError(f"Could not download verified 256t chunk: {cid}")


async def load_pybot():
    if "bot.runtime" in sys.modules:
        runtime = sys.modules["bot.runtime"]
        print(f"PyBot ready ({len(runtime._MODULES)} modules cached in worker).\n", flush=True)
        return runtime

    os.makedirs(ROOT, exist_ok=True)
    if ROOT not in sys.path:
        sys.path.insert(0, ROOT)

    started = time.perf_counter()
    print("Loading PyBot (huggingface/pybot · 528 files · ~640k lines):", flush=True)
    marker = os.path.join(ROOT, ".extracted")
    if not os.path.exists(marker):
        print("  Downloading: ", end="", flush=True)
        await asyncio.sleep(0)
        parts = []
        for index, cid in enumerate(CHUNKS, 1):
            parts.append(await fetch_chunk(cid))
            sep = " · " if index < len(CHUNKS) else ""
            print(f"{index}/{len(CHUNKS)}", end=sep, flush=True)
            await asyncio.sleep(0)
        archive = b"".join(parts)
        print(f" ({len(archive) / (1024 * 1024):.2f} MiB verified)", flush=True)
        print("  Extracting... ", end="", flush=True)
        await asyncio.sleep(0)
        with tarfile.open(fileobj=io.BytesIO(archive), mode="r:xz") as tf:
            tf.extractall(ROOT, filter="data")
        open(marker, "w").close()
        print("done · ", end="", flush=True)
    else:
        print("  Archive cached · ", end="", flush=True)

    import bot.modules as bot_modules
    names = sorted(entry.name for entry in pkgutil.iter_modules(bot_modules.__path__))
    total = len(names)
    print(f"Importing {total} modules: ", end="", flush=True)
    await asyncio.sleep(0)
    for index, name in enumerate(names, 1):
        try:
            importlib.import_module(f"bot.modules.{name}")
        except Exception:
            pass
        if index % 25 == 0 or index == total:
            sep = " · " if index < total else ""
            print(f"{index}", end=sep, flush=True)
            await asyncio.sleep(0)
    from bot import runtime
    print(f" ready ({time.perf_counter() - started:.1f} s)\n", flush=True)
    return runtime


prompts = [line.strip() for line in sys.stdin if line.strip()]
if not prompts:
    raise ValueError("Add one chat message per line in Program input.")

random.seed(42)
runtime = await load_pybot()
memory = {}
for prompt in prompts:
    print(f"user: {prompt}", flush=True)
    turn_start = time.perf_counter()
    result = runtime.turn(prompt, memory)
    ms = (time.perf_counter() - turn_start) * 1000
    reply = " ".join(str(result["reply"]).split()) or "Hello!"
    winner = result.get("module") or "fallback"
    candidates = result.get("candidates") or []
    trace = ", ".join(
        f"{c['module']}*{c['priority']}" if c["module"] == winner else f"{c['module']}:{c['priority']}"
        for c in candidates
    )
    print(f"pybot: {reply}")
    print(f"  [{winner} | candidates ({len(candidates)}): {trace or 'none'} | {ms:.0f} ms]\n", flush=True)

# PyBot is licensed under the Apache License, Version 2.0 (see /tmp/pybot/LICENSE).
# Copyright Hugging Face. Source: https://github.com/huggingface/pybot
