#!/usr/bin/env python3
"""10초 소리 우표 PWA 아이콘 PNG 생성 (개발용 스크립트, Pillow 필요).

- public/icons/icon-192.png, icon-512.png (둥근 모서리, 투명 여백)
- public/icons/icon-maskable-512.png (전체 배경, 안전 영역 안에 내용)
- public/icons/apple-touch-icon.png (180, 꽉 찬 배경)
"""
import math
import os
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'public', 'icons')
os.makedirs(OUT, exist_ok=True)

PAPER = '#F3EBDD'
CARD = '#FFFCF5'
INK = '#1F2430'
RED = '#B8361F'
GOLD = '#E7B04A'
REGIONS = ['#B23A2A', '#176B5F', '#2B5599', '#9A4D0E', '#6D3A86', '#0C6B84']

FONT_CANDIDATES = [
    ('/System/Library/Fonts/AppleSDGothicNeo.ttc', 6),
    ('/System/Library/Fonts/AppleSDGothicNeo.ttc', 0),
    ('/System/Library/Fonts/Supplemental/AppleGothic.ttf', 0),
    ('/usr/share/fonts/truetype/noto/NotoSansKR-Bold.ttf', 0),
    ('/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc', 0),
]


def load_font(px):
    for path, index in FONT_CANDIDATES:
        if os.path.exists(path):
            try:
                return ImageFont.truetype(path, px, index=index)
            except Exception:
                try:
                    return ImageFont.truetype(path, px)
                except Exception:
                    continue
    return ImageFont.load_default()


def draw_icon(size, masked=False, full_bleed=False):
    s = 2  # supersample
    n = size * s
    img = Image.new('RGBA', (n, n), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)

    # 배경
    if full_bleed or masked:
        d.rectangle([0, 0, n, n], fill=PAPER)
    else:
        radius = int(n * 0.215)
        d.rounded_rectangle([0, 0, n - 1, n - 1], radius=radius, fill=PAPER)
        # 종이 점무늬
        step = max(6, n // 34)
        for y in range(step // 2, n, step):
            for x in range(step // 2, n, step):
                d.ellipse([x - 1.2 * s, y - 1.2 * s, x + 1.2 * s, y + 1.2 * s], fill=(31, 36, 48, 26))

    # 내용은 마스커블 안전 영역(가운데 76%) 안에 들어가게
    inner = n * (0.74 if masked else 0.84)
    cx, cy = n / 2, n / 2

    # 우표 카드 (살짝 뒤에 그림자)
    card_w = inner * 0.70
    card_h = inner * 0.86
    x0, y0 = cx - card_w / 2, cy - card_h / 2
    off = n * 0.018
    d.rounded_rectangle([x0 + off, y0 + off, x0 + card_w + off, y0 + card_h + off], radius=int(card_w * 0.06), fill=(31, 36, 48, 50))

    # 우표 테두리에 낸 톱니(구멍) 느낌: 카드 가장자리를 따라 배경색 원을 찍는다
    d.rounded_rectangle([x0, y0, x0 + card_w, y0 + card_h], radius=int(card_w * 0.055), fill=CARD, outline=INK, width=max(2, int(n * 0.011)))
    hole = card_w * 0.026
    hole_n = 8
    for i in range(1, hole_n):
        px = x0 + card_w * i / hole_n
        for py in (y0, y0 + card_h):
            d.ellipse([px - hole, py - hole, px + hole, py + hole], fill=PAPER)
        py = y0 + card_h * i / hole_n
        for px in (x0, x0 + card_w):
            d.ellipse([px - hole, py - hole, px + hole, py + hole], fill=PAPER)

    pad = card_w * 0.09
    # 권역 색 6칸 띠 (동아시아~오세아니아)
    band_y0 = y0 + pad
    band_h = card_h * 0.115
    band_x0 = x0 + pad
    band_w = card_w - pad * 2
    gap = band_w * 0.012
    tile_w = (band_w - gap * 5) / 6
    for i, color in enumerate(REGIONS):
        tx0 = band_x0 + i * (tile_w + gap)
        tx1 = tx0 + tile_w
        d.rounded_rectangle([tx0, band_y0, tx1, band_y0 + band_h], radius=int(tile_w * 0.22), fill=color)
        # 무늬 점/줄 (색만으로 구분하지 않도록)
        if i % 3 == 0:
            d.ellipse([tx0 + tile_w * 0.35, band_y0 + band_h * 0.35, tx0 + tile_w * 0.65, band_y0 + band_h * 0.65], fill=(255, 255, 255, 200))
        elif i % 3 == 1:
            d.line([tx0 + tile_w * 0.2, band_y0 + band_h * 0.7, tx1 - tile_w * 0.2, band_y0 + band_h * 0.3], fill=(255, 255, 255, 200), width=max(2, int(tile_w * 0.14)))
        else:
            d.line([tx0 + tile_w * 0.2, band_y0 + band_h * 0.35, tx1 - tile_w * 0.2, band_y0 + band_h * 0.35], fill=(255, 255, 255, 200), width=max(2, int(tile_w * 0.12)))
            d.line([tx0 + tile_w * 0.2, band_y0 + band_h * 0.65, tx1 - tile_w * 0.2, band_y0 + band_h * 0.65], fill=(255, 255, 255, 200), width=max(2, int(tile_w * 0.12)))

    # 파형 막대 (잉크)
    bars = [0.34, 0.66, 1.0, 0.72, 0.45, 0.85, 0.55]
    wave_y = y0 + card_h * 0.52
    wave_w = card_w - pad * 2
    bar_gap = wave_w * 0.035
    bar_w = (wave_w - bar_gap * (len(bars) - 1)) / len(bars)
    max_bar = card_h * 0.19
    for i, value in enumerate(bars):
        bx0 = x0 + pad + i * (bar_w + bar_gap)
        h = max_bar * value
        d.rounded_rectangle([bx0, wave_y - h, bx0 + bar_w, wave_y + h], radius=int(bar_w * 0.42), fill=INK if i not in (2, 5) else RED)

    # "10초" 글자
    font = load_font(int(card_w * 0.27))
    text = '10초'
    bbox = d.textbbox((0, 0), text, font=font)
    tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
    tx = cx - tw / 2 - bbox[0]
    ty = y0 + card_h * 0.81 - th / 2 - bbox[1]
    d.text((tx, ty), text, font=font, fill=INK)

    # 우표 소인(금빛 고리) 장식 — 오른쪽 위 모서리
    ring_r = card_w * 0.14
    rcx, rcy = x0 + card_w * 0.93, y0 + card_h * 0.03
    d.ellipse([rcx - ring_r, rcy - ring_r, rcx + ring_r, rcy + ring_r], fill=PAPER, outline=RED, width=max(3, int(card_w * 0.028)))
    d.arc([rcx - ring_r * 0.72, rcy - ring_r * 0.72, rcx + ring_r * 0.72, rcy + ring_r * 0.72], start=20, end=250, fill=GOLD, width=max(2, int(card_w * 0.03)))

    img = img.resize((size, size), Image.LANCZOS)
    return img


if __name__ == '__main__':
    draw_icon(192).save(os.path.join(OUT, 'icon-192.png'))
    draw_icon(512).save(os.path.join(OUT, 'icon-512.png'))
    draw_icon(512, masked=True).save(os.path.join(OUT, 'icon-maskable-512.png'))
    draw_icon(180, full_bleed=True).save(os.path.join(OUT, 'apple-touch-icon.png'))
    print('icons written to', OUT)
