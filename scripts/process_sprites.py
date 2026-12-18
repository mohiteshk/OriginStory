"""Process AI-generated sprite sheets into clean, drift-free game assets."""

from __future__ import annotations

from pathlib import Path
import cv2
import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
RAW_DIR = ROOT / "raw_assets"
OUT_SPRITES_DIR = ROOT / "public" / "assets" / "sprites"
OUT_PORTRAITS_DIR = ROOT / "public" / "assets" / "portraits"
SCRIPTS_DIR = ROOT / "scripts"

CELL_W = 48
CELL_H = 64
BOTTOM_MARGIN = 2  # Feet bottom-most opaque pixel sits at y = CELL_H - 1 - BOTTOM_MARGIN (or bottom edge at CELL_H - 2)
TARGET_IDLE_H = 56
PORTRAIT_SIZE = 128


def chroma_key_and_despill(rgba: np.ndarray) -> np.ndarray:
    """Remove green screen background, harden alpha, and despill border pixels."""
    rgb = rgba[:, :, :3]
    hsv = cv2.cvtColor(rgb, cv2.COLOR_RGB2HSV)
    h, s, v = hsv[:, :, 0], hsv[:, :, 1], hsv[:, :, 2]

    r = rgb[:, :, 0].astype(np.int16)
    g = rgb[:, :, 1].astype(np.int16)
    b = rgb[:, :, 2].astype(np.int16)
    max_rb = np.maximum(r, b)
    green_excess = g - max_rb

    # Bright/medium green screen + anti-aliased green fringe around dark outlines
    is_green_bg = (
        ((h >= 34) & (h <= 92) & (s >= 55) & (v >= 65) & (green_excess >= 20))
        | ((h >= 34) & (h <= 92) & (green_excess >= 28))
        | (green_excess >= 42)
    )

    alpha = rgba[:, :, 3].copy()
    alpha[is_green_bg] = 0
    # Harden alpha cleanly (no blurry semi-transparent ghosts)
    alpha = np.where(alpha >= 128, 255, 0).astype(np.uint8)

    # Identify opaque pixels bordering transparency (1px and 2px border) for green despill
    opaque = alpha > 0
    kernel = np.ones((3, 3), np.uint8)
    eroded = cv2.erode(opaque.astype(np.uint8), kernel, iterations=2) > 0
    border = opaque & (~eroded)

    out_rgb = rgb.copy()
    # Clamp G = min(G, max(R, B) + 8) on border pixels where G exceeds R and B
    despill_mask = border & (g > max_rb + 8)
    out_rgb[despill_mask, 1] = np.clip(max_rb[despill_mask] + 8, 0, 255).astype(np.uint8)

    # Also subtly tame milder green cast on outer 2px border
    mild_mask = border & (h >= 34) & (h <= 92) & (g > max_rb + 2)
    out_rgb[mild_mask, 1] = np.clip(max_rb[mild_mask], 0, 255).astype(np.uint8)

    result = np.dstack([out_rgb, alpha])
    return result


def strip_walk_watermark(rgba: np.ndarray) -> np.ndarray:
    """Strip Gemini sparkle watermark in bottom-right corner without touching character sneakers."""
    out = rgba.copy()
    h, w = out.shape[:2]
    # Inspect bottom-right corner patch (below/right of the bottom-right sprite)
    y0, x0 = max(0, h - 220), max(0, w - 220)
    patch_rgb = out[y0:, x0:, :3]
    patch_hsv = cv2.cvtColor(patch_rgb, cv2.COLOR_RGB2HSV)
    # Pale-green or gray-white sparkle pixels in the corner
    r = patch_rgb[:, :, 0].astype(np.int16)
    g = patch_rgb[:, :, 1].astype(np.int16)
    b = patch_rgb[:, :, 2].astype(np.int16)
    sparkle_like = (
        (patch_hsv[:, :, 2] > 180)
        & (patch_hsv[:, :, 1] < 165)
        & (r > 90)
        & (b > 90)
        & (np.abs(r - b) < 35)
    )
    # Remove only components in the far bottom-right corner (x > x0 + 130, y > y0 + 120)
    # or pale-green components disconnected from the sprite
    mask = (out[y0:, x0:, 3] > 0) | sparkle_like
    num, labels, stats, centroids = cv2.connectedComponentsWithStats(mask.astype(np.uint8))
    for i in range(1, num):
        cx, cy = centroids[i]
        bx, by, bw, bh, area = stats[i]
        # Watermark sparkle sits in bottom-right corner (cx > 120, cy > 120 inside 220x220 patch)
        if cx > 120 and cy > 110 and area < 6000:
            comp_mask = labels == i
            out[y0:, x0:, 3][comp_mask] = 0
    return out


