# Volume 1: Gokarna & The First Date

A cozy, comedic 16-bit pixel-art playable scrapbook built with **Phaser 3**, **TypeScript**, and **Vite PWA**—celebrating a Gokarna trip and first date across five replayable interactive chapters, unlockable keepsakes, and Polaroid memory reveals.

---

## Chapters & Features

- **Scrapbook Menu, Replayability & Keepsake Box** (`ScrapbookMenuScene`, `KeepsakeBoxScene`, `PhotoRevealScene`):
  - Polaroid chapter select with local save progression (`SaveManager`), 1–3 ★ personal-best star ratings & ranks, `[DEV: UNLOCK]` toggle, fullscreen support, and synthesized Web Audio chiptune SFX toggle.
  - Each chapter awards a pixel-art Polaroid memory card (`photo_ch1`–`photo_ch5` with alternate endings based on performance/choices), a `NEW BEST!` indicator, a `REPLAY ↻` button, and an interactive souvenir in the Keepsake Box.
  - **Anti-Idle Guard (`ActivityGuard`):** Timed mini-games never auto-complete if you sit idle—requiring active participation while serving playful partner quips if you hesitate.
- **Chapter 1 — The Water-Type & The Passenger** (`Chapter1RaftingScene`):
  - Kali River rafting mini-game with real character sprites inside `raft_topdown`, default-ON mobile gyroscope tilt steering (`GYRO: ON/OFF` HUD toggle), `x1`–`x3` splash streak multipliers, `CLOSE CALL! +10` rock drifts, a golden zorbing rapid wave, 5-stage GF fear HUD (`gf_happy` → `gf_max_panic`), and a 5-second waterfall drop finale on `big_waterfall_drop_bg.png`.
- **Chapter 2 — The Carrom Shark** (`Chapter2CarromScene` + `src/game/carromPhysics.ts`):
  - Custom deterministic 2D circle-circle rigid-body physics engine (8 sub-steps/frame, elastic collisions, wooden cushion rebounds, Coulomb/viscous friction with strict zero-drift rest clamping, and corner pocket capture animations).
  - Authentic **Queen + Cover** rule (pocketing the Red Queen requires covering it with one of your own coins on the same shot or the bonus cover shot, otherwise it returns to center).
  - 2-player pass-and-play (plus optional `Auto-play Her Turn` toggle), Her Turn multi-body striker-to-coin & pocket trajectory previews showcasing her Carrom Shark precision, and progressive asymmetric drunk mechanics where both drink while only your aim sways and wobbles.
- **Chapter 3 — Peak Fitness vs. No Glasses** (3-scene multi-venue arc):
  1. **`Chapter3WaterfallScene`** (`waterfall_venue_bg.png`): *Splash Duel* (dynamic boulder dashing, towel guard telegraphs, cross-breeze wind, and sweet-spot mega splashes), followed by a 6-rung *Slippery Rock Scramble* (dry vs. mossy holds + waterfall mist balance meter) and a 3.55s *Bullet-Time Cliff Dive* with 3 shrinking timing-ring stunts (`Cannonball` → `Bullet-Time Flex` → `Pencil Dive` / `Bellyflop`).
  2. **`Chapter3BusTransitScene`** (`bus_coast_bg.png` + `gokarna_bus.png`): 7-second scrolling coastal highway cutscene with tap-to-skip.
  3. **`Chapter3BeachScene`** (`beach_trek_bg.png` → `cliff_bay_vista.png` → `shack_table_bg.png` with `me_walk_shirtless.png` & `me_flex.png`): Beach trek featuring a panoramic Gokarna cliff overlook pause (linger until click/Space), real `me_flex` animation + peak-pump flex meter + exertion portrait alongside blurry `HER POV` filter, bottom-docked sunset Shack Story Pills, and a 2-step `POUR` + `SCRUB` **2-Bottle Bisleri Shower** for washing off sea salt and sand.
- **Chapter 4 — The Marathahalli Gambit** (`Chapter4BusScene`, `night_bus_bg.png` → `marathahalli_stop_bg.png`):
  - Overnight sleeper bus turn-based RPG battle against *Your Own Overthinking* (`brain_boss.png`) amid bus passengers swapping *chudail* and JEE hostel horror stories in the dark—featuring a `Vibe / Rapport` meter, Jackbox-style 3-option bus chat prompts, telegraphed boss intents, and an early-morning Marathahalli bus stop confession.
- **Chapter 5 — The First Date** (`Chapter5ArcadeScene`, `arcade_floor_bg.png`, `arcade_bowling_bg.png`, `arcade_balltoss_bg.png`):
  - Bangalore mall arcade hub opening with her Marathahalli auto-stop callback, featuring:
    1. **Monster Shooter:** Green (`+15 TIX`), Golden Bonus (`+30 TIX`), and Red Penalty Bomb (`-15 TIX`) targets with combo streaks.
    2. **Mini Bowling (`bowlingPhysics.ts`):** 3 full 2-ball frames with perspective lane gutters, gyro tilt nudge, and rigid-body domino pin-to-pin collisions for Strikes & Spares.
    3. **Ball Toss (`ballTossPhysics.ts`):** *Smash Hit*-inspired upward-swipe 3D depth throw with collapsing multi-tier doll pyramids and moving waves.

