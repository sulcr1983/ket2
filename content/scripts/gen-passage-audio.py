#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""D-273：给读课文缺失逐句音频的篇生成音频（edge-tts）。

读 public/content/packs/ket-reading-{a2,b1}-2026 最新版本 pack.json 中 `audio.status = none` 的篇，
对每句 `en` 生成 `content/source/audio/passage/<passageId>/<i>.mp3`（已存在则跳过）。
之后重跑 build-reading-pack 会把 audio.status 标为 ok 并复制到 public/content/audio/passage。

用法：
  python content/scripts/gen-passage-audio.py --limit 5
  python content/scripts/gen-passage-audio.py --concurrency 8
"""
import argparse
import asyncio
import glob
import json
import os
import sys

import edge_tts

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
SRC_DIR = os.path.join(ROOT, "content", "source", "audio", "passage")
VOICE = os.environ.get("TTS_VOICE", "en-GB-SoniaNeural")
RATE = os.environ.get("TTS_RATE", "-8%")
PROXY = os.environ.get("EDGE_PROXY") or None
MIN_BYTES = 500

DEFAULT_GLOBS = [
    "public/content/packs/ket-reading-a2-2026/*/pack.json",
    "public/content/packs/ket-reading-b1-2026/*/pack.json",
]


def latest(dirs):
    out = []
    for pattern in dirs:
        files = glob.glob(os.path.join(ROOT, pattern))
        if files:
            files.sort()
            out.append(files[-1])
    return out


def collect(pack_globs):
    tasks = []
    seen = set()
    stats = {"passages": 0, "nonePassages": 0, "sentences": 0, "skipExisting": 0}
    for pack_path in latest(pack_globs):
        pack = json.load(open(pack_path, encoding="utf-8"))
        for passage in pack.get("passages") or []:
            stats["passages"] += 1
            if (passage.get("audio") or {}).get("status") == "ok":
                continue
            stats["nonePassages"] += 1
            pid = passage.get("passageId")
            for sentence in passage.get("sentences") or []:
                en = (sentence.get("en") or "").strip()
                i = sentence.get("i")
                if not en or i is None:
                    continue
                stats["sentences"] += 1
                out = os.path.join(SRC_DIR, str(pid), f"{i}.mp3")
                if out in seen:
                    continue
                seen.add(out)
                # D-273：audio.status=none 的篇多是「句数≠音频数」（旧音频多/少一个）——
                # 按当前句子重新生成逐句音频；旧文件改名 .bak 保留（build 只读 .mp3，不再干扰对齐）。
                if os.path.exists(out):
                    try:
                        os.replace(out, out + ".bak")
                    except OSError:
                        pass
                tasks.append((f"{pid}-{i}", en, out))
    print(f"统计: {json.dumps(stats, ensure_ascii=False)}  待生成: {len(tasks)}", flush=True)
    return tasks


async def gen_one(sem, key, text, out, results):
    async with sem:
        try:
            os.makedirs(os.path.dirname(out), exist_ok=True)
            kwargs = {"rate": RATE}
            if PROXY:
                kwargs["proxy"] = PROXY
            await edge_tts.Communicate(text, VOICE, **kwargs).save(out)
            if not os.path.exists(out) or os.path.getsize(out) < MIN_BYTES:
                results["fail"].append((key, "too-small"))
                if os.path.exists(out):
                    os.remove(out)
                return
            results["ok"] += 1
        except Exception as ex:  # noqa: BLE001
            results["fail"].append((key, str(ex)[:120]))


async def run(tasks, concurrency):
    sem = asyncio.Semaphore(concurrency)
    results = {"ok": 0, "fail": []}
    done = 0
    total = len(tasks)

    async def worker(key, text, out):
        nonlocal done
        await gen_one(sem, key, text, out, results)
        done += 1
        if done % 50 == 0 or done == total:
            print(f"  进度 {done}/{total}  ok={results['ok']} fail={len(results['fail'])}", flush=True)

    await asyncio.gather(*[worker(k, t, o) for k, t, o in tasks])
    return results


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--packs", nargs="*", default=DEFAULT_GLOBS)
    ap.add_argument("--limit", type=int, default=0)
    ap.add_argument("--concurrency", type=int, default=8)
    a = ap.parse_args()

    tasks = collect(a.packs)
    if a.limit:
        tasks = tasks[: a.limit]
        print(f"  本次限制: {len(tasks)}", flush=True)
    res = asyncio.run(run(tasks, a.concurrency))
    print(f"完成: ok={res['ok']}  fail={len(res['fail'])}", flush=True)
    for f in res["fail"][:20]:
        print("  FAIL", f, flush=True)
    if res["fail"] and res["ok"] == 0:
        sys.exit(1)
