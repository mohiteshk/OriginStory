"""Process AI-generated sprite sheets, portraits, props, and backgrounds into clean game assets."""

from __future__ import annotations

from pathlib import Path
import sys
import cv2
import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
RAW_DIR = ROOT / "raw_assets"
OUT_SPRITES_DIR = ROOT / "public" / "assets" / "sprites"
OUT_PORTRAITS_DIR = ROOT / "public" / "assets" / "portraits"
OUT_PROPS_DIR = ROOT / "public" / "assets" / "props"
OUT_BG_DIR = ROOT / "public" / "assets" / "bg"
SCRIPTS_DIR = ROOT / "scripts"

CELL_W = 48
CELL_H = 64
BOTTOM_MARGIN = 2
TARGET_IDLE_H = 56
PORTRAIT_SIZE = 128

JUMP_CELL_W = 64
JUMP_CELL_H = 64
JUMP_BOTTOM_MARGIN = 2


def chroma_key_and_despill(rgba: np.ndarray, preserve_pale_fx: bool = False) -> np.ndarray:
    """Remove green screen background, harden alpha, and despill border pixels."""
    rgb = rgba[:, :, :3]
    hsv = cv2.cvtColor(rgb, cv2.COLOR_RGB2HSV)
    h, s, v = hsv[:, :, 0], hsv[:, :, 1], hsv[:, :, 2]

    r = rgb[:, :, 0].astype(np.int16)
    g = rgb[:, :, 1].astype(np.int16)
    b = rgb[:, :, 2].astype(np.int16)
    max_rb = np.maximum(r, b)
    green_excess = g - max_rb

    if preserve_pale_fx:
        # Strict #00FF00 background match so translucent spirit puffs, sweat drops, and spirals survive intact
        pure_green = (h >= 44) & (h <= 76) & (s >= 195) & (v >= 180) & (green_excess >= 130)
        kernel3 = np.ones((3, 3), np.uint8)
        near_bg = cv2.dilate(pure_green.astype(np.uint8), kernel3, iterations=1) > 0
        fringe = near_bg & (h >= 38) & (h <= 85) & (s >= 135) & (v >= 120) & (green_excess >= 65)
        is_green_bg = pure_green | fringe
    else:
        # Bright/medium green screen + anti-aliased green fringe around dark outlines
        is_green_bg = (
            ((h >= 34) & (h <= 92) & (s >= 55) & (v >= 65) & (green_excess >= 20))
            | ((h >= 34) & (h <= 92) & (green_excess >= 28))
            | (green_excess >= 42)
        )

    alpha = rgba[:, :, 3].copy()
    alpha[is_green_bg] = 0
    alpha = np.where(alpha >= 128, 255, 0).astype(np.uint8)

    # Identify opaque pixels bordering transparency (1px and 2px border) for green despill
    opaque = alpha > 0
    kernel = np.ones((3, 3), np.uint8)
    eroded = cv2.erode(opaque.astype(np.uint8), kernel, iterations=2) > 0
    border = opaque & (~eroded)

    out_rgb = rgb.copy()
    despill_mask = border & (g > max_rb + 8)
    out_rgb[despill_mask, 1] = np.clip(max_rb[despill_mask] + 8, 0, 255).astype(np.uint8)

    mild_mask = border & (h >= 34) & (h <= 92) & (g > max_rb + 2)
    out_rgb[mild_mask, 1] = np.clip(max_rb[mild_mask], 0, 255).astype(np.uint8)

    return np.dstack([out_rgb, alpha])


def strip_corner_sparkle_rgba(rgba: np.ndarray, patch_size: int = 220) -> np.ndarray:
    """Strip Gemini sparkle watermark in bottom-right corner on transparent/green-keyed RGBA sheets."""
    out = rgba.copy()
    h, w = out.shape[:2]
    y0, x0 = max(0, h - patch_size), max(0, w - patch_size)
    patch_rgb = out[y0:, x0:, :3]
    patch_hsv = cv2.cvtColor(patch_rgb, cv2.COLOR_RGB2HSV)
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
    mask = (out[y0:, x0:, 3] > 0) | sparkle_like
    num, labels, stats, centroids = cv2.connectedComponentsWithStats(mask.astype(np.uint8))
    min_c = patch_size * 0.50
    for i in range(1, num):
        cx, cy = centroids[i]
        area = stats[i, cv2.CC_STAT_AREA]
        if cx > min_c and cy > min_c and area < 8000:
            comp_mask = labels == i
            out[y0:, x0:, 3][comp_mask] = 0
    return out


def isolate_main_blob(alpha_cell: np.ndarray, pad: int = 16) -> np.ndarray:
    """Keep the primary sprite blob in a cell and nearby parts; discard distant specks/watermark."""
    fg = (alpha_cell > 0).astype(np.uint8)
    num, labels, stats, _ = cv2.connectedComponentsWithStats(fg)
    if num <= 1:
        return fg > 0

    best_idx = 1 + int(np.argmax(stats[1:, cv2.CC_STAT_AREA]))
    bx, by, bw, bh, _ = stats[best_idx]
    keep = labels == best_idx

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
    clean = strip_corner_sparkle_rgba(clean)

    img_h, img_w = clean.shape[:2]
    raw_cell_w = img_w // 3
    raw_cell_h = img_h // 4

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
    baseline_y = CELL_H - BOTTOM_MARGIN

    for r in range(4):
        for c in range(3):
            blob = blobs[r][c]
            bh, bw = blob.shape[:2]
            rel_diff = abs(bh - h_idle) / h_idle
            frame_scale = (TARGET_IDLE_H / bh) if rel_diff > 0.04 else base_scale

            new_h = max(1, int(round(bh * frame_scale)))
            new_w = max(1, int(round(bw * frame_scale)))

            resized_rgb = cv2.resize(blob[:, :, :3], (new_w, new_h), interpolation=cv2.INTER_NEAREST)
            resized_a = cv2.resize(blob[:, :, 3], (new_w, new_h), interpolation=cv2.INTER_NEAREST)
            resized_a = np.where(resized_a >= 128, 255, 0).astype(np.uint8)
            resized = np.dstack([resized_rgb, resized_a])

            ys, xs = np.where(resized[:, :, 3] > 0)
            resized = resized[ys.min() : ys.max() + 1, xs.min() : xs.max() + 1]
            rh, rw = resized.shape[:2]

            if rw > CELL_W:
                fit = CELL_W / rw
                rw = CELL_W
                rh = max(1, int(round(rh * fit)))
                resized = cv2.resize(resized, (rw, rh), interpolation=cv2.INTER_NEAREST)
                resized[:, :, 3] = np.where(resized[:, :, 3] >= 128, 255, 0).astype(np.uint8)

            oys, oxs = np.where(resized[:, :, 3] > 0)
            y_cutoff = oys.min() + 0.55 * (oys.max() - oys.min() + 1)
            upper_xs = oxs[oys <= y_cutoff]
            head_com_x = float(np.mean(upper_xs)) if len(upper_xs) > 0 else (rw / 2.0)

            paste_x = int(round((CELL_W / 2.0) - head_com_x))
            paste_x = max(0, min(CELL_W - rw, paste_x))
            paste_y = baseline_y - rh
            if paste_y < 0:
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