---

## Controls

- **Mobile / Touch & Gyro:**
  - Landscape orientation with virtual D-Pad, `A` / `B` action buttons (`TouchControls`), direct tap/drag controls (Carrom, Ball Toss upward swipe, Shack Story Pills, Shower scrub/pour), and **default-ON Gyroscope tilt controls** (`MotionControls`, toggleable via the in-game `GYRO: ON/OFF` badge).
- **Keyboard:**
  - Move / Navigate: `WASD` or Arrow keys
  - Primary Action (`A`): `Space`, `Z`, or `Enter`
  - Secondary Action (`B`): `X` or `Shift`
  - Chapter 2 Carrom: `A` / `D` (slide striker), `ArrowLeft` / `ArrowRight` (rotate aim), hold/release `Space` (charge & shoot)
  - Chapter 3 Alignment Debug Overlay: Press `D` or append `?debug=1` to the URL in `Chapter3WaterfallScene` or `Chapter3BeachScene` to inspect walkable polygons, dry boulder, water zones, and trigger circles.

---

## Getting Started

### Prerequisites
- **Node.js** (v18+ recommended, v22+ in CI) and **npm**
- **Python 3** with `opencv-python`, `numpy`, and `Pillow` *(only needed if regenerating base assets from `raw_assets/`)*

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

## Hosting on GitHub Pages

This repository includes [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml), which builds the production PWA with `VITE_BASE_PATH=/OriginStory/` and deploys `dist/` to GitHub Pages whenever you push to `main`:

1. Push your changes to `origin/main`.
2. On GitHub, open **Settings → Pages** and set **Source** to **GitHub Actions**.
3. Once the `Deploy to GitHub Pages` workflow finishes, your live game URL will be:
   `https://mohiteshk.github.io/OriginStory/`

To build locally for that subpath:

```bash
VITE_BASE_PATH=/OriginStory/ npm run build
```

---

## Asset Processing Pipeline

Raw AI-generated sprite sheets, portraits, props, and backgrounds live in `raw_assets/` and are processed into game-ready assets in `public/assets/` by [`scripts/process_sprites.py`](scripts/process_sprites.py):

```bash
python scripts/process_sprites.py
```

The script handles green-screen chroma-keying, border green-despill, corner watermark stripping/inpainting, baseline/torso-locked sprite packing, and generates alignment verification previews (`scripts/preview_sprites.png` and `scripts/*_preview.gif`).

At build/dev time, [`vite.config.ts`](vite.config.ts) exposes `virtual:dropin-assets`, which [`BootScene.ts`](src/scenes/BootScene.ts) prefixes with `import.meta.env.BASE_URL` to automatically load files from `public/assets/`—falling back cleanly to procedural pixel-art textures in [`ProceduralAssets.ts`](src/textures/ProceduralAssets.ts) if any optional asset is omitted.

---

## Project Structure

```text
├── .github/workflows/       # GitHub Pages automated deployment (deploy.yml)
├── public/
│   ├── assets/
│   │   ├── bg/              # 640x360 backgrounds (waterfall, beach, vista, buses, arcade) & 512x512 carrom board
│   │   ├── photos/          # 600x400 pixel-art Polaroid memory photos (ch1.png - ch5.png)
│   │   ├── portraits/       # 128x128 character expression portraits
│   │   ├── props/           # Carrom pieces, raft/splash props, bus, brain boss, arcade targets
│   │   └── sprites/         # 4x3 walk sheets (144x256), 4x2 jump (256x128), 1x4 flex (256x64)
│   └── icons/               # PWA app icons
├── raw_assets/              # Source sprite sheets, real-life references & full-res artwork
├── scripts/
│   └── process_sprites.py   # Asset extraction, alignment, and preview generator
├── src/
│   ├── audio/               # SoundFX.ts (Web Audio chiptune synthesizer)
│   ├── data/                # chapters.ts, characters.ts, dialogues.ts, keepsakes.ts
│   ├── game/                # activityGuard.ts, ballTossPhysics.ts, bowlingPhysics.ts, carromPhysics.ts, venueZones.ts
│   ├── input/               # MotionControls.ts (mobile gyroscope tilt controller)
│   ├── scenes/              # Boot, Menu, KeepsakeBox, PhotoReveal, Chapters 1-5
│   ├── state/               # SaveManager.ts (localStorage progression, stars, gyro pref)
│   ├── textures/            # CharacterAnimations.ts, ProceduralAssets.ts
│   └── ui/                  # ChapterHeader.ts, DialogueSystem.ts, TouchControls.ts
├── index.html
├── package.json
├── tsconfig.json
└── vite.config.ts
```
