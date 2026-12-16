#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""生成 PWA maskable 图标（D-214 / D-216）

源图：public/icons/icon-512.png
输出：public/icons/icon-maskable-192.png、public/icons/icon-maskable-512.png

构图规则（spec 14 §2.12）：
  - 全幅底 --c-brand-700（#0D3B2E）
  - 源图缩至中心 66%（512 画布内 338px）并加圆角，主体落在 80% 直径安全区内
  - 与普通图标字节必须不同

依赖：Python 3 + Pillow。
用法：python content/scripts/build-maskable-icons.py
"""
import argparse
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
BRAND = (13, 59, 46, 255)  # --c-brand-700 #0d3b2e
SCALE = 0.66
CORNER_RATIO = 0.20


def build(source: Path, out512: Path, out192: Path, scale: float = SCALE) -> None:
    src = Image.open(source).convert('RGBA')
    if src.size != (512, 512):
        raise SystemExit(f'源图必须为 512x512，实际 {src.size}')

    inner = round(512 * scale)
    tile = src.resize((inner, inner), Image.LANCZOS)
    mask = Image.new('L', (inner, inner), 0)
    ImageDraw.Draw(mask).rounded_rectangle(
        [0, 0, inner - 1, inner - 1],
        radius=round(inner * CORNER_RATIO),
        fill=255,
    )
    tile.putalpha(mask)

    canvas = Image.new('RGBA', (512, 512), BRAND)
    offset = (512 - inner) // 2
    canvas.alpha_composite(tile, (offset, offset))
    canvas.save(out512, 'PNG', optimize=True)
    canvas.resize((192, 192), Image.LANCZOS).save(out192, 'PNG', optimize=True)
    print(f'wrote {out512} / {out192} (inner={inner}px, offset={offset}px)')


def main() -> None:
    parser = argparse.ArgumentParser(description='生成 PWA maskable 图标')
    parser.add_argument('--source', default=str(ROOT / 'public' / 'icons' / 'icon-512.png'))
    parser.add_argument('--out512', default=str(ROOT / 'public' / 'icons' / 'icon-maskable-512.png'))
    parser.add_argument('--out192', default=str(ROOT / 'public' / 'icons' / 'icon-maskable-192.png'))
    parser.add_argument('--scale', type=float, default=SCALE)
    args = parser.parse_args()
    build(Path(args.source), Path(args.out512), Path(args.out192), args.scale)


if __name__ == '__main__':
    main()
