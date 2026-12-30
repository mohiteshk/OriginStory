# GEMINI.md — Volume 1: Gokarna & The First Date (`OriginStory`)

This repository contains a mobile-first 16-bit pixel-art playable scrapbook PWA built with **Phaser 3**, **TypeScript**, **Vite**, and **`vite-plugin-pwa`**, plus a Python/asset-processing pipeline for AI-generated sprite sheets, portraits, props, Polaroids, and backgrounds.

---

## Commands & Environment

```bash
npm install          # Install JS/TS dependencies
npm run dev          # Local Vite dev server
npm run dev:wifi     # Expose dev server on LAN (--host) for mobile testing
npm run build        # Type-check (tsc --noEmit) + production PWA bundle in dist/
npm run preview      # Preview built dist/ over LAN (--host)
```

- **GitHub Pages Build / Hosting:**
  - `.github/workflows/deploy.yml` builds with `VITE_BASE_PATH=/OriginStory/` on pushes to `main` and publishes `dist/` to GitHub Pages (`https://mohiteshk.github.io/OriginStory/`).
  - `vite.config.ts` sets `base`, `manifest.start_url`, and `manifest.scope` from `process.env.VITE_BASE_PATH || '/'`. Always keep `BootScene.ts` prefixing `virtual:dropin-assets` paths with `import.meta.env.BASE_URL` so subpath deployments never 404.
- **Asset Pipeline (optional, when regenerating from `raw_assets/`):**
  ```bash
  python scripts/process_sprites.py
  ```
  Requires Python 3 with `opencv-python`, `numpy`, and `Pillow`. Outputs assets to `public/assets/` and alignment previews to `scripts/*.gif` and `scripts/preview_sprites.png`.
- **Windows PowerShell note:** If script execution policy blocks `npm`, invoke `npm.cmd` instead.

---

## Core Design & Architectural Rules

1. **Cozy Story Mode, Optional Pro Mode & Active-Play Guard:**
   - **Story Mode (default):** Mini-games never end in a "Game Over" screen. Poor performance or missed QTEs still progress the story using alternate funny dialogue and `usedAltEnding` notes in `PhotoRevealScene`.
   - **Pro Mode (toggleable in `ScrapbookMenuScene`):** Enables selective retryable failure conditions via `src/ui/MiniGameFailModal.ts` (Ch.1: 3 rock hits / `<100` pts; Ch.3B climb: 3 grip stamina; Ch.3E shower: `10/10` spots before `0L`; Ch.4 RPG: `Courage <= 0`; Ch.5: 3 bombs or `<60` TIX in shooter, `<6` pins in bowling, Wave 1 clear in ball toss). Ch.2 Carrom adds an optional `REMATCH` prompt on loss; Ch.3A Splash Duel stays untimed; Ch.3C Cliff Dive stays no-hard-fail. Chapters cleared in Pro Mode earn a `PRO ✓` badge.
   - **Anti-Idle Guard (`src/game/activityGuard.ts`):** Timed mini-games must never auto-complete when the player sits idle. Require minimum player engagement before advancing and trigger non-repeating idle banter via `DialogueSystem.showBanter` when inactive.
   - Chapter completion, personal best scores, 1–3 ★ ratings, ranks, unlocked keepsakes, `gameMode`, `proCompletedChapters`, `unlockedAchievements`, `achievementCounters`, and `gyroEnabled` preference persist via `SaveManager` (`localStorage` key `gokarna_scrapbook_save_v1`).

2. **1080p Camera Scaling Over a `640x360` Logical World (Important):**
   - `src/main.ts` defines `WORLD_WIDTH = 640`, `WORLD_HEIGHT = 360`, and `HD_SCALE = 3` (`1920x1080` canvas) with `Phaser.Scale.NONE` and `autoCenter: Phaser.Scale.NO_CENTER`.
   - Every scene runs `applyHdCamera(scene)` (`cam.setOrigin(0, 0); cam.setZoom(3)`). Lay out all scene coordinates in `640x360` world space.
   - `Phaser.GameObjects.GameObjectFactory.prototype.text` is patched in `src/main.ts` to inject `resolution: TEXT_RESOLUTION` so text stays crisp at 1080p.
   - **Pointer coordinate caveat:** Scene-level pointer listeners (`pointer.x`, `pointer.y`) report `1920x1080` canvas coordinates, not `640x360` world coordinates. Convert HUD pointer coordinates using `pointer.x / cam.zoomX` and `pointer.y / cam.zoomY` (see `TouchControls.toHudCoords` in `src/ui/TouchControls.ts`), or world coordinates via `cameras.main.getWorldPoint(pointer.x, pointer.y)`.

