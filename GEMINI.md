# GEMINI.md — Volume 1: Gokarna & The First Date (`OriginStory`)

This repository contains a mobile-first 16-bit pixel-art playable scrapbook PWA built with **Phaser 3**, **TypeScript**, **Vite**, and **`vite-plugin-pwa`**, plus a Python asset-processing pipeline for AI-generated sprite sheets, portraits, props, and backgrounds.

---

## Commands & Environment

```bash
npm install          # Install JS/TS dependencies
npm run dev          # Local Vite dev server
npm run dev:wifi     # Expose dev server on LAN (--host) for mobile testing
npm run build        # Type-check (tsc --noEmit) + production PWA bundle in dist/
npm run preview      # Preview built dist/ over LAN (--host)
```

- **Asset Pipeline (optional, when regenerating from `raw_assets/`):**
  ```bash
  python scripts/process_sprites.py
  ```
  Requires Python 3 with `opencv-python`, `numpy`, and `Pillow`. Outputs assets to `public/assets/` and alignment previews to `scripts/*.gif` and `scripts/preview_sprites.png`.
- **Windows PowerShell note:** If script execution policy blocks `npm`, invoke `npm.cmd` instead.

---

## Core Design & Architectural Rules

1. **Cozy Progression (Zero Hard Fail States):**
   - Mini-games never end in a "Game Over" screen. Poor performance or missed QTEs still progress the story using alternate funny dialogue and `usedAltEnding` notes in `PhotoRevealScene`.
   - Chapter completion persists via `SaveManager` (`localStorage` key `gokarna_scrapbook_save_v1`) and unlocks the next chapter + corresponding keepsake.

2. **1080p Camera Scaling Over a `640x360` Logical World (Important):**
   - `src/main.ts` defines `WORLD_WIDTH = 640`, `WORLD_HEIGHT = 360`, and `HD_SCALE = 3` (`1920x1080` canvas) with `Phaser.Scale.NONE` and `autoCenter: Phaser.Scale.NO_CENTER`.
   - Every scene runs `applyHdCamera(scene)` (`cam.setOrigin(0, 0); cam.setZoom(3)`). Lay out all scene coordinates in `640x360` world space.
   - `Phaser.GameObjects.GameObjectFactory.prototype.text` is patched in `src/main.ts` to inject `resolution: TEXT_RESOLUTION` so text stays crisp at 1080p.
   - **Pointer coordinate caveat:** Scene-level pointer listeners (`pointer.x`, `pointer.y`) report `1920x1080` canvas coordinates, not `640x360` world coordinates. Convert HUD pointer coordinates using `pointer.x / cam.zoomX` and `pointer.y / cam.zoomY` (see `TouchControls.toHudCoords` in `src/ui/TouchControls.ts`).

3. **Mobile-First Controls & PWA Behavior:**
   - `src/ui/TouchControls.ts` provides multi-touch virtual D-Pad + **A** / **B** buttons alongside PC keyboard bindings (`WASD` / Arrows, `Z`/`Space`/`Enter` for A, `X`/`Shift` for B). Fast keyboard taps are queued via `keydown` listeners with a 60ms `shownAt` guard after `show()` so dismissing dialogue doesn't double-trigger gameplay actions.
   - `index.html` and `src/style.css` lock scrolling/pinch-zoom (`touch-action: none; user-select: none;`) and show `#rotate-overlay` on portrait mobile viewports.
   - `vite.config.ts` configures `VitePWA` with `display: 'fullscreen'`, `display_override: ['fullscreen', 'standalone']`, `orientation: 'landscape'`, and Workbox precaching. `src/main.ts` also enters fullscreen on the first user gesture when running in a browser tab.

---

## Codebase Structure

- **`src/main.ts`** — Phaser config, `HD_SCALE` camera & text resolution patch, fullscreen helpers, PWA SW registration (`virtual:pwa-register`), and scene registration.
- **`src/data/`**
  - `chapters.ts` — Metadata for the 5 chapters (`CHAPTERS`) and locked `DLC_TEASER` ("Volume 2: Udaipur"). Note: Chapter 3 starts at `Chapter3WaterfallScene`.
  - `characters.ts` — Speaker display names (`Me`, `Her`, `Narrator`, `Arcade Clerk`), pitches, and `resolvePortraitKey` fallback maps (`ME_EXPR_FALLBACK`, `GF_EXPR_FALLBACK`).
  - `dialogues.ts` — Centralized dialogue sequences, mid-game banter, and catchphrases for all chapters.
  - `keepsakes.ts` — Keepsake item metadata and inside-joke descriptions (`KEEPSAKES`).
