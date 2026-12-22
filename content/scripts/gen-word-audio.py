#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""RECURRING: 用 edge-tts 批量补齐基础词池的词头发音（D-242 音频层）。

背景：现有词音仅 ~3,704 条（多为 V1 继承真人录音），全池 24,079 词缺词音 2 万+。
词音不进 build precache、运行时按词库包预热（prefetchPackMedia），所以全量生成
放静态目录不会撑大 PWA 安装包，只缓存用户实际安装的包对应音频。

规则：
  - 文本用词条 `w`（词头，如 "a bit"），文件名用 `slug`（如 a_bit.mp3）；
  - 只补缺口：source/audio/w/<slug>.mp3 不存在或 < 500B 才生成；
  - 音色与例句音一致 en-GB-SoniaNeural（英音，匹配池里英音 IPA）；
  - 生成到 content/source/audio/w/，--sync-public 再复制到 public/content/audio/w/；
  - 断点续传：已存在的跳过，失败的记入 report，可重跑。

用法：
  python content/scripts/gen-word-audio.py --limit 20            # 连通/抽样
  python content/scripts/gen-word-audio.py --concurrency 8       # 全量补缺
  python content/scripts/gen-word-audio.py --sync-public         # 生成后同步到 public
"""
import argparse
import asyncio
import json
import os
import shutil
import sys

import edge_tts

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
VOICE = os.environ.get("TTS_VOICE", "en-GB-SoniaNeural")
RATE = os.environ.get("TTS_RATE", "-8%")
PROXY = os.environ.get("EDGE_PROXY") or None
MIN_BYTES = 500
SRC_W = os.path.join(ROOT, "content", "source", "audio", "w")
PUB_W = os.path.join(ROOT, "public", "content", "audio", "w")


def collect(pool_path, include_all=False):
    pool = json.load(open(pool_path, encoding="utf-8"))
    tasks = []
    for e in pool.get("entries") or []:
        slug = (e.get("slug") or "").strip()
        word = (e.get("w") or "").strip()
        if not slug or not word:
            continue
        out = os.path.join(SRC_W, slug + ".mp3")
        if not include_all and os.path.exists(out) and os.path.getsize(out) >= MIN_BYTES:
            continue
        tasks.append((slug, word, out))
    return tasks


async def gen_one(sem, slug, word, out, results):
    async with sem:
        try:
            os.makedirs(os.path.dirname(out), exist_ok=True)
            kwargs = {"rate": RATE}
            if PROXY:
                kwargs["proxy"] = PROXY
            await edge_tts.Communicate(word, VOICE, **kwargs).save(out)
            if not os.path.exists(out) or os.path.getsize(out) < MIN_BYTES:
                results["fail"].append((slug, "too-small"))
                if os.path.exists(out):
                    os.remove(out)
                return
            results["ok"] += 1
        except Exception as ex:  # noqa: BLE001
            results["fail"].append((slug, str(ex)[:100]))


async def run(tasks, concurrency):
    sem = asyncio.Semaphore(concurrency)
    results = {"ok": 0, "fail": []}
    done = 0
    total = len(tasks)

    async def worker(slug, word, out):
        nonlocal done
        await gen_one(sem, slug, word, out, results)
        done += 1
        if done % 200 == 0 or done == total:
            print(f"  进度 {done}/{total}  ok={results['ok']} fail={len(results['fail'])}", flush=True)

    await asyncio.gather(*[worker(s, w, o) for s, w, o in tasks])
    return results


def sync_public():
    n = 0
    os.makedirs(PUB_W, exist_ok=True)
    for fn in os.listdir(SRC_W):
        if not fn.endswith(".mp3"):
            continue
        dst = os.path.join(PUB_W, fn)
        if not os.path.exists(dst):
            shutil.copy2(os.path.join(SRC_W, fn), dst)
            n += 1
    return n


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--pool", default="content/pool/2026.12.22.4.json")
    ap.add_argument("--limit", type=int, default=0)
    ap.add_argument("--concurrency", type=int, default=8)
    ap.add_argument("--all", action="store_true", help="忽略已存在，全部重生成")
    ap.add_argument("--sync-public", action="store_true")
    a = ap.parse_args()

    tasks = collect(os.path.join(ROOT, a.pool), include_all=a.all)
    print(f"待生成词音: {len(tasks)}  音色={VOICE} 并发={a.concurrency}")
    if a.limit:
        tasks = tasks[: a.limit]
        print(f"  本次限制: {len(tasks)}")
    res = asyncio.run(run(tasks, a.concurrency))
    print(f"完成: ok={res['ok']}  fail={len(res['fail'])}")
    for f in res["fail"][:20]:
        print("  FAIL", f)
    if a.sync_public:
        print(f"同步到 public: 新增 {sync_public()} 个")