3. **Mobile-First Controls, Gyroscope & PWA Behavior:**
   - `src/ui/TouchControls.ts` provides multi-touch virtual D-Pad + **A** / **B** buttons alongside PC keyboard bindings (`WASD` / Arrows, `Z`/`Space`/`Enter` for A, `X`/`Shift` for B). Fast keyboard taps are queued via `keydown` listeners with a 60ms `shownAt` guard after `show()` so dismissing dialogue doesn't double-trigger gameplay actions.
   - `src/input/MotionControls.ts` provides landscape-mapped `DeviceOrientationEvent` tilt controls (**ON by default**, stored in `SaveManager.isGyroEnabled()`, toggleable via an in-game `GYRO: ON/OFF` HUD badge, with auto-calibration and iOS 13+ `requestPermission()` on user gesture). Gyro must always remain additive alongside touch/keyboard so desktop and stationary players are never locked out.
   - `index.html` and `src/style.css` lock scrolling/pinch-zoom (`touch-action: none; user-select: none;`) and show `#rotate-overlay` on portrait mobile viewports.
   - `vite.config.ts` configures `VitePWA` with `display: 'fullscreen'`, `display_override: ['fullscreen', 'standalone']`, `orientation: 'landscape'`, and Workbox precaching. `src/main.ts` also enters fullscreen on the first user gesture when running in a browser tab.

---

## Codebase Structure

- **`src/main.ts`** — Phaser config, `HD_SCALE` camera & text resolution patch, fullscreen helpers, PWA SW registration (`virtual:pwa-register`), and scene registration.
- **`src/data/`**
  - `chapters.ts` — Metadata for the 5 chapters (`CHAPTERS`) and locked `DLC_TEASER` ("Volume 2: Udaipur"). Note: Chapter 3 starts at `Chapter3WaterfallScene`.
  - `characters.ts` — Speaker display names (`Me`, `Her`, `Narrator`, `Arcade Clerk`), pitches, `PortraitExpr` union (including `beach_exertion`, `shocked_happy`, `beaming`, `shy_surprised`, `laugh`), and `resolvePortraitKey` fallback maps (`ME_EXPR_FALLBACK`, `GF_EXPR_FALLBACK`).
  - `dialogues.ts` — Centralized dialogue sequences, mid-game banter, and catchphrases for all chapters.
  - `keepsakes.ts` — Keepsake item metadata and inside-joke descriptions (`KEEPSAKES`).
- **`src/scenes/`**
  - `BootScene.ts` — Preloads drop-in assets from `virtual:dropin-assets` (prefixed with `import.meta.env.BASE_URL`), invokes `generateAllProceduralAssets(this)` for any missing textures, and registers walk/jump/flex animations.
  - `ScrapbookMenuScene.ts` — Wooden-table Polaroid chapter grid with earned star badges, `[DEV: UNLOCK]` toggle, `SFX`/`MUTE` toggle, fullscreen button, Keepsake Box entry, and Udaipur DLC teaser modal.
  - `KeepsakeBoxScene.ts` — Grid inventory & detail inspector for collected keepsakes.
  - `PhotoRevealScene.ts` — End-of-chapter Polaroid reveal, star/rank & `NEW BEST!` banner, memory note (`photoNote` / `altPhotoNote`), keepsake unlock banner, and `MENU` / `REPLAY ↻` / `NEXT` navigation.
  - `Chapter1RaftingScene.ts` — Kali River rafting mini-game with default-ON gyro tilt steering, `x1`–`x3` splash streaks, close-call rock drifts, golden zorbing rapid wave, dynamic 5-stage GF fear HUD (`FEAR_STATES`), non-repeating banter, and waterfall drop finale.
  - `Chapter2CarromScene.ts` — Carrom board showdown powered by `src/game/carromPhysics.ts`, pass-and-play or AI turns, authentic Queen + Cover rule, Her Turn multi-body coin + pocket trajectory previews, and progressive asymmetric drunk aim wobble.
  - `Chapter3WaterfallScene.ts` → `Chapter3BusTransitScene.ts` → `Chapter3BeachScene.ts` — 3-scene Chapter 3 arc:
    - Waterfall: *Splash Duel* (boulder dashes, towel guard, wind, sweet-spot splashes) + 6-rung *Rock Scramble* (dry vs. mossy holds + mist balance) + 3.55s *Bullet-Time Cliff Dive* (3 shrinking-ring stunts).
    - Transit: 7s coastal bus cutscene.
    - Beach: Trek with panoramic `cliff_bay_vista` pause (stays until click/Space), `me_flex` peak-pump animation + `me_beach_exertion` portrait + `HER POV` blur filter, bottom-docked Shack Story Pills, and 2-step `POUR` + `SCRUB` 2-Bottle Bisleri Shower.
  - `Chapter4BusScene.ts` — Overnight sleeper bus RPG (`night_bus_bg.png`) against *Your Own Overthinking* (`brain_boss.png`) with horror-story tension, `Vibe / Rapport` meter, Jackbox-style 3-option bus chat prompts, and morning `marathahalli_stop_bg.png` ending.
  - `Chapter5ArcadeScene.ts` — Arcade floor hub (`arcade_floor_bg.png`) with 3 mini-games: *Monster Shooter* (green, gold, and red `-15 TIX` bombs), *Mini Bowling* (`arcade_bowling_bg.png` + `bowlingPhysics.ts`, 3×2-ball frames with perspective gutters & domino pins), *Ball Toss* (`arcade_balltoss_bg.png` + `ballTossPhysics.ts`, *Smash Hit*-style upward-swipe 3D pyramid throw), and prize counter redemption for the Knockoff Nerf Gun.
