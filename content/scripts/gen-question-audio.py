#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""D-273：给真题题目生成朗读音频（edge-tts，与词音/例句音同音色 en-GB-SoniaNeural）。

读取题库源 JSON，把每道题的可朗读文本（英文题干/原文/题组文本）转成 mp3，
写到 content/source/audio/q/<id>.mp3（音频根 R2 的 q/ 前缀）。

规则：
  - 只补缺：文件已存在且 >= 500B 跳过（ket-reading-2026 已有的 q 音频保留）；
  - 文本：mc3 = text + 英文 prompt；set-stem = 英文 prompt + blocks 文本；cloze = text
    （`[[n]]` 占位符替换成 "blank"）；含中文的提示不朗读；
  - id 必须满足题目音频契约 `q/<id>.mp3`（[A-Za-z0-9_-]）；
  - 断点续传：可重跑，失败的记入 report。

用法：
  python content/scripts/gen-question-audio.py --limit 3
  python content/scripts/gen-question-audio.py --concurrency 8
  python content/scripts/gen-question-audio.py --sync-public
"""
import argparse
import asyncio
import json
import os
import re
import shutil
import sys

import edge_tts

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
OUT_Q = os.path.join(ROOT, "content", "source", "audio", "q")
PUB_Q = os.path.join(ROOT, "public", "content", "audio", "q")
VOICE = os.environ.get("TTS_VOICE", "en-GB-SoniaNeural")
RATE = os.environ.get("TTS_RATE", "-8%")
PROXY = os.environ.get("EDGE_PROXY") or None
MIN_BYTES = 500
USER_AGENT = os.environ.get("TTS_UA", "")

DEFAULT_SOURCES = [
    "content/source/data/questions-a2key-sample.json",
    "content/source/data/questions-cloze-passages.json",
    "content/source/data/questions-a2mocktest.json",
]

SAFE_ID = re.compile(r"^[A-Za-z0-9_-]+$")
CJK = re.compile(r"[\u4e00-\u9fff]")
GAP = re.compile(r"\[\[(\d+)\]\]")


def sanitize(text):
    text = GAP.sub("blank", text or "")
    text = text.replace("\n", " ").replace("\r", " ")
    text = re.sub(r"\s+", " ", text).strip()
    return text


def text_for(q):
    chunks = []
    typ = q.get("type")
    if typ == "set-stem":
        prompt = (q.get("prompt") or "").strip()
        if prompt and not CJK.search(prompt):
            chunks.append(prompt)
        for block in q.get("blocks") or []:
            t = (block.get("text") or "").strip()
            if t:
                chunks.append(t)
    elif typ == "cloze":
        t = (q.get("text") or "").strip()
        if t:
            chunks.append(t)
    else:  # mc3
        t = (q.get("text") or "").strip()
        prompt = (q.get("prompt") or "").strip()
        if t:
            chunks.append(t)
        if prompt and not CJK.search(prompt):
            chunks.append(prompt)
    return sanitize(" ".join(chunks))


def collect(sources):
    tasks = []
    seen = set()
    stats = {"questions": 0, "skip_existing": 0, "skip_empty": 0, "skip_bad_id": 0, "skip_dup": 0}
    for src in sources:
        path = src if os.path.isabs(src) else os.path.join(ROOT, src)
        if not os.path.exists(path):
            print(f"  WARN source not found: {src}", flush=True)
            continue
        data = json.load(open(path, encoding="utf-8"))
        for q in data.get("questions") or []:
            stats["questions"] += 1
            qid = str(q.get("id") or "").strip()
            if not SAFE_ID.match(qid):
                stats["skip_bad_id"] += 1
                continue
            if qid in seen:
                stats["skip_dup"] += 1
                continue
            seen.add(qid)
            text = text_for(q)
            if not text:
                stats["skip_empty"] += 1
                continue
            out = os.path.join(OUT_Q, qid + ".mp3")
            if os.path.exists(out) and os.path.getsize(out) >= MIN_BYTES:
                stats["skip_existing"] += 1
                continue
            tasks.append((qid, text, out))
    print(f"题库源统计: {json.dumps(stats, ensure_ascii=False)}  待生成: {len(tasks)}", flush=True)
    return tasks


async def gen_one(sem, qid, text, out, results):
    async with sem:
        try:
            os.makedirs(os.path.dirname(out), exist_ok=True)
            kwargs = {"rate": RATE}
            if PROXY:
                kwargs["proxy"] = PROXY
            comm = edge_tts.Communicate(text, VOICE, **kwargs)
            await comm.save(out)
            if not os.path.exists(out) or os.path.getsize(out) < MIN_BYTES:
                results["fail"].append((qid, "too-small"))
                if os.path.exists(out):
                    os.remove(out)
                return
            results["ok"] += 1
        except Exception as ex:  # noqa: BLE001
            results["fail"].append((qid, str(ex)[:120]))


async def run(tasks, concurrency):
    sem = asyncio.Semaphore(concurrency)
    results = {"ok": 0, "fail": []}
    done = 0
    total = len(tasks)

    async def worker(qid, text, out):
        nonlocal done
        await gen_one(sem, qid, text, out, results)
        done += 1
        if done % 100 == 0 or done == total:
            print(f"  进度 {done}/{total}  ok={results['ok']} fail={len(results['fail'])}", flush=True)

    await asyncio.gather(*[worker(q, t, o) for q, t, o in tasks])
    return results


def sync_public():
    n = 0
    os.makedirs(PUB_Q, exist_ok=True)
    for fn in os.listdir(OUT_Q):
        if not fn.endswith(".mp3"):
            continue
        src = os.path.join(OUT_Q, fn)
        dst = os.path.join(PUB_Q, fn)
        if not os.path.exists(dst):
            shutil.copy2(src, dst)
            n += 1
    return n


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--sources", nargs="*", default=DEFAULT_SOURCES)
    ap.add_argument("--limit", type=int, default=0)
    ap.add_argument("--concurrency", type=int, default=8)
    ap.add_argument("--sync-public", action="store_true")
    a = ap.parse_args()

    tasks = collect(a.sources)
    if a.limit:
        tasks = tasks[: a.limit]
        print(f"  本次限制: {len(tasks)}", flush=True)
    res = asyncio.run(run(tasks, a.concurrency))
    print(f"完成: ok={res['ok']}  fail={len(res['fail'])}", flush=True)
    for f in res["fail"][:20]:
        print("  FAIL", f, flush=True)
    if a.sync_public:
        print(f"同步到 public: 新增 {sync_public()} 个", flush=True)
    if res["fail"]:
        sys.exit(1 if res["ok"] == 0 else 0)