def isolate_main_blob(alpha_cell: np.ndarray) -> np.ndarray:
    """Keep the primary sprite blob in a cell and discard stray specks/watermark."""
    fg = (alpha_cell > 0).astype(np.uint8)
    num, labels, stats, _ = cv2.connectedComponentsWithStats(fg)
    if num <= 1:
        return fg > 0

    best_idx = 1 + int(np.argmax(stats[1:, cv2.CC_STAT_AREA]))
    bx, by, bw, bh, _ = stats[best_idx]
    keep = labels == best_idx

    # Keep small legitimate sub-parts (e.g. detached pixel on edge) only if very close to main bbox
    pad = 16
    for i in range(1, num):
        if i == best_idx:
            continue
        x, y, w, h, area = stats[i]
        if area < 15:
            continue
        if (x + w >= bx - pad) and (x <= bx + bw + pad) and (y + h >= by - pad) and (y <= by + bh + pad):
            keep |= labels == i
    return keep


def process_walk_sheet(src_path: Path, dst_path: Path, label: str) -> np.ndarray:
    """Extract, align (feet baseline + upper-55% torso COM), and pack 4x3 walk sheet to 144x256."""
    raw = np.array(Image.open(src_path).convert("RGBA"))
    clean = chroma_key_and_despill(raw)
    clean = strip_walk_watermark(clean)

    img_h, img_w = clean.shape[:2]
    raw_cell_w = img_w // 3
    raw_cell_h = img_h // 4

    # First pass: isolate all 12 blobs cleanly and measure heights
    blobs: list[list[np.ndarray]] = []
    heights = np.zeros((4, 3), dtype=np.float64)

    for r in range(4):
        row_blobs: list[np.ndarray] = []
        for c in range(3):
            y1, y2 = r * raw_cell_h, (r + 1) * raw_cell_h
            x1, x2 = c * raw_cell_w, (c + 1) * raw_cell_w
            cell = clean[y1:y2, x1:x2].copy()
            keep_mask = isolate_main_blob(cell[:, :, 3])
            cell[~keep_mask, 3] = 0
            ys, xs = np.where(cell[:, :, 3] > 0)
            if len(ys) == 0:
                raise RuntimeError(f"Empty frame ({r}, {c}) in {src_path}")
            cropped = cell[ys.min() : ys.max() + 1, xs.min() : xs.max() + 1]
            row_blobs.append(cropped)
            heights[r, c] = cropped.shape[0]
        blobs.append(row_blobs)

    h_idle = heights[0, 1]
    base_scale = TARGET_IDLE_H / h_idle

    sheet = np.zeros((4 * CELL_H, 3 * CELL_W, 4), dtype=np.uint8)
    baseline_y = CELL_H - BOTTOM_MARGIN  # exclusive bottom Y (bottom-most opaque pixel at baseline_y - 1)

    for r in range(4):
        for c in range(3):
            blob = blobs[r][c]
            bh, bw = blob.shape[:2]
            rel_diff = abs(bh - h_idle) / h_idle
            # Enforce height consistency if frame drifted > 4% vs front idle
            frame_scale = (TARGET_IDLE_H / bh) if rel_diff > 0.04 else base_scale

            new_h = max(1, int(round(bh * frame_scale)))
            new_w = max(1, int(round(bw * frame_scale)))

            # Nearest-neighbor preserves crisp 1px dark pixel-art outlines
            resized_rgb = cv2.resize(blob[:, :, :3], (new_w, new_h), interpolation=cv2.INTER_NEAREST)
            resized_a = cv2.resize(blob[:, :, 3], (new_w, new_h), interpolation=cv2.INTER_NEAREST)
            resized_a = np.where(resized_a >= 128, 255, 0).astype(np.uint8)
            resized = np.dstack([resized_rgb, resized_a])

            # Trim tightly after resize
            ys, xs = np.where(resized[:, :, 3] > 0)
            resized = resized[ys.min() : ys.max() + 1, xs.min() : xs.max() + 1]
            rh, rw = resized.shape[:2]

            # Safety clamp if wider than CELL_W (should not happen at this scale)
            if rw > CELL_W:
                fit = CELL_W / rw
                rw = CELL_W
                rh = max(1, int(round(rh * fit)))
                resized = cv2.resize(resized, (rw, rh), interpolation=cv2.INTER_NEAREST)
                resized[:, :, 3] = np.where(resized[:, :, 3] >= 128, 255, 0).astype(np.uint8)

            # Upper 55% of opaque pixels (head + hair + shoulders) horizontal center of mass
            oys, oxs = np.where(resized[:, :, 3] > 0)
            y_cutoff = oys.min() + 0.55 * (oys.max() - oys.min() + 1)
            upper_xs = oxs[oys <= y_cutoff]
            head_com_x = float(np.mean(upper_xs)) if len(upper_xs) > 0 else (rw / 2.0)

            paste_x = int(round((CELL_W / 2.0) - head_com_x))
            paste_x = max(0, min(CELL_W - rw, paste_x))
            paste_y = baseline_y - rh
            if paste_y < 0:
                # Clip only if somehow taller than baseline_y
                resized = resized[-paste_y:, :]
                rh = resized.shape[0]
                paste_y = 0

            cy0 = r * CELL_H + paste_y
            cx0 = c * CELL_W + paste_x
            sheet[cy0 : cy0 + rh, cx0 : cx0 + rw] = resized

    dst_path.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(sheet, mode="RGBA").save(dst_path)
    print(f"[walk] {label}: saved {dst_path.relative_to(ROOT)} ({sheet.shape[1]}x{sheet.shape[0]}), idle_raw_h={int(h_idle)}")
    return sheet


