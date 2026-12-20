#!/usr/bin/env python3
"""Extract crisp standalone idle/pose frames from game spritesheets into printables/assets/sprites/."""
import os
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
SPRITES_SRC = os.path.join(ROOT, "public", "assets", "sprites")
OUT_DIR = os.path.join(ROOT, "printables", "assets", "sprites")
os.makedirs(OUT_DIR, exist_ok=True)

WALK_SHEETS = [
    "me_walk", "gf_walk",
    "me_walk_ch1", "gf_walk_ch1",
    "me_walk_shirtless",
    "me_walk_arcade", "gf_walk_arcade",
]

for name in WALK_SHEETS:
    p = os.path.join(SPRITES_SRC, f"{name}.png")
    im = Image.open(p).convert("RGBA")
    w, h = im.size
    cols = 4 if w >= 192 else 3
    fw, fh = w // cols, h // 4
    # Down idle (col 1 for 3-col, col 0 for 4-col, row 0)
    col_idx = 1 if cols == 3 else 0
    frame = im.crop((col_idx * fw, 0, (col_idx + 1) * fw, fh))
    frame.save(os.path.join(OUT_DIR, f"{name}_idle.png"))
    # Also save right-facing walk stride (row 2, col 0)
    frame_r = im.crop((0, 2 * fh, fw, 3 * fh))
    frame_r.save(os.path.join(OUT_DIR, f"{name}_right.png"))
    print(f"Extracted {name}_idle.png & _right.png ({fw}x{fh})")

# me_flex (256x64 -> 4 frames of 64x64)
flex = Image.open(os.path.join(SPRITES_SRC, "me_flex.png")).convert("RGBA")
for i in range(4):
    flex.crop((i * 64, 0, (i + 1) * 64, 64)).save(os.path.join(OUT_DIR, f"me_flex_{i}.png"))
print("Extracted me_flex_0..3.png (64x64)")

# me_jump (256x128 -> 4x2 grid of 64x64)
jump = Image.open(os.path.join(SPRITES_SRC, "me_jump.png")).convert("RGBA")
idx = 0
for r in range(2):
    for c in range(4):
        jump.crop((c * 64, r * 64, (c + 1) * 64, (r + 1) * 64)).save(os.path.join(OUT_DIR, f"me_jump_{idx}.png"))
        idx += 1
print("Extracted me_jump_0..7.png (64x64)")
