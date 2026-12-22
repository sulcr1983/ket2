#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""RECURRING: 全池中文字段繁简统一（D-242 第 2/9 条）。

opencc 只清洗了 Tatoeba 中文句，但 word-atlas 例句、现有 zhMore/kidZh/senses 仍可能含繁体。
本脚本把池里**所有中文字段**统一为简体（t2s），英文字段（defEn/synonyms/antonyms/wordFamily/
examples[].en）原样保留；就地不改 eid/sid，输出新版本并重算 sha/raw/gzip 与 manifest。

用法：
  python content/scripts/simplify-pool-zh.py --in=content/pool/2026.12.22.5.json \
    --out=content/pool/2026.12.22.6.json --ver=2026.12.22.6
"""
import argparse
import gzip
import hashlib
import json
import os

import opencc

ROOT = "D:/test/ket2"
ap = argparse.ArgumentParser()
ap.add_argument("--in", dest="src", default="content/pool/2026.12.22.5.json")
ap.add_argument("--out", dest="dst", default="content/pool/2026.12.22.6.json")
ap.add_argument("--ver", default="2026.12.22.6")
a = ap.parse_args()

conv = opencc.OpenCC("t2s")
pool = json.load(open(os.path.join(ROOT, a.src), encoding="utf-8"))

changed_fields = 0
changed_words = 0


def s(text):
    """转简体并去首尾空白；返回 (新值, 是否变化)。"""
    global changed_fields
    if not isinstance(text, str) or not text.strip():
        return text, False
    new = conv.convert(text).strip()
    if new != text:
        changed_fields += 1
        return new, True
    return text, False


for e in pool["entries"]:
    before = changed_fields
    if "zh" in e:
        e["zh"], _ = s(e["zh"])
    if isinstance(e.get("zhMore"), list):
        e["zhMore"] = [x for x in (s(v)[0] for v in e["zhMore"]) if x]
    if "kidZh" in e:
        e["kidZh"], _ = s(e["kidZh"])
    if "kidScene" in e:
        e["kidScene"], _ = s(e["kidScene"])
    if "kidColl" in e:
        e["kidColl"], _ = s(e["kidColl"])
    if "waTip" in e:
        e["waTip"], _ = s(e["waTip"])
    if isinstance(e.get("collocations"), list):
        e["collocations"] = [x for x in (s(v)[0] for v in e["collocations"]) if x]
    if isinstance(e.get("kidEx"), dict) and "zh" in e["kidEx"]:
        e["kidEx"]["zh"], _ = s(e["kidEx"]["zh"])
    for ex in e.get("examples") or []:
        if isinstance(ex, dict) and "zh" in ex:
            ex["zh"], _ = s(ex["zh"])
    for sense in e.get("senses") or []:
        if not isinstance(sense, dict):
            continue
        for k in ("zh", "kid"):
            if k in sense:
                sense[k], _ = s(sense[k])
        if isinstance(sense.get("ex"), dict) and "zh" in sense["ex"]:
            sense["ex"]["zh"], _ = s(sense["ex"]["zh"])
    if changed_fields > before:
        changed_words += 1

pool["ver"] = a.ver
pool["sourceVer"] = a.src.split("/")[-1].replace(".json", "")
raw = json.dumps(pool, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
sha = hashlib.sha256(raw).hexdigest()
gz = len(gzip.compress(raw, 9))
out_path = os.path.join(ROOT, a.dst)
with open(out_path, "wb") as f:
    f.write(raw)
manifest = {
    "ver": a.ver,
    "count": len(pool["entries"]),
    "sourceVer": pool["sourceVer"],
    "sha256": sha,
    "rawBytes": len(raw),
    "gzipBytes": gz,
    "generatedAt": __import__("datetime").datetime.utcnow().isoformat() + "Z",
}
with open(out_path.replace(".json", ".manifest.json"), "w", encoding="utf-8") as f:
    json.dump(manifest, f, ensure_ascii=False, indent=2)
    f.write("\n")
print(json.dumps({"ver": a.ver, "entries": len(pool["entries"]), "changedWords": changed_words,
                  "changedFields": changed_fields, "rawBytes": len(raw), "gzipBytes": gz, "sha256": sha[:16]},
                 ensure_ascii=False, indent=2))