- **`src/scenes/`**
  - `BootScene.ts` — Preloads drop-in assets from `virtual:dropin-assets`, invokes `generateAllProceduralAssets(this)` for any missing textures, and registers walk/jump animations.
  - `ScrapbookMenuScene.ts` — Wooden-table Polaroid chapter grid, `[DEV: UNLOCK]` toggle, `SFX`/`MUTE` toggle, fullscreen button, Keepsake Box entry, and Udaipur DLC teaser modal.
  - `KeepsakeBoxScene.ts` — Grid inventory & detail inspector for collected keepsakes.
  - `PhotoRevealScene.ts` — End-of-chapter Polaroid reveal, memory note (`photoNote` / `altPhotoNote`), keepsake unlock banner, and navigation.
  - `Chapter1RaftingScene.ts` — Kali River rafting mini-game with dynamic 5-stage GF fear HUD (`FEAR_STATES`), non-repeating banter, and waterfall drop finale.
  - `Chapter2CarromScene.ts` — Carrom board showdown powered by `src/game/carromPhysics.ts`, pass-and-play or AI turns, and progressive asymmetric drunk aim wobble.
  - `Chapter3WaterfallScene.ts` → `Chapter3BusTransitScene.ts` → `Chapter3BeachScene.ts` — 3-scene Chapter 3 arc: waterfall splash + 3-phase cliff jump → 7s coastal bus transit → beach trek, flex/`HER POV` blur filter, sunset Shack Story Cards, and 15s 2-bottle shack shower.
  - `Chapter4BusScene.ts` — Overnight bus turn-based RPG battle against *Your Own Overthinking* until Marathahalli unlocks **Ask Her Out**.
  - `Chapter5ArcadeScene.ts` — Arcade floor hub with 3 mini-games (*Monster Shooter*, *Mini Bowling*, *Ball Toss*) and prize counter redemption for the Knockoff Nerf Gun.
- **`src/game/`**
  - `carromPhysics.ts` — Custom deterministic 2D rigid-body circle physics (`SUBSTEPS = 8`, elastic piece/wall collisions, Coulomb + viscous friction, strict `REST_SPEED_EPS = 6` zero-drift clamping, pocket pull-in animation). Keep Chapter 2 physics here rather than mixing with Phaser Arcade Physics.
  - `venueZones.ts` — Polygon walkability helpers (`pointInPolygon`, `moveWithinZones`) and `ZoneDebugOverlay` (toggle with `D` or `?debug=1` in Chapter 3 waterfall/beach scenes).
- **`src/textures/`**
  - `CharacterAnimations.ts` — `WALK_FRAME_WIDTH = 48`, `WALK_FRAME_HEIGHT = 64`, `JUMP_FRAME_WIDTH = 64`, `JUMP_FRAME_HEIGHT = 64`; supports both 3-column (`144x256`) and 4-column (`192x256`) 4-row (`down`, `left`, `right`, `up`) walk sheets.
  - `ProceduralAssets.ts` — High-DPI (`HD_TEX_SCALE = 8`) procedural fallback textures. Always guards with `if (scene.textures.exists(key)) return;` so dropped-in assets are never overwritten.
- **`src/ui/`** — `TouchControls.ts`, `DialogueSystem.ts` (blocking `showSequence` + non-blocking mid-game banter popups), and `ChapterHeader.ts`.
- **`src/state/SaveManager.ts`** & **`src/audio/SoundFX.ts`** — `localStorage` persistence and synthesized Web Audio chiptune SFX.

---

## Drop-In Asset Pipeline Conventions

- `vite.config.ts` implements `dropinAssetsPlugin()` (`virtual:dropin-assets`), scanning `public/assets/**/*.{png,jpg,jpeg,webp}` at dev/build time so missing optional files never cause runtime 404 console errors.
- `BootScene.ts` maps files by directory:
  - `public/assets/portraits/<key>.png` → texture `<key>` (`128x128`)
  - `public/assets/photos/ch[1-5].<ext>` → texture `photo_ch[1-5]`
  - `public/assets/sprites/(me_walk|gf_walk|me_walk_shirtless|me_walk_arcade|gf_walk_arcade).png` → spritesheet (`48x64` frames)
  - `public/assets/sprites/me_jump.png` → spritesheet (`64x64` frames)
  - `public/assets/props/<key>.png` → texture `<key>`
  - `public/assets/bg/<key>.png` → texture `<key>`
- **Phaser Spritesheet Key Gotcha:** Never call `scene.textures.addSpriteSheet(targetKey, existingTexture, ...)` when `existingTexture.key !== targetKey`, because Phaser overwrites `key = source.key`. Create the canvas texture directly under `targetKey` or pass an `HTMLImageElement`/`HTMLCanvasElement`.
- Always run `npm run build` after TypeScript/scene changes to verify `tsc --noEmit`, Vite bundling, and PWA service worker generation.
