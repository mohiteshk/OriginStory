# Drop-In Asset Pipeline (`Volume 1: Gokarna & The First Date`)

The game includes crisp procedural 16-bit pixel-art placeholders for **every** character, portrait, sprite, and chapter photo so it runs out-of-the-box with zero errors.

Whenever you're ready to drop in custom pixel art or your real memories, place files in the exact paths below. Missing files are automatically skipped and fall back cleanly to the procedural placeholders—no crashes or 404 console errors!

---

## 1. Character Portraits (`48x48` or `64x64` PNG, transparent background)
Used in the Stardew-style dialogue box and Chapter 1 reaction corner portrait.

### Your Character (`me_*`)
- `/public/assets/portraits/me_happy.png`
- `/public/assets/portraits/me_smirk.png`
- `/public/assets/portraits/me_squint.png`
- `/public/assets/portraits/me_terrified.png`
- `/public/assets/portraits/me_blush.png`
- `/public/assets/portraits/me_cool.png`

### Girlfriend (`gf_*`)
- `/public/assets/portraits/gf_happy.png`
- `/public/assets/portraits/gf_smirk.png`
- `/public/assets/portraits/gf_squint.png`
- `/public/assets/portraits/gf_mildly_nervous.png`
- `/public/assets/portraits/gf_terrified.png`
- `/public/assets/portraits/gf_absolute_terror.png`
- `/public/assets/portraits/gf_blush.png`

*(Optional NPCs, `48x48` PNG)*
- `/public/assets/portraits/clerk_happy.png`
- `/public/assets/portraits/friend_smirk.png`

---

## 2. Walk Spritesheets (`16x24` or `24x32` frames in a 4-column x 4-row sheet, PNG)
Recommended total sheet size: `64x96` (4 frames per direction, 4 rows: Down, Left, Right, Up) OR `96x128` (`24x32` per frame).
- `/public/assets/sprites/me_walk.png`
- `/public/assets/sprites/gf_walk.png`

> Note: If your spritesheet uses a different frame size, `BootScene.ts` automatically divides the image width by `4` and height by `4` so `64x96`, `96x128`, or `128x128` sheets all slice cleanly!

---

## 3. Chapter End Polaroid Photos (`JPG` or `PNG`, recommended `4:3` or `3:2`, ~`600x450` px)
Displayed in `PhotoRevealScene` inside the polaroid frame at the end of each chapter:
- `/public/assets/photos/ch1.jpg` *(Chapter 1: Gokarna River Rafting)*
- `/public/assets/photos/ch2.jpg` *(Chapter 2: The Carrom Shark)*
- `/public/assets/photos/ch3.jpg` *(Chapter 3: Beach / Waterfall)*
- `/public/assets/photos/ch4.jpg` *(Chapter 4: Marathahalli / Bus Return)*
- `/public/assets/photos/ch5.jpg` *(Chapter 5: The First Date / Arcade)*

---

## Quick Tip After Adding New Files
1. Drop the files into the folders above.
2. Refresh the page in dev mode (`npm run dev:wifi`) or rebuild (`npm run build`).
3. Vite automatically detects files placed in `/public/assets/` during dev & build!