def detect_portrait_quadrants(rgb: np.ndarray) -> list[tuple[int, int, int, int]]:
    """Detect outer dark borders and inner cross-hair dividers to return 4 quadrant boxes (y1, y2, x1, x2)."""
    hsv = cv2.cvtColor(rgb, cv2.COLOR_RGB2HSV)
    green = (hsv[:, :, 0] >= 34) & (hsv[:, :, 0] <= 92) & (hsv[:, :, 1] > 70) & (hsv[:, :, 2] > 100)

    def find_two_spans(green_profile: np.ndarray) -> tuple[tuple[int, int], tuple[int, int]]:
        is_interior = green_profile >= 0.05
        idx = np.where(is_interior)[0]
        splits = np.where(np.diff(idx) > 1)[0] + 1
        segs = [s for s in np.split(idx, splits) if len(s) > 100]
        if len(segs) != 2:
            raise RuntimeError(f"Expected 2 interior spans, found {len(segs)}")
        inset = 2  # trim 2px inside border anti-aliasing
        return (int(segs[0][0]) + inset, int(segs[0][-1]) + 1 - inset), (
            int(segs[1][0]) + inset,
            int(segs[1][-1]) + 1 - inset,
        )

    top_span, bot_span = find_two_spans(green.mean(axis=1))
    left_span, right_span = find_two_spans(green.mean(axis=0))

    # TL, TR, BL, BR
    return [
        (top_span[0], top_span[1], left_span[0], left_span[1]),
        (top_span[0], top_span[1], right_span[0], right_span[1]),
        (bot_span[0], bot_span[1], left_span[0], left_span[1]),
        (bot_span[0], bot_span[1], right_span[0], right_span[1]),
    ]