- **`src/game/`**
  - `carromPhysics.ts` — Custom deterministic 2D rigid-body circle physics (`SUBSTEPS = 8`, elastic piece/wall collisions, Coulomb + viscous friction, strict `REST_SPEED_EPS = 6` zero-drift clamping, pocket pull-in animation). Keep Chapter 2 physics here rather than mixing with Phaser Arcade Physics.
  - `bowlingPhysics.ts` — Perspective lane gutter bounds (`getLaneHalfWidthAtY`) and 2D rigid-body ball-to-pin + pin-to-pin domino collisions (`SUBSTEPS = 6`).
  - `ballTossPhysics.ts` — Pseudo-3D parabolic baseball trajectory + tiered pyramid structural collapse physics.
  - `activityGuard.ts` — Reusable idle detection & minimum-engagement gating (`ActivityGuard`).
  - `venueZones.ts` — Polygon walkability helpers (`pointInPolygon`, `moveWithinZones`) and `ZoneDebugOverlay` (toggle with `D` or `?debug=1` in Chapter 3 waterfall/beach scenes).
- **`src/input/`** — `MotionControls.ts` (mobile gyroscope tilt controller with `GYRO: ON/OFF` HUD badge).
- **`src/textures/`**
  - `CharacterAnimations.ts` — `WALK_FRAME_WIDTH = 48`, `WALK_FRAME_HEIGHT = 64`, `JUMP_FRAME_WIDTH = 64`, `JUMP_FRAME_HEIGHT = 64`, `FLEX_FRAME_WIDTH = 64`, `FLEX_FRAME_HEIGHT = 64`; supports 3-column (`144x256`) and 4-column (`192x256`) 4-row (`down`, `left`, `right`, `up`) walk sheets, `me_jump` (`256x128`), and `me_flex` (`256x64`).
  - `ProceduralAssets.ts` — High-DPI (`HD_TEX_SCALE = 8`) procedural fallback textures. Always guards with `if (scene.textures.exists(key)) return;` so dropped-in assets are never overwritten.
- **`src/ui/`** — `TouchControls.ts`, `DialogueSystem.ts` (blocking `showSequence` + non-blocking mid-game banter popups), and `ChapterHeader.ts`.
- **`src/state/SaveManager.ts`** & **`src/audio/SoundFX.ts`** — `localStorage` persistence and synthesized Web Audio chiptune SFX.

---

## Drop-In Asset Pipeline Conventions

- `vite.config.ts` implements `dropinAssetsPlugin()` (`virtual:dropin-assets`), scanning `public/assets/**/*.{png,jpg,jpeg,webp}` at dev/build time so missing optional files never cause runtime 404 console errors.
- `BootScene.ts` maps files by directory (using `import.meta.env.BASE_URL` prefixing):
  - `public/assets/portraits/<key>.png` → texture `<key>` (`128x128`)
  - `public/assets/photos/ch[1-5].<ext>` → texture `photo_ch[1-5]` (`600x400`)
  - `public/assets/sprites/(me_walk|gf_walk|me_walk_shirtless|me_walk_arcade|gf_walk_arcade).png` → spritesheet (`48x64` frames)
  - `public/assets/sprites/me_jump.png` → spritesheet (`64x64` frames)
  - `public/assets/sprites/me_flex.png` → spritesheet (`64x64` frames)
  - `public/assets/sprites/(me_waterfall_actions|gf_waterfall_block|gf_waterfall_selfie|me_climb_slip).png` → spritesheet (`64x64` frames)
  - `public/assets/props/<key>.png` → texture `<key>`
  - `public/assets/bg/<key>.png` → texture `<key>`
- **Phaser Spritesheet Key Gotcha:** Never call `scene.textures.addSpriteSheet(targetKey, existingTexture, ...)` when `existingTexture.key !== targetKey`, because Phaser overwrites `key = source.key`. Create the canvas texture directly under `targetKey` or pass an `HTMLImageElement`/`HTMLCanvasElement`.
- Always run `npm run build` after TypeScript/scene changes to verify `tsc --noEmit`, Vite bundling, and PWA service worker generation.
