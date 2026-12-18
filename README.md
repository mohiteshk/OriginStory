# Volume 1: Gokarna & The First Date

A cozy, comedic 16-bit pixel-art playable scrapbook built with **Phaser 3**, **TypeScript**, and **Vite PWA**—celebrating a Gokarna trip and first date across five interactive chapters, unlockable keepsakes, and Polaroid memory reveals.

---

## Chapters & Features

- **Scrapbook Menu & Keepsake Box** (`ScrapbookMenuScene`, `KeepsakeBoxScene`, `PhotoRevealScene`):
  - Polaroid chapter select with local save progression (`SaveManager`), `[DEV: UNLOCK]` toggle, fullscreen support, and synthesized Web Audio chiptune SFX toggle.
  - Each chapter awards a Polaroid memory card (with alternate endings based on performance/choices) and an interactive souvenir in the Keepsake Box.
- **Chapter 1 — The Water-Type & The Passenger** (`Chapter1RaftingScene`):
  - Kali River rafting mini-game with real character sprites inside `raft_topdown`, `splash_burst` particles, a progressive 0–4 fear meter (`gf_happy` → `gf_max_panic`), non-repeating banter lines, and a 5-second waterfall drop finale on `big_waterfall_drop_bg.png`.
- **Chapter 2 — The Carrom Shark** (`Chapter2CarromScene` + `src/game/carromPhysics.ts`):
  - Custom deterministic 2D circle-circle rigid-body physics engine (8 sub-steps/frame, elastic collisions, wooden cushion rebounds, Coulomb/viscous friction with strict zero-drift rest clamping, and corner pocket capture animations).
  - 2-player pass-and-play (plus optional `Auto-play Her Turn` toggle), dual tactile/keyboard controls (baseline striker slider + aim rotation + hold-to-charge strike meter), and progressive asymmetric drunk mechanics where both drink, portraits change, and only your aim sways and wobbles.
- **Chapter 3 — Peak Fitness vs. No Glasses** (3-scene multi-venue arc):
  1. **`Chapter3WaterfallScene`** (`waterfall_venue_bg.png`): *Splash Her!* arcing water-flick mini-game on her dry boulder, followed by a 3-phase cliff jump (*Slippery Climb* → *Launch Timing* → *Mid-Air Form & Pool Dive* using `me_jump.png`).
  2. **`Chapter3BusTransitScene`** (`bus_coast_bg.png` + `gokarna_bus.png`): 7-second scrolling coastal highway cutscene with tap-to-skip.
  3. **`Chapter3BeachScene`** (`beach_trek_bg.png` → `shack_table_bg.png` with `me_walk_shirtless.png`): Coastal beach trek stops, 3-flex charm streak + blurry `HER POV` filter, interactive sunset shack Story Topic Cards with progressive sunset-to-twilight tinting, and the 15s 2-bottle shack shower epilogue.
- **Chapter 4 — The Marathahalli Gambit** (`Chapter4BusScene`):
  - Overnight sleeper bus turn-based RPG battle against *Your Own Overthinking* until Marathahalli stop unlocks.
- **Chapter 5 — The First Date** (`Chapter5ArcadeScene`):
  - Bangalore arcade ticket hustle featuring shooter, bowling, and ball-toss mini-games to win the Knockoff Nerf Gun.

---

## Controls

- **Mobile / Touch:** Landscape orientation with virtual D-Pad, `A` / `B` action buttons (`TouchControls`), plus direct tap/drag controls in Carrom, Waterfall Climb, and Shack Story Cards.
- **Keyboard:**
  - Move / Navigate: `WASD` or Arrow keys
  - Primary Action (`A`): `Space`, `Z`, or `Enter`
  - Secondary Action (`B`): `X` or `Shift`
  - Chapter 2 Carrom: `A` / `D` (slide striker), `ArrowLeft` / `ArrowRight` (rotate aim), hold/release `Space` (charge & shoot)
  - Chapter 3 Alignment Debug Overlay: Press `D` or append `?debug=1` to the URL in `Chapter3WaterfallScene` or `Chapter3BeachScene` to inspect walkable polygons, dry boulder, water zones, and trigger circles.

---

## Getting Started

### Prerequisites
- **Node.js** (v18+ recommended) and **npm**
- **Python 3** with `opencv-python`, `numpy`, and `Pillow` *(only needed if regenerating assets from `raw_assets/`)*

### Install & Run

```bash
npm install
npm run dev
```

To test on a phone over your local Wi-Fi network:

```bash
npm run dev:wifi
```

### Type-Check & Production Build

```bash
npm run build
npm run preview
```

`npm run build` runs `tsc --noEmit && vite build` and outputs a standalone PWA bundle in `dist/`.

---

## Asset Processing Pipeline

Raw AI-generated sprite sheets, portraits, props, and backgrounds live in `raw_assets/` and are processed into game-ready assets in `public/assets/` by [`scripts/process_sprites.py`](scripts/process_sprites.py):

```bash
python scripts/process_sprites.py
```

The script handles green-screen chroma-keying, border green-despill, corner watermark stripping/inpainting, baseline/torso-locked sprite packing, and generates alignment verification previews (`scripts/preview_sprites.png` and `scripts/*_preview.gif`).

At build/dev time, [`vite.config.ts`](vite.config.ts) exposes `virtual:dropin-assets`, which [`BootScene.ts`](src/scenes/BootScene.ts) uses to automatically load files from `public/assets/`—falling back cleanly to procedural pixel-art textures in [`ProceduralAssets.ts`](src/textures/ProceduralAssets.ts) if any optional asset is omitted.

---

## Project Structure

```text
├── public/
│   ├── assets/
│   │   ├── bg/              # Scaled 640x360 backgrounds & 512x512 carrom board
│   │   ├── portraits/       # 128x128 character expression portraits
│   │   ├── props/           # Carrom pieces, raft & splash props, coastal bus
│   │   └── sprites/         # 4x3 walk sheets (144x256) & 4x2 jump sheet (256x128)
│   └── icons/               # PWA app icons
├── raw_assets/              # Source sprite sheets & full-res artwork
├── scripts/
│   └── process_sprites.py   # Asset extraction, alignment, and preview generator
├── src/
│   ├── audio/               # SoundFX.ts (Web Audio chiptune synthesizer)
│   ├── data/                # chapters.ts, characters.ts, dialogues.ts, keepsakes.ts
│   ├── game/                # carromPhysics.ts, venueZones.ts
│   ├── scenes/              # Boot, Menu, KeepsakeBox, PhotoReveal, Chapters 1-5
│   ├── state/               # SaveManager.ts (localStorage progression)
│   ├── textures/            # CharacterAnimations.ts, ProceduralAssets.ts
│   └── ui/                  # ChapterHeader.ts, DialogueSystem.ts, TouchControls.ts
├── index.html
├── package.json
├── tsconfig.json
└── vite.config.ts
```
