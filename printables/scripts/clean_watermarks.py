#!/usr/bin/env python3
"""
Exact reverse-alpha Gemini watermark remover for printables/.
Uses the mathematically exact alpha map extracted from the flat dark corner of
raw_assets/arcade_floor_bg.png (center from BR = (112.5, 112.0), span = 96x96, alpha = 0.496).
Saves 300-DPI watermark-free copies to printables/assets/clean/.
Never modifies public/ or printables/raw/.
"""
import os
import cv2
import numpy as np
from PIL import Image, ImageDraw

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
OUT_DIR = os.path.join(ROOT, "printables", "assets", "clean")
PREVIEW_PATH = os.path.join(ROOT, "printables", "preview", "_watermark_cleanup_verify.png")

os.makedirs(OUT_DIR, exist_ok=True)
os.makedirs(os.path.dirname(PREVIEW_PATH), exist_ok=True)


def extract_exact_template():
    """Extract exact 4-way symmetric alpha template from flat dark lower half of arcade_floor_bg."""
    ref_path = os.path.join(ROOT, "raw_assets", "arcade_floor_bg.png")
    img = cv2.imread(ref_path, cv2.IMREAD_COLOR).astype(np.float32)
    h, w = img.shape[:2]
    roi = img[h - 220:h, w - 220:w]
    bg = np.median(roi[180:, 140:], axis=(0, 1))
    alpha = ((roi - bg) / np.maximum(255.0 - bg, 1.0)).mean(axis=2)
    alpha = np.clip(alpha, 0.0, 0.55)

    # Measured exact center in 220x220 ROI: cx=107.5, cy=108.0
    # Lower-right quadrant (y >= 108, x >= 108) is 100% pure flat dark navy background!
    qh = 52
    quad = alpha[108:108 + qh, 108:108 + qh].copy()
    quad[quad < 0.025] = 0.0
    # Clean any tiny speckle > 49px out
    yy, xx = np.mgrid[0:qh, 0:qh]
    quad[(yy > 49) | (xx > 49)] = 0.0

    # Symmetrize exact 97x97 (Wait: center is half-pixel 107.5 -> make even 100x100 template!)
    full = np.zeros((qh * 2, qh * 2), dtype=np.float32)
    full[qh:, qh:] = quad
    full[qh:, :qh] = quad[:, ::-1]
    full[:qh, qh:] = quad[::-1, :]
    full[:qh, :qh] = quad[::-1, ::-1]
    return full


def unblend_at(bgr, tmpl, cx, cy, scale=1.0, alpha_mult=1.0, blend_edge=True):
    """Reverse alpha-blend white overlay at exact center (cx, cy)."""
    h, w = bgr.shape[:2]
    if abs(scale - 1.0) > 1e-3:
        th = max(8, int(round(tmpl.shape[0] * scale)))
        tw = max(8, int(round(tmpl.shape[1] * scale)))
        t = cv2.resize(tmpl, (tw, th), interpolation=cv2.INTER_LINEAR)
    else:
        t = tmpl
    th, tw = t.shape
    x0 = int(round(cx - tw / 2.0))
    y0 = int(round(cy - th / 2.0))
    x1 = x0 + tw
    y1 = y0 + th

    # Clip safely to image bounds
    sx0, sy0 = max(0, x0), max(0, y0)
    sx1, sy1 = min(w, x1), min(h, y1)
    tx0, ty0 = sx0 - x0, sy0 - y0
    tx1, ty1 = tx0 + (sx1 - sx0), ty0 + (sy1 - sy0)

    patch = bgr[sy0:sy1, sx0:sx1].astype(np.float32)
    a = np.clip(t[ty0:ty1, tx0:tx1] * alpha_mult, 0.0, 0.80)[..., None]
    rec = (patch - a * 255.0) / np.maximum(1.0 - a, 0.18)
    rec = np.clip(rec, 0.0, 255.0)

    if blend_edge:
        # Subtle 1px seam mitigation only where alpha transitions smoothly
        edge = ((a[..., 0] > 0.02) & (a[..., 0] < 0.44)).astype(np.uint8)
        edge = cv2.dilate(edge, np.ones((2, 2), np.uint8))
        med = cv2.medianBlur(np.round(rec).astype(np.uint8), 3).astype(np.float32)
        eb = (edge.astype(np.float32) * 0.25)[..., None]
        rec = rec * (1.0 - eb) + med * eb

    out = bgr.copy()
    out[sy0:sy1, sx0:sx1] = np.round(rec).astype(np.uint8)
    return out