def clean_br_portrait_watermark(rgba: np.ndarray, preserve_sleeve: bool) -> np.ndarray:
    """Remove Gemini sparkle watermark from bottom-right quadrant."""
    out = rgba.copy()
    qh, qw = out.shape[:2]
    y0, x0 = max(0, qh - 170), max(0, qw - 170)
    patch = out[y0:, x0:]
    rgb = patch[:, :, :3]
    alpha = patch[:, :, 3]
    hsv = cv2.cvtColor(rgb, cv2.COLOR_RGB2HSV)
    s, v = hsv[:, :, 1], hsv[:, :, 2]

    r = rgb[:, :, 0].astype(np.int16)
    g = rgb[:, :, 1].astype(np.int16)
    b = rgb[:, :, 2].astype(np.int16)
    max_rb = np.maximum(r, b)

    # Low-saturation gray-white sparkle pixels OR pale-green sparkle fringe
    is_sparkle = (alpha > 0) & (
        ((s < 65) & (v > 115))
        | ((g - max_rb > 20) & (r > 85) & (b > 85))
    )

    if not preserve_sleeve:
        # In me_dialogue_portrait.png the sparkle sits entirely on green bg outside the sleeve
        # Keep only largest connected component or clear sparkle pixels in bottom-right 140x140
        sub_y0, sub_x0 = max(0, patch.shape[0] - 140), max(0, patch.shape[1] - 140)
        alpha[sub_y0:, sub_x0:][is_sparkle[sub_y0:, sub_x0:]] = 0
        out[y0:, x0:, 3] = alpha
        return out

    # For dialogue portraits: sparkle may touch/overlap dark sleeve!
    dark_sleeve = (alpha > 0) & (~is_sparkle) & (v < 95)
    kernel_dil = np.ones((45, 45), np.uint8)
    sleeve_influence = cv2.dilate(dark_sleeve.astype(np.uint8), kernel_dil, iterations=1) > 0

    ys_sp, xs_sp = np.where(is_sparkle)
    if len(ys_sp) == 0:
        return out

    non_sparkle_opaque = (alpha > 0) & (~is_sparkle)
    clean_rgb = rgb.copy()
    clean_a = alpha.copy()

    for py, px in zip(ys_sp, xs_sp):
        wy1, wy2 = max(0, py - 55), min(patch.shape[0], py + 56)
        wx1, wx2 = max(0, px - 55), min(patch.shape[1], px + 56)
        win_sleeve = dark_sleeve[wy1:wy2, wx1:wx2]
        left_fg = non_sparkle_opaque[py, max(0, px - 60) : px].any()
        up_fg = non_sparkle_opaque[max(0, py - 60) : py, px].any()
        down_fg = non_sparkle_opaque[py + 1 : min(patch.shape[0], py + 60), px].any()
        right_fg = non_sparkle_opaque[py, px + 1 : min(patch.shape[1], px + 60)].any()

        sides = int(left_fg) + int(up_fg) + int(down_fg) + int(right_fg)
        if sides >= 2 and win_sleeve.sum() >= 15 and sleeve_influence[py, px]:
            sleeve_pixels = rgb[wy1:wy2, wx1:wx2][win_sleeve]
            clean_rgb[py, px] = np.median(sleeve_pixels, axis=0).astype(np.uint8)
            clean_a[py, px] = 255
        else:
            clean_a[py, px] = 0

    # Fill any tiny enclosed transparent holes inside the BR sleeve corner
    bg_mask = (clean_a == 0).astype(np.uint8)
    num_bg, labels_bg = cv2.connectedComponents(bg_mask)
    outer_labels = set(labels_bg[0, :].tolist()) | set(labels_bg[:, -1].tolist())
    for lbl in range(1, num_bg):
        if lbl not in outer_labels:
            hole_pts = np.where(labels_bg == lbl)
            if len(hole_pts[0]) > 0 and dark_sleeve.any():
                clean_rgb[hole_pts] = np.median(rgb[dark_sleeve], axis=0).astype(np.uint8)
                clean_a[hole_pts] = 255

    out[y0:, x0:, :3] = clean_rgb
    out[y0:, x0:, 3] = clean_a
    return out


