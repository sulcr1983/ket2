#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""RECURRING: 按当前例句文本重新生成例句音频（D-162）

背景：`e2/<slug>_0.mp3` 曾按 V1 的模板句（`Look at the different.`）录制；
后来例句文本被替换成真实句子（kidSrc = v1-tip / hand / gloss），音频没跟着换，
导致“听例句”读的是另一句话。

规则：只在以下情况重新生成，避免无谓覆盖：
  1. `kidSrc` 非空（文本被改过）—— 必须重录；
  2. 音频文件缺失或过小（< 500 B）。
`kidSrc` 为空且音频正常的词条保持原样（文本与录音一致）。

依赖：ket 的 edge-tts（`D:/test/ket/_tools/_passage_venv`），音色 en-GB-SoniaNeural、语速 -10%。

用法：
  python content/scripts/gen-example-audio.py --limit 5      # 连通性/抽样
  python content/scripts/gen-example-audio.py                # 全量缺口
  python content/scripts/gen-example-audio.py --concurrency 6
"""
import argparse
import asyncio
import io
import json
import os
import sys

import edge_tts

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, "..", ".."))

VOICE = "en-GB-SoniaNeural"
RATE = "-10%"
PROXY = os.environ.get("EDGE_PROXY") or None
MIN_BYTES = 500


def collect_tasks(pool_path):
    pool = json.load(io.open(pool_path, encoding="utf-8"))
    tasks = []
    for entry in pool.get("entries") or []:
        slug = (entry.get("slug") or "").strip()
        text = ((entry.get("kidEx") or {}).get("en") or "").strip()
        if not slug or not text:
            continue
        kid_src = entry.get("kidSrc") or ""
        out_src = os.path.join(ROOT, "content", "source", "audio", "e2", slug + "_0.mp3")
        size = os.path.getsize(out_src) if os.path.exists(out_src) else 0
        stale = bool(kid_src) or size < MIN_BYTES
        if stale:
            tasks.append({"slug": slug, "text": text, "kidSrc": kid_src})
    return tasks


async def gen_one(text, out_path):
    kwargs = {"rate": RATE}
    if PROXY:
        kwargs["proxy"] = PROXY
    communicate = edge_tts.Communicate(text, VOICE, **kwargs)
    buf = io.BytesIO()
    async for chunk in communicate.stream():
        if chunk["type"] == "audio":
            buf.write(chunk["data"])
    size = buf.tell()
    if size < MIN_BYTES:
        raise RuntimeError("audio too small: %d B" % size)
    with open(out_path, "wb") as f:
        f.write(buf.getvalue())
    return size


async def worker(queue, sem, stats, errors, total):
    while True:
        try:
            task = queue.get_nowait()
        except asyncio.QueueEmpty:
            return
        async with sem:
            slug = task["slug"]
            src_path = os.path.join(ROOT, "content", "source", "audio", "e2", slug + "_0.mp3")
            pub_path = os.path.join(ROOT, "public", "content", "audio", "e2", slug + "_0.mp3")
            os.makedirs(os.path.dirname(src_path), exist_ok=True)
            os.makedirs(os.path.dirname(pub_path), exist_ok=True)
            for attempt in range(3):
                try:
                    size = await gen_one(task["text"], src_path)
                    with open(src_path, "rb") as f:
                        data = f.read()
                    with open(pub_path, "wb") as f:
                        f.write(data)
                    stats["ok"] += 1
                    if stats["ok"] % 25 == 0:
                        print("  progress: %d / %d" % (stats["ok"], total), flush=True)
                    break
                except Exception as exc:  # noqa: BLE001
                    if attempt == 2:
                        stats["fail"] += 1
                        errors.append({"slug": slug, "error": str(exc)[:160]})
                    else:
                        await asyncio.sleep(1.5 * (attempt + 1))
        queue.task_done()


async def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--pool", default="content/pool/2026.12.11.2.json")
    ap.add_argument("--limit", type=int, default=0)
    ap.add_argument("--concurrency", type=int, default=6)
    ap.add_argument("--report", default="content/reports/example-audio-2026-12-11.json")
    args = ap.parse_args()

    pool_path = os.path.join(ROOT, args.pool) if not os.path.isabs(args.pool) else args.pool
    tasks = collect_tasks(pool_path)
    if args.limit:
        tasks = tasks[: args.limit]
    total = len(tasks)
    print("pending tasks: %d (voice=%s rate=%s)" % (total, VOICE, RATE), flush=True)
    if not total:
        print("nothing to do", flush=True)
        return

    queue = asyncio.Queue()
    for task in tasks:
        queue.put_nowait(task)
    sem = asyncio.Semaphore(max(1, args.concurrency))
    stats = {"ok": 0, "fail": 0}
    errors = []
    workers = [asyncio.create_task(worker(queue, sem, stats, errors, total)) for _ in range(max(1, args.concurrency))]
    await asyncio.gather(*workers)

    report_path = os.path.join(ROOT, args.report)
    os.makedirs(os.path.dirname(report_path), exist_ok=True)
    report = {
        "generatedAt": __import__("datetime").datetime.utcnow().isoformat() + "Z",
        "voice": VOICE,
        "rate": RATE,
        "pool": args.pool,
        "requested": total,
        "ok": stats["ok"],
        "fail": stats["fail"],
        "errors": errors[:50],
    }
    with io.open(report_path, "w", encoding="utf-8") as f:
        f.write(json.dumps(report, ensure_ascii=False, indent=2) + "\n")
    print(json.dumps({"requested": total, "ok": stats["ok"], "fail": stats["fail"], "report": args.report}, ensure_ascii=False), flush=True)
    if stats["fail"]:
        sys.exit(1)


if __name__ == "__main__":
    asyncio.run(main())
