#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""D-273：给口语包缺失音频补 edge-tts 音频（content/source/audio/s/）。

覆盖两类缺口：
  1. KET Part 2 追问轮的示范音：`<item.id>-f<n>-a.mp3`（sample[n]，n 从 1 起对应 followups 下标）；
  2. ELLLO 双人对话（样板包）每轮 prompt/sample：`elllo-<lessonId>-<kk>.mp3` + `-a.mp3`
     （与 build-speaking-pack.mjs 的 elllo 分支命名一致：相邻两句配对，k 从 1 起两位补零）。

只补缺：文件已存在且 >= 500B 跳过。--sync-public 同步到 public/content/audio/s。

用法：
  python content/scripts/gen-speaking-audio.py --limit 4
  python content/scripts/gen-speaking-audio.py --sync-public
"""
import argparse
import asyncio
import json
import os
import shutil
import sys

import edge_tts

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
SRC_S = os.path.join(ROOT, "content", "source", "audio", "s")
PUB_S = os.path.join(ROOT, "public", "content", "audio", "s")
VOICE = os.environ.get("TTS_VOICE", "en-GB-SoniaNeural")
RATE = os.environ.get("TTS_RATE", "-8%")
PROXY = os.environ.get("EDGE_PROXY") or None
MIN_BYTES = 500

KET_SRC = "content/source/data/wordpacks/speaking-ket-part1-part2.json"
ELLLO_SRC = "content/source/data/wordpacks/elllo-speaking-sample.json"


def collect():
    tasks = []
    seen = set()
    stats = {"ketFollowups": 0, "ellloPrompts": 0, "ellloSamples": 0, "skipExisting": 0}

    def add(name, text, kind):
        out = os.path.join(SRC_S, name)
        if out in seen:
            return
        seen.add(out)
        if os.path.exists(out) and os.path.getsize(out) >= MIN_BYTES:
            stats["skipExisting"] += 1
            return
        stats[kind] += 1
        tasks.append((name, text, out))

    ket_path = os.path.join(ROOT, KET_SRC)
    if os.path.exists(ket_path):
        data = json.load(open(ket_path, encoding="utf-8"))
        for item in data.get("items") or []:
            if item.get("mode") != "part2":
                continue
            samples = item.get("sample")
            followups = item.get("followups") or []
            if not isinstance(samples, list):
                continue
            for idx in range(len(followups)):
                text = str(samples[idx + 1] if idx + 1 < len(samples) else "").strip()
                if not text:
                    continue
                add(f"{item['id']}-f{idx + 1}-a.mp3", text, "ketFollowups")

    elllo_path = os.path.join(ROOT, ELLLO_SRC)
    if os.path.exists(elllo_path):
        data = json.load(open(elllo_path, encoding="utf-8"))
        for lesson in data.get("lessons") or []:
            lesson_id = str(lesson.get("lessonId") or "").strip()
            turns = lesson.get("turns") or []
            k = 0
            i = 0
            while i < len(turns):
                k += 1
                prompt = str(turns[i].get("text") or "").strip()
                sample = str(turns[i + 1].get("text") or "").strip() if i + 1 < len(turns) else ""
                item_id = f"elllo-{lesson_id}-{k:02d}"
                if prompt:
                    add(f"{item_id}.mp3", prompt, "ellloPrompts")
                if sample and i + 1 < len(turns):
                    add(f"{item_id}-a.mp3", sample, "ellloSamples")
                i += 2
    return tasks, stats


async def gen_one(sem, name, text, out, results):
    async with sem:
        try:
            os.makedirs(os.path.dirname(out), exist_ok=True)
            kwargs = {"rate": RATE}
            if PROXY:
                kwargs["proxy"] = PROXY
            await edge_tts.Communicate(text, VOICE, **kwargs).save(out)
            if not os.path.exists(out) or os.path.getsize(out) < MIN_BYTES:
                results["fail"].append((name, "too-small"))
                if os.path.exists(out):
                    os.remove(out)
                return
            results["ok"] += 1
        except Exception as ex:  # noqa: BLE001
            results["fail"].append((name, str(ex)[:120]))


async def run(tasks, concurrency):
    sem = asyncio.Semaphore(concurrency)
    results = {"ok": 0, "fail": []}
    done = 0
    total = len(tasks)

    async def worker(name, text, out):
        nonlocal done
        await gen_one(sem, name, text, out, results)
        done += 1
        if done % 20 == 0 or done == total:
            print(f"  进度 {done}/{total}  ok={results['ok']} fail={len(results['fail'])}", flush=True)

    await asyncio.gather(*[worker(n, t, o) for n, t, o in tasks])
    return results


def sync_public():
    n = 0
    os.makedirs(PUB_S, exist_ok=True)
    for fn in os.listdir(SRC_S):
        if not fn.endswith(".mp3"):
            continue
        dst = os.path.join(PUB_S, fn)
        if not os.path.exists(dst):
            shutil.copy2(os.path.join(SRC_S, fn), dst)
            n += 1
    return n


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--limit", type=int, default=0)
    ap.add_argument("--concurrency", type=int, default=8)
    ap.add_argument("--sync-public", action="store_true")
    a = ap.parse_args()

    tasks, stats = collect()
    print(f"统计: {json.dumps(stats, ensure_ascii=False)}  待生成: {len(tasks)}", flush=True)
    if a.limit:
        tasks = tasks[: a.limit]
        print(f"  本次限制: {len(tasks)}", flush=True)
    res = asyncio.run(run(tasks, a.concurrency))
    print(f"完成: ok={res['ok']}  fail={len(res['fail'])}", flush=True)
    for f in res["fail"][:20]:
        print("  FAIL", f, flush=True)
    if a.sync_public:
        print(f"同步到 public: 新增 {sync_public()} 个", flush=True)
    if res["fail"] and res["ok"] == 0:
        sys.exit(1)