def process_portrait_sheet(src_path: Path, names: list[str], preserve_sleeve_watermark: bool) -> None:
    """Split 2x2 portrait sheet, align shoulders & head scale, and export 128x128 PNGs."""
    raw = np.array(Image.open(src_path).convert("RGBA"))
    boxes = detect_portrait_quadrants(raw[:, :, :3])

    quads: list[np.ndarray] = []
    for idx, (y1, y2, x1, x2) in enumerate(boxes):
        q = raw[y1:y2, x1:x2].copy()
        q = chroma_key_and_despill(q)
        if idx == 3:
            q = clean_br_portrait_watermark(q, preserve_sleeve=preserve_sleeve_watermark)
        quads.append(q)

    # Normalize all 4 quadrants to identical crop bounds using union opaque bbox
    # (preserves floating panic ticks in gf_terrified AND locks identical shoulder alignment & head scale!)
    min_h = min(q.shape[0] for q in quads)
    min_w = min(q.shape[1] for q in quads)
    quads = [q[:min_h, :min_w] for q in quads]

    union_alpha = np.zeros((min_h, min_w), dtype=bool)
    for q in quads:
        union_alpha |= q[:, :, 3] > 0

    ys, xs = np.where(union_alpha)
    y_top, y_bot = int(ys.min()), int(ys.max()) + 1
    x_left, x_right = int(xs.min()), int(xs.max()) + 1

    # Anchor bottom-center: crop horizontally centered around union bbox center, bottom at y_bot
    crop_h = y_bot - max(0, y_top - 8)
    crop_w = x_right - x_left
    side = max(crop_h, crop_w)
    # Use full quadrant width if character spans near edges, or padded square anchored to y_bot
    cx = (x_left + x_right) // 2
    sq_y1 = max(0, y_bot - side)
    sq_y2 = y_bot
    sq_x1 = cx - side // 2
    sq_x2 = sq_x1 + side

    OUT_PORTRAITS_DIR.mkdir(parents=True, exist_ok=True)
    for name, q in zip(names, quads):
        # Create square canvas of size `side` with transparent padding if sq_x1 < 0 or sq_x2 > min_w
        canvas = np.zeros((side, side, 4), dtype=np.uint8)
        src_x1 = max(0, sq_x1)
        src_x2 = min(min_w, sq_x2)
        src_y1 = max(0, sq_y1)
        src_y2 = min(min_h, sq_y2)

        dst_x1 = src_x1 - sq_x1
        dst_y1 = side - (src_y2 - src_y1)  # Anchor bottom edge strictly to bottom of canvas
        canvas[dst_y1 : dst_y1 + (src_y2 - src_y1), dst_x1 : dst_x1 + (src_x2 - src_x1)] = q[
            src_y1:src_y2, src_x1:src_x2
        ]

        # Downsample cleanly to 128x128 with crisp outline preservation
        out_rgb = cv2.resize(canvas[:, :, :3], (PORTRAIT_SIZE, PORTRAIT_SIZE), interpolation=cv2.INTER_NEAREST)
        out_a = cv2.resize(canvas[:, :, 3], (PORTRAIT_SIZE, PORTRAIT_SIZE), interpolation=cv2.INTER_NEAREST)
        out_a = np.where(out_a >= 128, 255, 0).astype(np.uint8)
        out_rgba = np.dstack([out_rgb, out_a])

        out_path = OUT_PORTRAITS_DIR / f"{name}.png"
        Image.fromarray(out_rgba, mode="RGBA").save(out_path)
        print(f"[portrait] saved {out_path.relative_to(ROOT)} ({PORTRAIT_SIZE}x{PORTRAIT_SIZE})")