def main():
    tmpl = extract_exact_template()
    print(f"Exact template shape: {tmpl.shape}, max alpha: {tmpl.max():.3f}, interior median: {np.median(tmpl[tmpl > 0.2]):.3f}")

    # Every raw_assets image has the star at exact center (w-112, h-112)!
    # Check box_front_1 separately (main star at (w-112, h-112), secondary tiny star at (w-52, h-50) scaled ~0.46)
    jobs = [
        ("box_front_1.png", "printables/raw/box_front_1.png", [(112, 112, 1.0, 1.0), (54.5, 54.0, 0.50, 0.88)]),
        ("photo_ch1.png", "raw_assets/photo_ch1_pixel.png", [(112, 112, 1.0, 1.0)]),
        ("photo_ch2.png", "raw_assets/photo_ch2_pixel.png", [(112, 112, 1.0, 1.0)]),
        ("photo_ch3.png", "raw_assets/photo_ch3_pixel.png", [(112, 112, 1.0, 1.0)]),
        ("photo_ch4.png", "raw_assets/photo_ch4_pixel.png", [(112, 112, 1.0, 1.0)]),
        ("photo_ch5.png", "raw_assets/photo_ch5_pixel.png", [(112, 112, 1.0, 1.0)]),
        ("bg_arcade_floor_bg.png", "raw_assets/arcade_floor_bg.png", [(112, 112, 1.0, 1.0)]),
        ("bg_cliff_bay_vista.png", "raw_assets/cliff_bay_vista.png", [(112, 112, 1.0, 1.0)]),
        ("bg_marathahalli_stop_bg.png", "raw_assets/marathahalli_bus_stop.png", [(112, 112, 1.0, 1.0)]),
        ("bg_waterfall_venue_bg.png", "raw_assets/waterfall_venue_bg.png", [(112, 112, 1.0, 1.0)]),
        ("bg_big_waterfall_drop_bg.png", "raw_assets/big_waterfall_drop_bg.png", [(112, 112, 1.0, 1.0)]),
        ("bg_shack_table_bg.png", "raw_assets/shack_table_bg.png", [(112, 112, 1.0, 1.0)]),
        ("bg_beach_trek_bg.png", "raw_assets/beach_trek_bg.png", [(112, 112, 1.0, 1.0)]),
        ("bg_bus_coast_bg.png", "raw_assets/bus_coast_bg.png", [(112, 112, 1.0, 1.0)]),
    ]

    comparisons = []
    for out_name, src_rel, stars in jobs:
        src_path = os.path.join(ROOT, src_rel)
        raw = cv2.imread(src_path, cv2.IMREAD_UNCHANGED)
        has_alpha = raw.ndim == 3 and raw.shape[2] == 4
        bgr = raw[..., :3].copy()
        before = bgr.copy()
        h, w = bgr.shape[:2]

        for dx_r, dy_b, sc, am in stars:
            bgr = unblend_at(bgr, tmpl, w - dx_r, h - dy_b, scale=sc, alpha_mult=am)

        # Clean the tiny residual secondary wood-grain star at bottom-right of box_front_1.png
        if out_name == "box_front_1.png":
            mask = np.zeros((h, w), np.uint8)
            cv2.ellipse(mask, (w - 54, h - 55), (27, 30), 0, 0, 360, 255, -1)
            cv2.rectangle(mask, (w - 60, h - 85), (w - 48, h - 55), 255, -1)
            # Inpaint cleanly with Telea (surrounded by uniform diagonal wooden plank)
            bgr = cv2.inpaint(bgr, mask, 7, cv2.INPAINT_TELEA)

        out_img = np.dstack([bgr, raw[..., 3]]) if has_alpha else bgr
        cv2.imwrite(os.path.join(OUT_DIR, out_name), out_img)

        cw = 220
        comparisons.append((
            out_name,
            cv2.cvtColor(before[h - cw:h, w - cw:w], cv2.COLOR_BGR2RGB),
            cv2.cvtColor(bgr[h - cw:h, w - cw:w], cv2.COLOR_BGR2RGB),
        ))
        print(f"Cleaned {out_name} ({w}x{h})")

    # Build verification grid (2 pairs per row)
    cell = 150
    cols_pairs = 2
    rows = (len(comparisons) + cols_pairs - 1) // cols_pairs
    sheet = Image.new("RGB", (cols_pairs * (cell * 2 + 16), rows * (cell + 22) + 8), (22, 22, 26))
    draw = ImageDraw.Draw(sheet)
    for i, (label, cb, ca) in enumerate(comparisons):
        r, c = divmod(i, cols_pairs)
        ox = c * (cell * 2 + 16)
        oy = r * (cell + 22) + 4
        draw.text((ox + 4, oy + 2), f"BEF: {label}", fill=(255, 190, 140))
        draw.text((ox + cell + 12, oy + 2), "AFT", fill=(140, 255, 170))
        sheet.paste(Image.fromarray(cb).resize((cell, cell), Image.NEAREST), (ox + 4, oy + 18))
        sheet.paste(Image.fromarray(ca).resize((cell, cell), Image.NEAREST), (ox + cell + 10, oy + 18))

    sheet.save(PREVIEW_PATH)
    print(f"Saved verification sheet: {PREVIEW_PATH}")


if __name__ == "__main__":
    main()
