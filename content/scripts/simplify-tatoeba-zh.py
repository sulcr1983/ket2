#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""RECURRING: 把 Tatoeba 中文句导出（cmn_sentences.tsv）统一转为简体（D-242 例句清洗）。

Tatoeba 中文句繁简混用（如「我們試試看！」），儿童学习统一用简体。
用 opencc t2s 逐行转换第 3 列文本，输出 cmn_simplified.tsv 供 import-tatoeba.mjs 使用。

用法：
  python content/scripts/simplify-tatoeba-zh.py \
    [--in=D:/test/_refs/tatoeba/cmn_sentences.tsv] \
    [--out=D:/test/_refs/tatoeba/cmn_simplified.tsv]
"""
import argparse
import opencc

ap = argparse.ArgumentParser()
ap.add_argument("--in", dest="src", default="D:/test/_refs/tatoeba/cmn_sentences.tsv")
ap.add_argument("--out", dest="dst", default="D:/test/_refs/tatoeba/cmn_simplified.tsv")
a = ap.parse_args()

conv = opencc.OpenCC("t2s")
n = 0
changed = 0
with open(a.src, encoding="utf-8") as f, open(a.dst, "w", encoding="utf-8") as o:
    for line in f:
        parts = line.rstrip("\n").split("\t")
        if len(parts) < 3:
            o.write(line)
            continue
        old = parts[2]
        new = conv.convert(old)
        if new != old:
            changed += 1
        parts[2] = new
        o.write("\t".join(parts) + "\n")
        n += 1
print(f"lines={n} changed_to_simplified={changed}")