def build_verification_previews(me_sheet: np.ndarray, gf_sheet: np.ndarray) -> None:
    """Create preview_sprites.png (with magenta baseline & cyan head-center) plus walk cycle GIFs."""
    SCRIPTS_DIR.mkdir(parents=True, exist_ok=True)
    scale = 2
    cw, ch = CELL_W * scale, CELL_H * scale
    gap = 16
    pad = 16
    sheet_w = 3 * cw
    sheet_h = 4 * ch
    total_w = pad * 2 + sheet_w * 2 + gap
    total_h = pad * 2 + sheet_h + 24

    preview = Image.new("RGBA", (total_w, total_h), (26, 26, 46, 255))
    draw = ImageDraw.Draw(preview)

    for idx, (label, arr) in enumerate([("me_walk (144x256)", me_sheet), ("gf_walk (144x256)", gf_sheet)]):
        ox = pad + idx * (sheet_w + gap)
        oy = pad + 20
        draw.text((ox, pad), label, fill=(244, 213, 141, 255))

        # Subtle checkerboard behind cells
        for r in range(4):
            for c in range(3):
                cx = ox + c * cw
                cy = oy + r * ch
                bg_col = (44, 38, 66, 255) if (r + c) % 2 == 0 else (36, 31, 56, 255)
                draw.rectangle([cx, cy, cx + cw - 1, cy + ch - 1], fill=bg_col)

        scaled = Image.fromarray(arr, mode="RGBA").resize((sheet_w, sheet_h), Image.Resampling.NEAREST)
        preview.alpha_composite(scaled, (ox, oy))

        # Overlay 1px cyan head-center vertical line and 1px magenta feet-baseline
        for r in range(4):
            by = oy + r * ch + (CELL_H - BOTTOM_MARGIN - 1) * scale + (scale - 1)
            draw.line([(ox, by), (ox + sheet_w - 1, by)], fill=(255, 0, 255, 255), width=1)
        for c in range(3):
            cx = ox + c * cw + (CELL_W // 2) * scale
            draw.line([(cx, oy), (cx, oy + sheet_h - 1)], fill=(0, 255, 255, 255), width=1)

    preview_path = SCRIPTS_DIR / "preview_sprites.png"
    preview.save(preview_path)
    print(f"[preview] saved {preview_path.relative_to(ROOT)}")

    # Animated GIFs: 4 directions side-by-side looping [0, 1, 2, 1] at ~7 fps
    seq = [0, 1, 2, 1]
    for name, arr in [("me_walk_preview.gif", me_sheet), ("gf_walk_preview.gif", gf_sheet)]:
        frames: list[Image.Image] = []
        for col in seq:
            frame = Image.new("RGBA", (4 * cw, ch), (30, 27, 46, 255))
            for row in range(4):
                cell = arr[row * CELL_H : (row + 1) * CELL_H, col * CELL_W : (col + 1) * CELL_W]
                cell_img = Image.fromarray(cell, mode="RGBA").resize((cw, ch), Image.Resampling.NEAREST)
                frame.alpha_composite(cell_img, (row * cw, 0))
            frames.append(frame.convert("P", palette=Image.Palette.ADAPTIVE))
        gif_path = SCRIPTS_DIR / name
        frames[0].save(
            gif_path,
            save_all=True,
            append_images=frames[1:],
            duration=143,
            loop=0,
        )
        print(f"[preview] saved {gif_path.relative_to(ROOT)}")


def main() -> None:
    me_sheet = process_walk_sheet(
        RAW_DIR / "me_walk_sprite.png",
        OUT_SPRITES_DIR / "me_walk.png",
        "me_walk",
    )
    gf_sheet = process_walk_sheet(
        RAW_DIR / "her_walk_sprite.png",
        OUT_SPRITES_DIR / "gf_walk.png",
        "gf_walk",
    )

    process_portrait_sheet(
        RAW_DIR / "me_dialogue_portrait.png",
        ["me_happy", "me_smirk", "me_nervous", "me_dizzy"],
        preserve_sleeve_watermark=True,
    )
    process_portrait_sheet(
        RAW_DIR / "her_dialogue_portrait.png",
        ["gf_happy", "gf_terrified", "gf_smirk", "gf_squint"],
        preserve_sleeve_watermark=True,
    )

    build_verification_previews(me_sheet, gf_sheet)
    print("All sprites and portraits processed cleanly!")


if __name__ == "__main__":
    main()