def process_jump_sheet(src_path: Path, dst_path: Path) -> np.ndarray:
    """Process 4x2 side-view jump animation into 256x128 (64x64 cells) with uniform scale & no limb cropping."""
    raw = np.array(Image.open(src_path).convert("RGBA"))
    clean = chroma_key_and_despill(raw, preserve_pale_fx=False)
    clean = strip_corner_sparkle_rgba(clean, patch_size=260)

    img_h, img_w = clean.shape[:2]
    raw_cell_w = img_w // 4
    raw_cell_h = img_h // 2

    blobs: list[np.ndarray] = []
    max_raw_w = 1
    max_raw_h = 1

    for r in range(2):
        for c in range(4):
            y1, y2 = r * raw_cell_h, (r + 1) * raw_cell_h
            x1, x2 = c * raw_cell_w, (c + 1) * raw_cell_w
            cell = clean[y1:y2, x1:x2].copy()
            # Also strip any pale-green faint sparkle in bottom-right cell corner
            if r == 1 and c == 3:
                cell = strip_corner_sparkle_rgba(cell, patch_size=220)
            keep_mask = isolate_main_blob(cell[:, :, 3], pad=24)
            cell[~keep_mask, 3] = 0
            ys, xs = np.where(cell[:, :, 3] > 0)
            if len(ys) == 0:
                raise RuntimeError(f"Empty jump frame ({r}, {c}) in {src_path}")
            cropped = cell[ys.min() : ys.max() + 1, xs.min() : xs.max() + 1]
            blobs.append(cropped)
            max_raw_h = max(max_raw_h, cropped.shape[0])
            max_raw_w = max(max_raw_w, cropped.shape[1])

    # Single uniform scale so the tallest/widest extended pose fits cleanly inside 64x64 with margin
    usable_w = JUMP_CELL_W - 4
    usable_h = JUMP_CELL_H - JUMP_BOTTOM_MARGIN - 2
    uniform_scale = min(usable_w / max_raw_w, usable_h / max_raw_h)

    sheet = np.zeros((2 * JUMP_CELL_H, 4 * JUMP_CELL_W, 4), dtype=np.uint8)
    baseline_y = JUMP_CELL_H - JUMP_BOTTOM_MARGIN

    for idx, blob in enumerate(blobs):
        r = idx // 4
        c = idx % 4
        bh, bw = blob.shape[:2]
        new_w = max(1, int(round(bw * uniform_scale)))
        new_h = max(1, int(round(bh * uniform_scale)))

        resized_rgb = cv2.resize(blob[:, :, :3], (new_w, new_h), interpolation=cv2.INTER_NEAREST)
        resized_a = cv2.resize(blob[:, :, 3], (new_w, new_h), interpolation=cv2.INTER_NEAREST)
        resized_a = np.where(resized_a >= 128, 255, 0).astype(np.uint8)
        resized = np.dstack([resized_rgb, resized_a])

        ys, xs = np.where(resized[:, :, 3] > 0)
        resized = resized[ys.min() : ys.max() + 1, xs.min() : xs.max() + 1]
        rh, rw = resized.shape[:2]

        paste_x = max(0, (JUMP_CELL_W - rw) // 2)
        paste_y = max(0, baseline_y - rh)

        cy0 = r * JUMP_CELL_H + paste_y
        cx0 = c * JUMP_CELL_W + paste_x
        sheet[cy0 : cy0 + rh, cx0 : cx0 + rw] = resized

    dst_path.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(sheet, mode="RGBA").save(dst_path)
    print(f"[jump] saved {dst_path.relative_to(ROOT)} ({sheet.shape[1]}x{sheet.shape[0]}), scale={uniform_scale:.4f}")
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
        inset = 2
        return (int(segs[0][0]) + inset, int(segs[0][-1]) + 1 - inset), (
            int(segs[1][0]) + inset,
            int(segs[1][-1]) + 1 - inset,
        )

    top_span, bot_span = find_two_spans(green.mean(axis=1))
    left_span, right_span = find_two_spans(green.mean(axis=0))

    return [
        (top_span[0], top_span[1], left_span[0], left_span[1]),
        (top_span[0], top_span[1], right_span[0], right_span[1]),
        (bot_span[0], bot_span[1], left_span[0], left_span[1]),
        (bot_span[0], bot_span[1], right_span[0], right_span[1]),
    ]


def clean_br_portrait_watermark(
    rgba: np.ndarray,
    preserve_sleeve: bool,
    wm_center_in_quad: tuple[float, float] | None = None,
) -> np.ndarray:
    """Remove Gemini sparkle watermark from bottom-right portrait quadrant cleanly without punching holes in cloth."""
    out = rgba.copy()
    qh, qw = out.shape[:2]
    y0, x0 = max(0, qh - 175), max(0, qw - 175)
    patch = out[y0:, x0:]
    rgb = patch[:, :, :3]
    alpha = patch[:, :, 3]
    hsv = cv2.cvtColor(rgb, cv2.COLOR_RGB2HSV)
    s, v = hsv[:, :, 1], hsv[:, :, 2]

    r = rgb[:, :, 0].astype(np.int16)
    g = rgb[:, :, 1].astype(np.int16)
    b = rgb[:, :, 2].astype(np.int16)
    max_rb = np.maximum(r, b)

    ph, pw = patch.shape[:2]
    yy, xx = np.mgrid[0:ph, 0:pw]

    if wm_center_in_quad is not None:
        cx = wm_center_in_quad[0] - x0
        cy = wm_center_in_quad[1] - y0
        dist_astroid = (np.abs((xx - cx) / 58.0) ** 0.65) + (np.abs((yy - cy) / 58.0) ** 0.65)
        in_star = dist_astroid <= 1.0
    else:
        in_star = (xx >= pw - 145) & (yy >= ph - 145)

    # Pale/desaturated or lifted sparkle pixels inside the watermark star
    is_sparkle = (alpha > 0) & in_star & (
        ((s < 130) & (v > 105))
        | ((g - max_rb > 20) & (r > 85) & (b > 85))
    )

    if not preserve_sleeve:
        alpha[is_sparkle] = 0
        out[y0:, x0:, 3] = alpha
        return out

    cloth_fg = (alpha > 0) & (~is_sparkle)
    kernel_dil = np.ones((45, 45), np.uint8)
    sleeve_influence = cv2.dilate(cloth_fg.astype(np.uint8), kernel_dil, iterations=1) > 0

    ys_sp, xs_sp = np.where(is_sparkle)
    if len(ys_sp) == 0:
        return out

    inpaint_mask = np.zeros((ph, pw), dtype=np.uint8)
    clean_a = alpha.copy()

    for py, px in zip(ys_sp, xs_sp):
        wy1, wy2 = max(0, py - 55), min(ph, py + 56)
        wx1, wx2 = max(0, px - 55), min(pw, px + 56)
        win_cloth = cloth_fg[wy1:wy2, wx1:wx2]
        left_fg = cloth_fg[py, max(0, px - 60) : px].any()
        up_fg = cloth_fg[max(0, py - 60) : py, px].any()
        down_fg = cloth_fg[py + 1 : min(ph, py + 60), px].any()
        right_fg = cloth_fg[py, px + 1 : min(pw, px + 60)].any()

        sides = int(left_fg) + int(up_fg) + int(down_fg) + int(right_fg)
        if sides >= 2 and win_cloth.sum() >= 15 and sleeve_influence[py, px]:
            inpaint_mask[py, px] = 255
            clean_a[py, px] = 255
        else:
            clean_a[py, px] = 0

    # Fill any tiny enclosed transparent holes inside the BR clothing corner
    bg_mask = (clean_a == 0).astype(np.uint8)
    num_bg, labels_bg = cv2.connectedComponents(bg_mask)
    outer_labels = set(labels_bg[0, :].tolist()) | set(labels_bg[:, -1].tolist())
    for lbl in range(1, num_bg):
        if lbl not in outer_labels:
            hole_pts = np.where(labels_bg == lbl)
            if len(hole_pts[0]) > 0 and cloth_fg.any():
                inpaint_mask[hole_pts] = 255
                clean_a[hole_pts] = 255

    clean_rgb = rgb.copy()
    if inpaint_mask.any():
        dil_mask = cv2.dilate(inpaint_mask, np.ones((5, 5), np.uint8), iterations=1)
        inpainted = cv2.inpaint(cv2.cvtColor(clean_rgb, cv2.COLOR_RGB2BGR), dil_mask, 6, cv2.INPAINT_TELEA)
        inpainted_rgb = cv2.cvtColor(inpainted, cv2.COLOR_BGR2RGB)
        clean_rgb[inpaint_mask > 0] = inpainted_rgb[inpaint_mask > 0]

    out[y0:, x0:, :3] = clean_rgb
    out[y0:, x0:, 3] = clean_a

    # Strip any remaining bright green fringe pixels on outer bottom-right edge after inpainting
    br_patch = out[y0:, x0:]
    br_hsv = cv2.cvtColor(br_patch[:, :, :3], cv2.COLOR_RGB2HSV)
    r_b = br_patch[:, :, 0].astype(np.int16)
    g_b = br_patch[:, :, 1].astype(np.int16)
    b_b = br_patch[:, :, 2].astype(np.int16)
    ge_b = g_b - np.maximum(r_b, b_b)
    fringe_b = (br_patch[:, :, 3] > 0) & (br_hsv[:, :, 0] >= 36) & (br_hsv[:, :, 0] <= 88) & (ge_b > 28)
    br_patch[fringe_b, 3] = 0
    return out


def process_portrait_sheet(
    src_path: Path,
    names: list[str],
    preserve_sleeve_watermark: bool,
    preserve_pale_fx: bool = False,
) -> None:
    """Split 2x2 portrait sheet, align shoulders & head scale, and export 128x128 PNGs."""
    raw = np.array(Image.open(src_path).convert("RGBA"))
    raw_h, raw_w = raw.shape[:2]
    boxes = detect_portrait_quadrants(raw[:, :, :3])

    quads: list[np.ndarray] = []
    for idx, (y1, y2, x1, x2) in enumerate(boxes):
        q = raw[y1:y2, x1:x2].copy()
        q = chroma_key_and_despill(q, preserve_pale_fx=preserve_pale_fx)
        if idx == 3:
            wm_cx = (raw_w - 112.5) - x1
            wm_cy = (raw_h - 112.5) - y1
            q = clean_br_portrait_watermark(
                q,
                preserve_sleeve=preserve_sleeve_watermark,
                wm_center_in_quad=(wm_cx, wm_cy),
            )
        quads.append(q)

    min_h = min(q.shape[0] for q in quads)
    min_w = min(q.shape[1] for q in quads)
    quads = [q[:min_h, :min_w] for q in quads]

    union_alpha = np.zeros((min_h, min_w), dtype=bool)
    for q in quads:
        union_alpha |= q[:, :, 3] > 0

    ys, xs = np.where(union_alpha)
    y_top, y_bot = int(ys.min()), int(ys.max()) + 1
    x_left, x_right = int(xs.min()), int(xs.max()) + 1

    crop_h = y_bot - max(0, y_top - 8)
    crop_w = x_right - x_left
    side = max(crop_h, crop_w)
    cx = (x_left + x_right) // 2
    sq_y1 = max(0, y_bot - side)
    sq_y2 = y_bot
    sq_x1 = cx - side // 2
    sq_x2 = sq_x1 + side

    OUT_PORTRAITS_DIR.mkdir(parents=True, exist_ok=True)
    for name, q in zip(names, quads):
        canvas = np.zeros((side, side, 4), dtype=np.uint8)
        src_x1 = max(0, sq_x1)
        src_x2 = min(min_w, sq_x2)
        src_y1 = max(0, sq_y1)
        src_y2 = min(min_h, sq_y2)

        dst_x1 = src_x1 - sq_x1
        dst_y1 = side - (src_y2 - src_y1)
        canvas[dst_y1 : dst_y1 + (src_y2 - src_y1), dst_x1 : dst_x1 + (src_x2 - src_x1)] = q[
            src_y1:src_y2, src_x1:src_x2
        ]

        out_rgb = cv2.resize(canvas[:, :, :3], (PORTRAIT_SIZE, PORTRAIT_SIZE), interpolation=cv2.INTER_NEAREST)
        out_a = cv2.resize(canvas[:, :, 3], (PORTRAIT_SIZE, PORTRAIT_SIZE), interpolation=cv2.INTER_NEAREST)
        out_a = np.where(out_a >= 128, 255, 0).astype(np.uint8)
        out_rgba = np.dstack([out_rgb, out_a])

        out_path = OUT_PORTRAITS_DIR / f"{name}.png"
        Image.fromarray(out_rgba, mode="RGBA").save(out_path)
        print(f"[portrait] saved {out_path.relative_to(ROOT)} ({PORTRAIT_SIZE}x{PORTRAIT_SIZE})")


def resize_rgba_crisp(rgba: np.ndarray, dst_w: int, dst_h: int) -> np.ndarray:
    """Nearest-neighbor RGB + hardened alpha resize for pixel art props."""
    rgb = cv2.resize(rgba[:, :, :3], (dst_w, dst_h), interpolation=cv2.INTER_NEAREST)
    a = cv2.resize(rgba[:, :, 3], (dst_w, dst_h), interpolation=cv2.INTER_NEAREST)
    a = np.where(a >= 128, 255, 0).astype(np.uint8)
    return np.dstack([rgb, a])


def process_raft_and_fx_sheet() -> None:
    """Slice 2x2 raft_and_fx_sheet.png into crisp props."""
    src_path = RAW_DIR / "raft_and_fx_sheet.png"
    raw = np.array(Image.open(src_path).convert("RGBA"))
    clean = chroma_key_and_despill(raw, preserve_pale_fx=False)
    clean = strip_corner_sparkle_rgba(clean, patch_size=240)

    h, w = clean.shape[:2]
    mh, mw = h // 2, w // 2
    specs = [
        ("raft_topdown", clean[0:mh, 0:mw], 112),
        ("raft_drop", clean[0:mh, mw:w], 128),
        ("splash_burst", clean[mh:h, 0:mw], 112),
        ("beer_mug", clean[mh:h, mw:w], 64),
    ]

    OUT_PROPS_DIR.mkdir(parents=True, exist_ok=True)
    for name, quad, target_max in specs:
        ys, xs = np.where(quad[:, :, 3] > 0)
        if len(ys) == 0:
            raise RuntimeError(f"Empty quadrant {name} in {src_path}")
        trimmed = quad[ys.min() : ys.max() + 1, xs.min() : xs.max() + 1]
        th, tw = trimmed.shape[:2]
        scale = target_max / max(th, tw)
        nw = max(1, int(round(tw * scale)))
        nh = max(1, int(round(th * scale)))
        scaled = resize_rgba_crisp(trimmed, nw, nh)
        out_path = OUT_PROPS_DIR / f"{name}.png"
        Image.fromarray(scaled, mode="RGBA").save(out_path)
        print(f"[prop] saved {out_path.relative_to(ROOT)} ({nw}x{nh})")


def process_carrom_pieces() -> None:
    """Slice 2x2 carrom_pieces.png into exact circularly centered 64x64 PNGs."""
    src_path = RAW_DIR / "carrom_pieces.png"
    raw = np.array(Image.open(src_path).convert("RGBA"))
    clean = chroma_key_and_despill(raw, preserve_pale_fx=False)
    clean = strip_corner_sparkle_rgba(clean, patch_size=240)

    h, w = clean.shape[:2]
    mh, mw = h // 2, w // 2
    quads = [
        ("striker", clean[0:mh, 0:mw], 60),
        ("coin_white", clean[0:mh, mw:w], 58),
        ("coin_black", clean[mh:h, 0:mw], 58),
        ("coin_queen", clean[mh:h, mw:w], 58),
    ]

    OUT_PROPS_DIR.mkdir(parents=True, exist_ok=True)
    for name, quad, disc_px in quads:
        q = quad.copy()
        keep = isolate_main_blob(q[:, :, 3], pad=8)
        q[~keep, 3] = 0
        ys, xs = np.where(q[:, :, 3] > 0)
        trimmed = q[ys.min() : ys.max() + 1, xs.min() : xs.max() + 1]
        th, tw = trimmed.shape[:2]
        side = max(th, tw)
        sq = np.zeros((side, side, 4), dtype=np.uint8)
        oy = (side - th) // 2
        ox = (side - tw) // 2
        sq[oy : oy + th, ox : ox + tw] = trimmed

        scaled = resize_rgba_crisp(sq, disc_px, disc_px)
        canvas = np.zeros((64, 64, 4), dtype=np.uint8)
        pad = (64 - disc_px) // 2
        canvas[pad : pad + disc_px, pad : pad + disc_px] = scaled

        out_path = OUT_PROPS_DIR / f"{name}.png"
        Image.fromarray(canvas, mode="RGBA").save(out_path)
        print(f"[prop] saved {out_path.relative_to(ROOT)} (64x64)")


def process_gokarna_bus() -> None:
    """Process 1x1 gokarna_bus_sprite.png into crisp props/gokarna_bus.png."""
    src_path = RAW_DIR / "gokarna_bus_sprite.png"
    raw = np.array(Image.open(src_path).convert("RGBA"))
    clean = chroma_key_and_despill(raw, preserve_pale_fx=False)
    clean = strip_corner_sparkle_rgba(clean, patch_size=260)
    keep = isolate_main_blob(clean[:, :, 3], pad=20)
    clean[~keep, 3] = 0

    ys, xs = np.where(clean[:, :, 3] > 0)
    trimmed = clean[ys.min() : ys.max() + 1, xs.min() : xs.max() + 1]
    th, tw = trimmed.shape[:2]
    target_w = 224
    target_h = max(1, int(round(th * (target_w / tw))))
    scaled = resize_rgba_crisp(trimmed, target_w, target_h)

    OUT_PROPS_DIR.mkdir(parents=True, exist_ok=True)
    out_path = OUT_PROPS_DIR / "gokarna_bus.png"
    Image.fromarray(scaled, mode="RGBA").save(out_path)
    print(f"[prop] saved {out_path.relative_to(ROOT)} ({target_w}x{target_h})")


def remove_bg_corner_watermark(rgb: np.ndarray) -> np.ndarray:
    """Gently inpaint the bottom-right Gemini sparkle centered at (-112.5, -112.5) without flat edges."""
    out = rgb.copy()
    h, w = out.shape[:2]
    y0, x0 = max(0, h - 175), max(0, w - 175)
    y1, x1 = max(0, h - 45), max(0, w - 45)
    patch = out[y0:y1, x0:x1]
    ph, pw = patch.shape[:2]

    # Gemini sparkle center in full-res images is consistently at (w - 112.5, h - 112.5)
    cx = (w - 112.5) - x0
    cy = (h - 112.5) - y0
    yy, xx = np.mgrid[0:ph, 0:pw]
    dist_astroid = (np.abs((xx - cx) / 52.0) ** 0.65) + (np.abs((yy - cy) / 52.0) ** 0.65)
    sparkle_mask = dist_astroid <= 1.0

    mask_u8 = (sparkle_mask.astype(np.uint8)) * 255
    mask_u8 = cv2.dilate(mask_u8, np.ones((5, 5), np.uint8), iterations=1)

    inpainted_bgr = cv2.inpaint(
        cv2.cvtColor(patch, cv2.COLOR_RGB2BGR),
        mask_u8,
        inpaintRadius=6,
        flags=cv2.INPAINT_TELEA,
    )
    out[y0:y1, x0:x1] = cv2.cvtColor(inpainted_bgr, cv2.COLOR_BGR2RGB)
    return out


def process_backgrounds() -> None:
    """Clean watermark and crisp-scale full-bleed 16:9 backgrounds (640x360) and carrom_board (512x512)."""
    OUT_BG_DIR.mkdir(parents=True, exist_ok=True)
    bg_16_9 = [
        "big_waterfall_drop_bg.png",
        "waterfall_venue_bg.png",
        "bus_coast_bg.png",
        "beach_trek_bg.png",
        "shack_table_bg.png",
    ]
    for fname in bg_16_9:
        src = RAW_DIR / fname
        rgb = np.array(Image.open(src).convert("RGB"))
        cleaned = remove_bg_corner_watermark(rgb)
        # INTER_NEAREST preserves crisp pixel-art edges without blurry halos
        scaled = cv2.resize(cleaned, (640, 360), interpolation=cv2.INTER_NEAREST)
        out_path = OUT_BG_DIR / fname
        Image.fromarray(scaled, mode="RGB").save(out_path)
        print(f"[bg] saved {out_path.relative_to(ROOT)} (640x360)")

    # Carrom board: 2048x2048 -> exact 4x integer scale to 512x512
    cb_src = RAW_DIR / "carrom_board.png"
    cb_rgb = np.array(Image.open(cb_src).convert("RGB"))
    cb_cleaned = remove_bg_corner_watermark(cb_rgb)
    cb_scaled = cv2.resize(cb_cleaned, (512, 512), interpolation=cv2.INTER_NEAREST)
    cb_out = OUT_BG_DIR / "carrom_board.png"
    Image.fromarray(cb_scaled, mode="RGB").save(cb_out)
    print(f"[bg] saved {cb_out.relative_to(ROOT)} (512x512)")


def build_verification_previews(
    me_sheet: np.ndarray,
    gf_sheet: np.ndarray,
    me_shirtless_sheet: np.ndarray,
    me_arcade_sheet: np.ndarray,
    gf_arcade_sheet: np.ndarray,
    me_jump_sheet: np.ndarray,
) -> None:
    """Create preview_sprites.png (with baselines & centers) plus walk & jump cycle GIFs."""
    SCRIPTS_DIR.mkdir(parents=True, exist_ok=True)
    scale = 2
    cw, ch = CELL_W * scale, CELL_H * scale
    gap = 16
    pad = 16
    sheet_w = 3 * cw
    sheet_h = 4 * ch
    jcw, jch = JUMP_CELL_W * scale, JUMP_CELL_H * scale
    jump_w = 4 * jcw
    jump_h = 2 * jch

    walk_entries = [
        ("me_walk (144x256)", me_sheet),
        ("gf_walk (144x256)", gf_sheet),
        ("me_walk_shirtless (144x256)", me_shirtless_sheet),
        ("me_walk_arcade (144x256)", me_arcade_sheet),
        ("gf_walk_arcade (144x256)", gf_arcade_sheet),
    ]
    total_w = pad * 2 + sheet_w * len(walk_entries) + gap * (len(walk_entries) - 1)
    total_h = pad * 3 + sheet_h + jump_h + 48

    preview = Image.new("RGBA", (total_w, total_h), (26, 26, 46, 255))
    draw = ImageDraw.Draw(preview)

    for idx, (label, arr) in enumerate(walk_entries):
        ox = pad + idx * (sheet_w + gap)
        oy = pad + 20
        draw.text((ox, pad), label, fill=(244, 213, 141, 255))

        for r in range(4):
            for c in range(3):
                cx = ox + c * cw
                cy = oy + r * ch
                bg_col = (44, 38, 66, 255) if (r + c) % 2 == 0 else (36, 31, 56, 255)
                draw.rectangle([cx, cy, cx + cw - 1, cy + ch - 1], fill=bg_col)

        scaled = Image.fromarray(arr, mode="RGBA").resize((sheet_w, sheet_h), Image.Resampling.NEAREST)
        preview.alpha_composite(scaled, (ox, oy))

        for r in range(4):
            by = oy + r * ch + (CELL_H - BOTTOM_MARGIN - 1) * scale + (scale - 1)
            draw.line([(ox, by), (ox + sheet_w - 1, by)], fill=(255, 0, 255, 255), width=1)
        for c in range(3):
            cx = ox + c * cw + (CELL_W // 2) * scale
            draw.line([(cx, oy), (cx, oy + sheet_h - 1)], fill=(0, 255, 255, 255), width=1)

    # Bottom row: me_jump (256x128)
    jox = pad
    joy = pad * 2 + sheet_h + 40
    draw.text((jox, pad * 2 + sheet_h + 20), "me_jump (256x128, 64x64 cells)", fill=(244, 213, 141, 255))
    for r in range(2):
        for c in range(4):
            cx = jox + c * jcw
            cy = joy + r * jch
            bg_col = (44, 38, 66, 255) if (r + c) % 2 == 0 else (36, 31, 56, 255)
            draw.rectangle([cx, cy, cx + jcw - 1, cy + jch - 1], fill=bg_col)
    jscaled = Image.fromarray(me_jump_sheet, mode="RGBA").resize((jump_w, jump_h), Image.Resampling.NEAREST)
    preview.alpha_composite(jscaled, (jox, joy))
    for r in range(2):
        by = joy + r * jch + (JUMP_CELL_H - JUMP_BOTTOM_MARGIN - 1) * scale + (scale - 1)
        draw.line([(jox, by), (jox + jump_w - 1, by)], fill=(255, 0, 255, 255), width=1)
    for c in range(4):
        cx = jox + c * jcw + (JUMP_CELL_W // 2) * scale
        draw.line([(cx, joy), (cx, joy + jump_h - 1)], fill=(0, 255, 255, 255), width=1)

    preview_path = SCRIPTS_DIR / "preview_sprites.png"
    preview.save(preview_path)
    print(f"[preview] saved {preview_path.relative_to(ROOT)}")

    seq = [0, 1, 2, 1]
    for name, arr in [
        ("me_walk_preview.gif", me_sheet),
        ("gf_walk_preview.gif", gf_sheet),
        ("me_walk_shirtless_preview.gif", me_shirtless_sheet),
        ("me_walk_arcade_preview.gif", me_arcade_sheet),
        ("gf_walk_arcade_preview.gif", gf_arcade_sheet),
    ]:
        frames: list[Image.Image] = []
        for col in seq:
            frame = Image.new("RGBA", (4 * cw, ch), (30, 27, 46, 255))
            for row in range(4):
                cell = arr[row * CELL_H : (row + 1) * CELL_H, col * CELL_W : (col + 1) * CELL_W]
                cell_img = Image.fromarray(cell, mode="RGBA").resize((cw, ch), Image.Resampling.NEAREST)
                frame.alpha_composite(cell_img, (row * cw, 0))
            frames.append(frame.convert("P", palette=Image.Palette.ADAPTIVE))
        gif_path = SCRIPTS_DIR / name
        frames[0].save(gif_path, save_all=True, append_images=frames[1:], duration=143, loop=0)
        print(f"[preview] saved {gif_path.relative_to(ROOT)}")

    # Animated jump GIF across all 8 frames
    jump_frames: list[Image.Image] = []
    for idx in range(8):
        r, c = idx // 4, idx % 4
        frame = Image.new("RGBA", (jcw, jch), (30, 27, 46, 255))
        cell = me_jump_sheet[r * JUMP_CELL_H : (r + 1) * JUMP_CELL_H, c * JUMP_CELL_W : (c + 1) * JUMP_CELL_W]
        cell_img = Image.fromarray(cell, mode="RGBA").resize((jcw, jch), Image.Resampling.NEAREST)
        frame.alpha_composite(cell_img, (0, 0))
        jump_frames.append(frame.convert("P", palette=Image.Palette.ADAPTIVE))
    jump_gif = SCRIPTS_DIR / "me_jump_preview.gif"
    jump_frames[0].save(jump_gif, save_all=True, append_images=jump_frames[1:], duration=200, loop=0)
    print(f"[preview] saved {jump_gif.relative_to(ROOT)}")


def process_grid_action_sheet(
    src_path: Path,
    dst_path: Path,
    cols: int,
    rows: int,
    cell_w: int = 64,
    cell_h: int = 64,
    bottom_margin: int = 2,
    preserve_pale_fx: bool = True,
) -> np.ndarray:
    """Process a uniform grid action spritesheet into clean cell_w x cell_h cells preserving detached FX."""
    raw = np.array(Image.open(src_path).convert("RGBA"))
    clean = chroma_key_and_despill(raw, preserve_pale_fx=preserve_pale_fx)
    clean = strip_corner_sparkle_rgba(clean, patch_size=240)

    # Secondary safety despill for any bright anti-aliased lime halo on detached sparkles
    rgb = clean[:, :, :3].astype(np.int16)
    alpha = clean[:, :, 3]
    r, g, b = rgb[:, :, 0], rgb[:, :, 1], rgb[:, :, 2]
    max_rb = np.maximum(r, b)
    lime_halo = (alpha > 0) & (g > max_rb + 18) & (g > 150) & (max_rb < 210)
    clean[:, :, 1][lime_halo] = np.clip(max_rb[lime_halo] + 10, 0, 255).astype(np.uint8)

    img_h, img_w = clean.shape[:2]
    raw_cell_w = img_w // cols
    raw_cell_h = img_h // rows

    cropped_cells: list[list[np.ndarray]] = []
    max_bw = 1
    max_bh = 1

    for row in range(rows):
        row_cells: list[np.ndarray] = []
        for col in range(cols):
            y1, y2 = row * raw_cell_h, (row + 1) * raw_cell_h
            x1, x2 = col * raw_cell_w, (col + 1) * raw_cell_w
            cell = clean[y1:y2, x1:x2].copy()

            # Drop only tiny stray noise specks (<10 px) so water droplets, hearts, glints & sweatdrops remain
            fg = (cell[:, :, 3] > 0).astype(np.uint8)
            num, labels, stats, _ = cv2.connectedComponentsWithStats(fg)
            keep = np.zeros_like(fg, dtype=bool)
            for i in range(1, num):
                if stats[i, cv2.CC_STAT_AREA] >= 10:
                    keep |= labels == i
            cell[~keep, 3] = 0

            ys, xs = np.where(cell[:, :, 3] > 0)
            if len(ys) == 0:
                raise RuntimeError(f"Empty frame ({row}, {col}) in {src_path}")
            cropped = cell[ys.min() : ys.max() + 1, xs.min() : xs.max() + 1]
            max_bw = max(max_bw, cropped.shape[1])
            max_bh = max(max_bh, cropped.shape[0])
            row_cells.append(cropped)
        cropped_cells.append(row_cells)

    # Uniform scale across the whole sheet so character size never pops between frames
    fit_w = cell_w - 4
    fit_h = cell_h - bottom_margin - 2
    scale = min(fit_w / max_bw, fit_h / max_bh)

    sheet = np.zeros((rows * cell_h, cols * cell_w, 4), dtype=np.uint8)
    baseline_y = cell_h - bottom_margin

    for row in range(rows):
        for col in range(cols):
            cropped = cropped_cells[row][col]
            nw = max(1, min(cell_w - 2, int(round(cropped.shape[1] * scale))))
            nh = max(1, min(cell_h - 2, int(round(cropped.shape[0] * scale))))
            resized = cv2.resize(cropped, (nw, nh), interpolation=cv2.INTER_NEAREST)

            paste_x = col * cell_w + (cell_w - nw) // 2
            paste_y = row * cell_h + max(1, baseline_y - nh)
            sheet[paste_y : paste_y + nh, paste_x : paste_x + nw] = resized

    dst_path.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(sheet, mode="RGBA").save(dst_path)
    print(f"[sprite] saved {dst_path.relative_to(ROOT)} ({sheet.shape[1]}x{sheet.shape[0]}, {cols}x{rows}, scale={scale:.4f})")
    return sheet


def _find_nonzero_runs(mask_1d: np.ndarray, min_len: int = 4) -> list[tuple[int, int]]:
    runs: list[tuple[int, int]] = []
    in_run = False
    start = 0
    for i, val in enumerate(mask_1d):
        if val and not in_run:
            in_run = True
            start = i
        elif not val and in_run:
            if i - start >= min_len:
                runs.append((start, i))
            in_run = False
    if in_run and len(mask_1d) - start >= min_len:
        runs.append((start, len(mask_1d)))
    return runs


def _merge_runs_to_count(runs: list[tuple[int, int]], target_count: int) -> list[tuple[int, int]]:
    out = list(runs)
    while len(out) > target_count:
        gaps = [out[i + 1][0] - out[i][1] for i in range(len(out) - 1)]
        idx = int(np.argmin(gaps))
        out[idx] = (out[idx][0], out[idx + 1][1])
        out.pop(idx + 1)
    return out


def _clean_waterfall_green_bg(rgba: np.ndarray) -> np.ndarray:
    """Clean JPEG-tolerant pure #00FF00 chroma key preserving white/cyan/yellow/pink pixel FX."""
    rgb = rgba[:, :, :3]
    hsv = cv2.cvtColor(rgb, cv2.COLOR_RGB2HSV)
    h, s, v = hsv[:, :, 0], hsv[:, :, 1], hsv[:, :, 2]
    r = rgb[:, :, 0].astype(np.int16)
    g = rgb[:, :, 1].astype(np.int16)
    b = rgb[:, :, 2].astype(np.int16)
    max_rb = np.maximum(r, b)
    green_excess = g - max_rb

    # Match bright chroma green screen + JPEG-compressed green fringe around dark outlines
    is_bg = (
        ((h >= 34) & (h <= 92) & (s >= 55) & (v >= 65) & (green_excess >= 24))
        | ((h >= 34) & (h <= 92) & (green_excess >= 32))
        | (green_excess >= 48)
    )
    alpha = np.where(is_bg, 0, 255).astype(np.uint8)

    # Remove only tiny JPEG chroma specks (<10 px) while keeping thin shock lines, hearts & sparkles
    num, labels, stats, _ = cv2.connectedComponentsWithStats((alpha > 0).astype(np.uint8))
    keep = np.zeros_like(alpha, dtype=bool)
    for i in range(1, num):
        if stats[i, cv2.CC_STAT_AREA] >= 10:
            keep |= labels == i
    alpha[~keep] = 0

    # Despill green halo on 1-2px opaque borders only
    opaque = alpha > 0
    kernel = np.ones((3, 3), np.uint8)
    eroded = cv2.erode(opaque.astype(np.uint8), kernel, iterations=3) > 0
    border = opaque & (~eroded)

    out_rgb = rgb.copy()
    despill = border & (g > max_rb + 6)
    out_rgb[despill, 1] = np.clip(max_rb[despill] + 4, 0, 255).astype(np.uint8)
    mild = border & (h >= 34) & (h <= 92) & (g > max_rb + 1)
    out_rgb[mild, 1] = np.clip(max_rb[mild], 0, 255).astype(np.uint8)

    return np.dstack([out_rgb, alpha])


def _main_body_center_x(cell_alpha: np.ndarray) -> float:
    """Compute horizontal center of the primary character body (ignoring detached hearts/splashes)."""
    fg = (cell_alpha > 0).astype(np.uint8)
    num, labels, stats, _ = cv2.connectedComponentsWithStats(fg)
    if num <= 1:
        return cell_alpha.shape[1] / 2.0
    best_idx = 1 + int(np.argmax(stats[1:, cv2.CC_STAT_AREA]))
    ys, xs = np.where(labels == best_idx)
    # Upper-55% torso+head COM keeps head rock-steady across kicks/lunges/throws
    y_cut = ys.min() + 0.55 * (ys.max() - ys.min() + 1)
    body_xs = xs[ys <= y_cut]
    return float(np.mean(body_xs)) if len(body_xs) > 0 else float(np.mean(xs))


def process_waterfall_sheet_matched(
    src_path: Path,
    dst_path: Path,
    cols: int,
    rows: int,
    cell_w: int,
    cell_h: int,
    ref_rc: tuple[int, int],
    target_ref_h: int,
    anchor_x: int | None = None,
    bottom_margin: int = 2,
    snap_x_split: bool = False,
) -> np.ndarray:
    """Extract frames by projection gaps, scale uniformly to match walk-sheet height, and lock feet & torso."""
    raw = np.array(Image.open(src_path).convert("RGBA"))
    clean = _clean_waterfall_green_bg(raw)
    alpha = clean[:, :, 3]

    # Split rows by empty horizontal green bands
    row_runs = _merge_runs_to_count(_find_nonzero_runs(alpha.sum(axis=1) > 0, min_len=20), rows)
    if len(row_runs) != rows:
        raise RuntimeError(f"Expected {rows} rows in {src_path}, found {row_runs}")

    raw_cells: list[list[np.ndarray]] = []
    for r, (y0, y1) in enumerate(row_runs):
        band = clean[y0:y1]
        band_a = band[:, :, 3]
        if snap_x_split:
            # Handle ultra-tight 1px gap between adjacent FX/sprites
            col_runs = _find_nonzero_runs(band_a.sum(axis=0) > 0, min_len=1)
            # Only merge components that are genuinely close FX next to same sprite
            merged: list[tuple[int, int]] = []
            for seg in col_runs:
                if merged and (seg[0] - merged[-1][1]) < 4 and len(col_runs) > cols:
                    # Wait to check if merging exceeds expected quarter width
                    if (seg[1] - merged[-1][0]) < (clean.shape[1] / cols) * 1.04:
                        merged[-1] = (merged[-1][0], seg[1])
                        continue
                merged.append(seg)
            col_runs = _merge_runs_to_count(merged, cols)
        else:
            col_runs = _merge_runs_to_count(_find_nonzero_runs(band_a.sum(axis=0) > 0, min_len=10), cols)
        if len(col_runs) != cols:
            raise RuntimeError(f"Expected {cols} cols in row {r} of {src_path}, found {col_runs}")

        row_list: list[np.ndarray] = []
        for c, (x0, x1) in enumerate(col_runs):
            sub = band[:, x0:x1].copy()
            ys, xs = np.where(sub[:, :, 3] > 0)
            if len(ys) == 0:
                raise RuntimeError(f"Empty frame ({r}, {c}) in {src_path}")
            row_list.append(sub[ys.min() : ys.max() + 1, xs.min() : xs.max() + 1])
        raw_cells.append(row_list)

    ref_h = raw_cells[ref_rc[0]][ref_rc[1]].shape[0]
    scale = target_ref_h / ref_h

    sheet = np.zeros((rows * cell_h, cols * cell_w, 4), dtype=np.uint8)
    baseline_y = cell_h - bottom_margin
    target_anchor_x = anchor_x if anchor_x is not None else (cell_w // 2)

    for r in range(rows):
        for c in range(cols):
            cropped = raw_cells[r][c]
            nw = max(1, int(round(cropped.shape[1] * scale)))
            nh = max(1, int(round(cropped.shape[0] * scale)))
            resized_rgb = cv2.resize(cropped[:, :, :3], (nw, nh), interpolation=cv2.INTER_NEAREST)
            resized_a = cv2.resize(cropped[:, :, 3], (nw, nh), interpolation=cv2.INTER_NEAREST)
            resized_a = np.where(resized_a >= 128, 255, 0).astype(np.uint8)

            # Preserve thin white/cyan detached FX (shock ticks, sparkles) that INTER_NEAREST may skip
            fx_area_a = cv2.resize(cropped[:, :, 3], (nw, nh), interpolation=cv2.INTER_AREA)
            fx_area_rgb = cv2.resize(cropped[:, :, :3], (nw, nh), interpolation=cv2.INTER_AREA)
            main_fg = (cropped[:, :, 3] > 0).astype(np.uint8)
            n_cc, cc_lbl, cc_stats, _ = cv2.connectedComponentsWithStats(main_fg)
            if n_cc > 2:
                best_cc = 1 + int(np.argmax(cc_stats[1:, cv2.CC_STAT_AREA]))
                fx_src_mask = ((cc_lbl > 0) & (cc_lbl != best_cc)).astype(np.uint8) * 255
                fx_dst_a = cv2.resize(fx_src_mask, (nw, nh), interpolation=cv2.INTER_AREA)
                revive = (resized_a == 0) & (fx_dst_a >= 80) & (fx_area_a >= 80)
                resized_rgb[revive] = fx_area_rgb[revive]
                resized_a[revive] = 255

            resized = np.dstack([resized_rgb, resized_a])

            ys, xs = np.where(resized[:, :, 3] > 0)
            resized = resized[ys.min() : ys.max() + 1, xs.min() : xs.max() + 1]
            rh, rw = resized.shape[:2]

            # Clamp only if truly overflowing cell bounds (never shrink character unnecessarily)
            if rw > cell_w - 2:
                fit = (cell_w - 2) / rw
                rw = cell_w - 2
                rh = max(1, int(round(rh * fit)))
                resized = cv2.resize(resized, (rw, rh), interpolation=cv2.INTER_NEAREST)
                resized[:, :, 3] = np.where(resized[:, :, 3] >= 128, 255, 0).astype(np.uint8)
            if rh > cell_h - bottom_margin - 1:
                fit = (cell_h - bottom_margin - 1) / rh
                rh = cell_h - bottom_margin - 1
                rw = max(1, int(round(rw * fit)))
                resized = cv2.resize(resized, (rw, rh), interpolation=cv2.INTER_NEAREST)
                resized[:, :, 3] = np.where(resized[:, :, 3] >= 128, 255, 0).astype(np.uint8)

            body_cx = _main_body_center_x(resized[:, :, 3])
            px = int(round(target_anchor_x - body_cx))
            px = max(1, min(cell_w - rw - 1, px))
            py = max(1, baseline_y - rh)

            cx0 = c * cell_w + px
            cy0 = r * cell_h + py
            sheet[cy0 : cy0 + rh, cx0 : cx0 + rw] = resized

    dst_path.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(sheet, mode="RGBA").save(dst_path)
    print(
        f"[wf-sprite] {dst_path.relative_to(ROOT)} ({sheet.shape[1]}x{sheet.shape[0]}, "
        f"{cols}x{rows} of {cell_w}x{cell_h}, scale={scale:.4f}, ref={ref_rc}->{target_ref_h}px)"
    )
    return sheet


def _save_preview_gif(sheet: np.ndarray, cols: int, rows: int, cw: int, ch: int, out_path: Path, duration_ms: int, ref_walk_frame: np.ndarray | None = None) -> None:
    zoom = 3
    frames: list[Image.Image] = []
    for r in range(rows):
        for c in range(cols):
            cell = sheet[r * ch : (r + 1) * ch, c * cw : (c + 1) * cw]
            w_total = (cw + (ref_walk_frame.shape[1] + 8 if ref_walk_frame is not None else 0)) * zoom
            bg = Image.new("RGBA", (w_total, ch * zoom), (30, 36, 54, 255))
            ox = 0
            if ref_walk_frame is not None:
                rw_img = Image.fromarray(ref_walk_frame, mode="RGBA").resize(
                    (ref_walk_frame.shape[1] * zoom, ch * zoom), Image.Resampling.NEAREST
                )
                bg.alpha_composite(rw_img, (0, 0))
                ox = (ref_walk_frame.shape[1] + 8) * zoom
            c_img = Image.fromarray(cell, mode="RGBA").resize((cw * zoom, ch * zoom), Image.Resampling.NEAREST)
            bg.alpha_composite(c_img, (ox, 0))
            frames.append(bg.convert("RGB"))
    frames[0].save(out_path, save_all=True, append_images=frames[1:], duration=duration_ms, loop=0)


def process_waterfall_action_sheets() -> None:
    """Process all Chapter 3 Waterfall action sheets proportion-matched to me_walk & gf_walk."""
    specs = [
        # (raw, out, cols, rows, cell_w, cell_h, ref_rc, target_h, anchor_x, snap_x)
        ("me_waterfall_actions_raw.png", "me_waterfall_actions.png", 4, 2, 80, 64, (0, 0), 54, 34, False),
        ("gf_waterfall_walk_phone_raw.png", "gf_waterfall_walk_phone.png", 4, 1, 64, 64, (0, 1), 56, 32, False),
        ("gf_waterfall_selfie_raw.png", "gf_waterfall_selfie.png", 4, 2, 64, 64, (0, 3), 56, 32, False),
        ("gf_block_kick_raw.png", "gf_block_kick.png", 4, 1, 80, 64, (0, 0), 56, 48, False),
        ("gf_block_punch_raw.png", "gf_block_punch.png", 4, 1, 80, 64, (0, 3), 56, 48, False),
        ("gf_block_kiss_raw.png", "gf_block_kiss.png", 4, 1, 80, 64, (0, 0), 56, 46, True),
        ("gf_block_dodge_raw.png", "gf_block_dodge.png", 4, 1, 80, 64, (0, 0), 56, 44, False),
    ]
    results: list[tuple[str, np.ndarray, int, int, int, int]] = []
    for raw_name, out_name, cols, rows, cw, ch, ref_rc, target_h, anchor_x, snap_x in specs:
        src = RAW_DIR / raw_name
        dst = OUT_SPRITES_DIR / out_name
        if not src.exists():
            print(f"[skip] missing {src.relative_to(ROOT)}")
            continue
        sheet = process_waterfall_sheet_matched(
            src, dst, cols, rows, cw, ch, ref_rc, target_h, anchor_x=anchor_x, snap_x_split=snap_x
        )
        results.append((out_name, sheet, cols, rows, cw, ch))

    # Keep me_climb_slip.png processed with its existing 64x64 pipeline
    slip_src = RAW_DIR / "me_climb_slip_raw.png"
    if slip_src.exists():
        slip_sheet = process_grid_action_sheet(slip_src, OUT_SPRITES_DIR / "me_climb_slip.png", 3, 1, 64, 64)
        results.append(("me_climb_slip.png", slip_sheet, 3, 1, 64, 64))

    if not results:
        return

    # Reference idle frames from me_walk & gf_walk for side-by-side proportion verification
    me_walk = np.array(Image.open(OUT_SPRITES_DIR / "me_walk.png").convert("RGBA"))
    gf_walk = np.array(Image.open(OUT_SPRITES_DIR / "gf_walk.png").convert("RGBA"))
    me_ref_idle = me_walk[128:192, 48:96]   # facing right idle (row 2, col 1)
    gf_ref_idle = gf_walk[64:128, 48:96]    # facing left idle (row 1, col 1)

    # Save animated verification GIFs
    SCRIPTS_DIR.mkdir(parents=True, exist_ok=True)
    for out_name, sheet, cols, rows, cw, ch in results:
        if out_name == "me_waterfall_actions.png":
            _save_preview_gif(sheet, cols, rows, cw, ch, SCRIPTS_DIR / "ch3_me_waterfall.gif", 220, me_ref_idle)
        elif out_name == "gf_waterfall_walk_phone.png":
            _save_preview_gif(sheet, cols, rows, cw, ch, SCRIPTS_DIR / "ch3_gf_walk_phone.gif", 145, gf_ref_idle)
        elif out_name == "gf_waterfall_selfie.png":
            _save_preview_gif(sheet, cols, rows, cw, ch, SCRIPTS_DIR / "ch3_gf_selfie.gif", 240, gf_ref_idle)
        elif out_name.startswith("gf_block_"):
            stem = out_name.replace(".png", "")
            _save_preview_gif(sheet, cols, rows, cw, ch, SCRIPTS_DIR / f"ch3_{stem}.gif", 170, gf_ref_idle)

    # Build 2x zoomed contact sheet with red ground/head guide lines next to walk idle reference
    zoom = 2
    pad = 12
    ref_w = 48 * zoom
    canvas_w = max(ref_w + 10 + cols * cw * zoom for _, _, cols, _, cw, _ in results) + pad * 2
    canvas_h = sum(rows * ch * zoom + 28 for _, _, _, rows, _, ch in results) + pad
    preview = Image.new("RGBA", (canvas_w, canvas_h), (24, 24, 42, 255))
    draw = ImageDraw.Draw(preview)

    y = pad
    for name, sheet, cols, rows, cw, ch in results:
        is_me = name.startswith("me_")
        ref_frame = me_ref_idle if is_me else gf_ref_idle
        head_y = 8 if is_me else 6
        draw.text((pad, y), f"{name} ({cols}x{rows} of {cw}x{ch}) | REF = {'me_walk' if is_me else 'gf_walk'} idle", fill=(253, 224, 71, 255))
        y += 18
        for r in range(rows):
            ry = y + r * ch * zoom
            # Draw reference walk frame on far left
            draw.rectangle([pad, ry, pad + ref_w - 1, ry + ch * zoom - 1], fill=(56, 36, 56, 255), outline=(251, 146, 60, 200))
            r_img = Image.fromarray(ref_frame, mode="RGBA").resize((ref_w, ch * zoom), Image.Resampling.NEAREST)
            preview.alpha_composite(r_img, (pad, ry))

            for c in range(cols):
                x = pad + ref_w + 10 + c * cw * zoom
                bg_col = (44, 52, 74, 255) if (r + c) % 2 == 0 else (34, 40, 60, 255)
                draw.rectangle([x, ry, x + cw * zoom - 1, ry + ch * zoom - 1], fill=bg_col, outline=(100, 116, 139, 180))
                cell = sheet[r * ch : (r + 1) * ch, c * cw : (c + 1) * cw]
                cell_img = Image.fromarray(cell, mode="RGBA").resize((cw * zoom, ch * zoom), Image.Resampling.NEAREST)
                preview.alpha_composite(cell_img, (x, ry))

            # Horizontal guide lines: top of reference head (cyan) & feet baseline (red)
            line_end = pad + ref_w + 10 + cols * cw * zoom
            draw.line([(pad, ry + head_y * zoom), (line_end, ry + head_y * zoom)], fill=(56, 189, 248, 120), width=1)
            draw.line([(pad, ry + 62 * zoom), (line_end, ry + 62 * zoom)], fill=(248, 113, 113, 140), width=1)
        y += rows * ch * zoom + 10

    out_preview = SCRIPTS_DIR / "preview_ch3_waterfall.png"
    preview.convert("RGB").save(out_preview)
    print(f"[preview] saved {out_preview.relative_to(ROOT)}")


def main() -> None:
    if "--waterfall-only" in sys.argv:
        process_waterfall_action_sheets()
        return
    me_sheet = process_walk_sheet(RAW_DIR / "me_walk_sprite.png", OUT_SPRITES_DIR / "me_walk.png", "me_walk")
    gf_sheet = process_walk_sheet(RAW_DIR / "her_walk_sprite.png", OUT_SPRITES_DIR / "gf_walk.png", "gf_walk")
    me_shirtless_sheet = process_walk_sheet(
        RAW_DIR / "me_walk_shirtless.png",
        OUT_SPRITES_DIR / "me_walk_shirtless.png",
        "me_walk_shirtless",
    )
    me_arcade_sheet = process_walk_sheet(
        RAW_DIR / "me_walk_ch5_arcade.png",
        OUT_SPRITES_DIR / "me_walk_arcade.png",
        "me_walk_arcade",
    )
    gf_arcade_sheet = process_walk_sheet(
        RAW_DIR / "gf_walk_ch5_arcade.png",
        OUT_SPRITES_DIR / "gf_walk_arcade.png",
        "gf_walk_arcade",
    )
    if (RAW_DIR / "me_ch1.png").exists():
        process_walk_sheet(
            RAW_DIR / "me_ch1.png",
            OUT_SPRITES_DIR / "me_walk_ch1.png",
            "me_walk_ch1",
        )
    if (RAW_DIR / "gf_ch1.png").exists():
        process_walk_sheet(
            RAW_DIR / "gf_ch1.png",
            OUT_SPRITES_DIR / "gf_walk_ch1.png",
            "gf_walk_ch1",
        )
    me_jump_sheet = process_jump_sheet(RAW_DIR / "me_jump.png", OUT_SPRITES_DIR / "me_jump.png")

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
    process_portrait_sheet(
        RAW_DIR / "gf_portraits_ch1_fear.png",
        ["gf_ch1_uneasy", "gf_ch1_scared", "gf_ch1_max_panic", "gf_ch1_drenched"],
        preserve_sleeve_watermark=True,
        preserve_pale_fx=True,
    )
    process_portrait_sheet(
        RAW_DIR / "gf_portraits_ch2_drunk.png",
        ["gf_tipsy", "gf_drunk_mid", "gf_drunk_max", "gf_carrom_focused"],
        preserve_sleeve_watermark=True,
        preserve_pale_fx=True,
    )
    process_portrait_sheet(
        RAW_DIR / "me_portraits_extra.png",
        ["me_drunk_mid", "me_drunk_max", "me_beach_flex", "me_waterfall_wet"],
        preserve_sleeve_watermark=True,
        preserve_pale_fx=True,
    )
    process_portrait_sheet(
        RAW_DIR / "gf_portraits_ch5_arcade.png",
        ["gf_arcade_happy", "gf_arcade_smirk", "gf_arcade_excited", "gf_arcade_amused"],
        preserve_sleeve_watermark=True,
    )
    process_portrait_sheet(
        RAW_DIR / "me_portraits_ch5_arcade.png",
        ["me_arcade_happy", "me_arcade_smirk", "me_arcade_nervous", "me_arcade_proud"],
        preserve_sleeve_watermark=True,
    )
    if (RAW_DIR / "gf_portraits_ch1.png").exists():
        process_portrait_sheet(
            RAW_DIR / "gf_portraits_ch1.png",
            ["gf_ch1_happy", "gf_ch1_terrified", "gf_ch1_smirk", "gf_ch1_squint"],
            preserve_sleeve_watermark=True,
            preserve_pale_fx=True,
        )
    if (RAW_DIR / "me_portraits_ch1.png").exists():
        process_portrait_sheet(
            RAW_DIR / "me_portraits_ch1.png",
            ["me_ch1_happy", "me_ch1_terrified", "me_ch1_smirk", "me_ch1_squint"],
            preserve_sleeve_watermark=True,
            preserve_pale_fx=True,
        )

    process_raft_and_fx_sheet()
    process_carrom_pieces()
    process_gokarna_bus()
    process_backgrounds()
    process_waterfall_action_sheets()

    build_verification_previews(
        me_sheet,
        gf_sheet,
        me_shirtless_sheet,
        me_arcade_sheet,
        gf_arcade_sheet,
        me_jump_sheet,
    )
    print("All sprites, portraits, props, and backgrounds processed cleanly!")


if __name__ == "__main__":
    main()
