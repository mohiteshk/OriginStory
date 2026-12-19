# Enhancement Plan — Volume 1: Gokarna & The First Date (`OriginStory`)

> **Inspiration Pillars:**
> - **Super Mario Party Jamboree:** Gyro/tilt precision steering & balancing (*Shuttle Scuttle*, *Tilt-a-Golf*), rhythmic & timing-ring combos (*Short-Stack Chef*, *Pickax Dash*), risk-vs-reward targets, and personal-best star rankings for high replayability.
> - **Jackbox Party Pack:** Witty social choice prompts (*Quiplash*/*Fibbage* energy), reactive partner commentary, awkwardness/bluff comedy, and playful callouts if the player hesitates.
> - **Smash Hit:** Tactile swipe-to-throw depth physics and cascading multi-object destruction for Chapter 5 Ball Toss.

---

## Execution Order: Asset-First Workflow

1. **Phase A — Real-Life Photo References & Pixel Art Generation (FIRST):**
   - Collect real-life reference photos from the user (listed in Section 8 below).
   - Generate matching 16-bit pixel-art sprites, portraits, and backgrounds into `raw_assets/` and process them into `public/assets/` via [scripts/process_sprites.py](scripts/process_sprites.py), keeping crisp fallbacks in [src/textures/ProceduralAssets.ts](src/textures/ProceduralAssets.ts).
2. **Phase B — Shared Systems (Gyro Default ON, Anti-Idle Guard, Replayability):**
   - Implement `MotionControls` (gyro ON by default), `ActivityGuard`, and `SaveManager` star/high-score tracking.
3. **Phase C — Chapter-by-Chapter Minigame & Story Upgrades:**
   - Polish Chapters 1 & 2, overhaul Chapters 3, 4, and 5, and verify via `npm run build` + mobile LAN testing (`npm run dev:wifi`).

---

## 1. Cross-Cutting Systems (Gyro Default ON, Anti-Idle & Replayability)

### 1.1 Mobile Gyroscope / Accelerometer Utility (New: `src/input/MotionControls.ts`)
- **Default ON:** Gyroscope steering/tilt is **enabled by default** on supported devices, with a persistent **`[GYRO: ON / OFF]`** HUD toggle (stored in `SaveManager`) so any player can turn it off anytime.
- **Orientation & Calibration:** Wraps `DeviceOrientationEvent` (`beta`/`gamma`) mapped relative to landscape `screen.orientation.angle`, auto-zeroed on minigame start with a subtle `[RECENTER]` tap option, low-pass smoothing, and a `±4°` deadzone.
- **iOS 13+ Permission:** On iOS Safari where `DeviceOrientationEvent.requestPermission()` is required, prompt cleanly on the player's first tap/gesture when entering a gyro-enabled scene (never blocking D-Pad/touch/keyboard if declined).
- **Zero Lockout:** Always works alongside `TouchControls` (D-Pad / swipe / drag) and desktop keyboard (`WASD`/Arrows).

### 1.2 Zero Passive Auto-Completion (Anti-Idle Guard)
Currently, timed minigames in `Chapter1RaftingScene`, `Chapter3WaterfallScene`, `Chapter3BeachScene`, and `Chapter5ArcadeScene` count down and complete even with zero player input.
- **New `ActivityGuard` helper** (`src/game/activityGuard.ts`):
  - Tracks `hasInteracted`, `lastActionAt`, and per-minigame minimum engagement criteria (e.g., splashes fired, rocks climbed, spots scrubbed, frames bowled, balls tossed).
  - **Idle Quip Loop:** If no input occurs for `~4.5s` during an active phase, freezes the finish gate / pauses auto-completion and fires non-repeating playful banter via `DialogueSystem.showBanter` (*"Do something, what are you waiting for?!"*, *"Hello? Water-Type AFK?"*, *"Waiting for the pins to fall over by themselves?"*).
  - **Cozy Rule Preserved:** Zero hard Game Over screens—poor performance still progresses via alternate funny endings once the player actually plays.

### 1.3 Replayability & Personal Best Persistence (`SaveManager.ts`, `PhotoRevealScene.ts`, `ScrapbookMenuScene.ts`)
- Extend `SaveData` in `src/state/SaveManager.ts` with `gyroEnabled: boolean` (default `true`) and `chapterBest: Record<string, { score: number; stars: 1 | 2 | 3; rankLabel: string; endingsSeen: ('main' | 'alt')[] }>`.
- Display earned **Stars (★)** and **Personal Best** on Polaroid cards in `ScrapbookMenuScene`.
- Add a **`[ REPLAY CHAPTER ]`** button and **"NEW RECORD!"** badge to `PhotoRevealScene` so players can immediately chase higher scores or unlock both main/alt memory notes.

---

## 2. Chapter 1: River Rafting Polish (`Chapter1RaftingScene.ts`)

- **Default-ON Gyro Tilt Steering:** Tilting the phone smoothly steers the raft across the river alongside D-Pad/keyboard (`[GYRO: ON/OFF]` toggle in corner), plus `[A]` Paddle Dash.
- **Combo & Risk-Reward Scoring:**
  - **Splash Streak (`x1` → `x2` → `x3`):** Consecutive splashes/waterfalls without hitting a rock scale the score multiplier and escalate GF's panic meter faster.
  - **Close-Call Rock Drift (`CLOSE CALL! +10`):** Grazing past a `river_rock` without colliding awards bonus points and cheeky banter.
  - **Golden Rapid / Zorbing Bonus Wave:** Glowing rapid ring in the final 10 seconds worth `+50` bonus points.
- **Active-Play Gate:** Finale won't trigger until the player has steered/paddled and engaged with at least 3 river events; idle triggers GF quips.
- **Star Thresholds:** `★` (< 90 pts, alt ending), `★★` (90–199 pts), `★★★` (200+ pts, *Supreme Water-Type*).

---

## 3. Chapter 2: Carrom Shark Trajectory Polish (`Chapter2CarromScene.ts`)

- **Her Turn Multi-Body Trajectory Preview (`drawAimTrajectory` & `beginAiShotForHer`):**
  - Whenever `activePlayer === 'gf'` (both Pass-and-Play **and** during a readable `1.1s` preview beat in `ai_thinking` before she shoots):
    1. Circle-cast sweep the striker along `displayAngle` against all active coins (`white`, `black`, `queen`) and inner cushion walls.
    2. Draw the striker path up to a **ghost impact ring** at the exact collision point.
    3. Compute the exact post-collision contact normal (`normalize(coin - ghostStriker)`) and draw a **crisp secondary trajectory line for the target carrom coin** (including 1 cushion bounce and a glowing **pocket lock-in ring** when aligned with a corner pocket).
  - Keep **My Turn** restricted to the short striker-only dotted line (which sways & scatters with `myDrunkLevel`). This visually showcases *her effortless Carrom Shark mastery* rather than making the AI feel like it is cheating.
- **Replayability:** Save best margin/Queen-claim badges and add an idle nudge if player pauses too long on aim.

---

## 4. Chapter 3: Major Overhaul (`Chapter3WaterfallScene.ts` & `Chapter3BeachScene.ts`)

### 4.1 Waterfall Beat 1 — *Splash Duel* Overhaul (`Chapter3WaterfallScene.ts`)
Replace the static 1D pacing loop with a reactive **Mario Party-style Splash Duel**:
- **Dynamic GF Behavior on the Dry Boulder:** GF dashes unpredictably between 3 boulder perches and periodically raises a **Towel / Hand Guard** (`1.1s`) with a clear telegraph (`"GUARD!"`). Hitting her guard deflects the splash (`BLOCKED!`).
- **Waterfall Cross-Breeze:** A shifting wind-vane indicator adds gentle horizontal drift (`◄ -15` to `+15 ►`) to water arcs.
- **Gyro/Drag Aim + Sweet-Spot Power:** Aim horizontally (D-Pad / touch drag / **Gyro Tilt**) + hold/release `[A]` arc power; releasing in the sweet spot launches a wider **Mega Splash**.
- **Active Completion Gate:** Requires **4 clean hits** (no passive timer auto-finish!). Tracks accuracy & streak for replayability.

### 4.2 Waterfall Beat 2 — *Slippery Cliff Scramble* (Replacing L/R Clicker)
Replace `handleClimbInput` (`left -> right -> left`) with a **6-Rung Rock-Hold & Balance Scramble**:
- **Dry vs. Wet/Mossy Holds:** Each rung presents 3 handholds above (`Left`, `Center`, `Right`):
  - **Chalked Dry Rock (Safe):** Advances 1 rung + `+25` grip bonus.
  - **Mossy / Wet Rock (Trap):** Dripping cyan/moss shimmer—grabbing it causes a comedic slip down 1 rung (*"Whoa—mossy!"*).
  - **Golden Handhold (Timed):** Appears briefly on upper rungs for `+50` speed bonus.
- **Waterfall Gust Balance Meter:** Between rungs 3–6, a mist gust pushes a balance needle left/right; steady yourself with **Gyro Tilt** or D-Pad (`◄`/`►`) inside the green zone while grabbing the next hold.

### 4.3 Waterfall Beat 3 — *Bullet-Time Cliff Jump*
Upgrade `launchFromCliff` + `midair_phase`:
- **Extended Bullet-Time Airtime (~3.5s):** Launch QTE enters a dramatic **Bullet-Time Apex** (slowed motion + cool cyan rim vignette + radial speed lines + whoosh/heartbeat SFX) across **3 Stunt Windows**:
  1. **Stunt 1 (Ascent):** Shrinking timing ring — tap `[A]` for **Cannonball Tuck** (`me_jump` frame 3).
  2. **Stunt 2 (Bullet-Time Apex):** Hold/tap `[B]` or tilt for **Mid-Air Flex** (`me_jump` frame 4) with starburst flash.
  3. **Stunt 3 (Descent):** Last-second **Pencil Dive** (`me_jump` frames 5→6) timing ring!
- Hitting 3/3 triggers a slow-mo pose flash + massive geyser splash (`LEGENDARY WATER-TYPE DIVE!`). Missing Stunt 3 triggers a funny **Bellyflop** + alt GF reaction.

### 4.4 Beach Trek — *Cliff Overlook Vista* (`Chapter3BeachScene.ts`)
- At **Trek Stop 1** (*"Okay, this cliff view over the bay is actually unreal."*), open a framed **panoramic pixel-art overlook vista** (`cliff_bay_vista.png`) panning gently across the coastline before walking down the wooden steps.

### 4.5 Beach Surf — *True Flex Animation & Exertion Portrait* (`Chapter3BeachScene.ts`)
- Replace the squash/stretch idle hack with a dedicated **`me_flex` multi-frame shirtless flexing sprite sheet** (chest puff → bicep curl → full double-bicep strain with sparkle/sweat frames) + **`me_beach_exertion` portrait** showing visible straining exertion during `CH3_BEACH_BANTER`.
- Turn each of the 3 flexes into a quick **Hold-to-Pump / Release at Peak** flex timing mini-beat alongside `[B]` `HER POV`.

### 4.6 Sunset Shack Table — *Unobstructed View* (`Chapter3BeachScene.ts`)
- Relocate `buildShackStoryCards()` from blocking the middle of `shack_table_bg.png` into a **compact, semi-translucent bottom pill bar** (`y=324`), keeping the sunset, ocean, fairy lights, and seafood platter completely clear. Hide pills cleanly during dialogue playback.

### 4.7 Beach-to-Shower Story Transition & Replayable *2-Bottle Bisleri Shower* (`dialogues.ts`, `Chapter3BeachScene.ts`)
- **Story Rewrite (`CH3_SHOWER_SETUP`):** After sunset at the shack, both of us were sticky and salty from bathing in the ocean/waterfall, and the overnight sleeper bus ride ahead felt intimidating—so we needed a bath. However, the beachside shack bathroom had run out of water, forcing an emergency wash with **2 Bisleri 1-litre bottles**.
- **Replayable 2-Step Wet & Scrub Mechanics:**
  - **Light Sand** (quick scrub) vs. **Sticky Salt Patches** (must **Pour Bisleri Water** via `[B]` / bottle drag / **Gyro Tilt** first, then **Scrub**!).
  - **Bottle 1 → Bottle 2 Milestone:** Halfway through (`1.0L` used), Bottle 1 empties and you crack open **Bisleri Bottle #2**.
  - **Anti-Idle & Rank:** Water drains only during active pouring/scrubbing after first input; idle >4.5s triggers banter. Ranks reward **100% Clean + Water Saved** (*"Bisleri Conservationist"*).

---

## 5. Chapter 4: Overnight Bus — Horror Stories, Deep Conversation RPG & Marathahalli Ending (`Chapter4BusScene.ts`, `dialogues.ts`)

### 5.1 Deeper Turn-Based Conversation & Horror-Story Tension System
Transform `Chapter4BusScene.ts` into a **Jackbox-meets-RPG Social Battle** across 4 highway stages (`NH48 Sleeper` → `Dinner Stop (Skipped)` → `Outer Ring Rd` → `Marathahalli`):
- **Dual Resources:** **Courage (HP)** vs **Overthinking (Boss Shield)**, plus a **Vibe / Rapport Meter (0–100%)**.
- **Real Bus Context — Horror Stories in the Dark:**
  - Other passengers/friends on the bus are passing time in the dark telling **horror stories**—specifically **chudail stories** and a story about **someone who committed suicide in a hostel due to JEE pressure**.
  - **He does NOT like horror stories**, and **she didn't know that about him yet**—so on top of worrying about asking her out, he is visibly tense and trying not to get spooked while everyone else is engrossed in ghost stories!
- **Interactive "She Speaks Up" Jackbox-Style Prompts (3-Choice Replies):**
  - Between turns, *She* notices how quiet/tense he is during the ghost stories and checks in (*"Wait, why are you gripping the armrest? Are the chudail stories creeping you out?"*, *"Wait... do you actually hate horror stories?"*, *"That JEE hostel story was dark, are you okay?"*):
    - **Honest / Relatable Answer:** Admitting he hates horror stories builds genuine **+25% Vibe / Rapport** & surprises her warmly (*"Haha okay, noted—no scary movies for us."*).
    - **Playful / Fake-Brave Bluff:** Claims he's totally fine (*"Nah, just calculating our carrom rematch!"*)—high risk/high reward Overthinking damage, or funny callout when a bump in the road makes him jump.
    - **Panic / Awkward Reply:** Self-inflicts embarrassment, triggering funny Overthinking counter-attacks.
- **Tactical RPG Moves & Telegraphed Intrusive Thoughts:**
  1. **`STEADY BREATH`** — Restores Courage + blocks intrusive spiral damage.
  2. **`GOKARNA FLASHBACK`** — Converts **Vibe** stacks into heavy damage against Overthinking.
  3. **`TALK TO HER`** — Triggers a Jackbox-style 3-option bus chat prompt (horror stories / trip memories / Bangalore tomorrow).
  4. **`CHECK BUS STOP`** (transforms into **`GET OFF & ASK HER OUT ★`** once at Marathahalli & Overthinking shield is broken).
- **Anti-Idle:** Waits for player choice; hesitating >6s triggers spooky bus-story / brain quips.

### 5.2 Exact Marathahalli Ending, New Portraits & Bus Stop Background
1. **New Night Bus Interior (`night_bus_bg.png`) & Upgraded `brain_boss` Sprite.**
2. **New Marathahalli Bus Stop Background (`marathahalli_stop_bg.png`):** Early-morning Bangalore bus-stop curb (after travelling all through the night)—Marathahalli Outer Ring Road landmarks (unfinished Metro pillars, blue-and-white striped curb), crisp morning sky, overnight sleeper bus pulling away, and a green-and-yellow auto-rickshaw nearby.
3. **Exact Ending Dialogue & New Portraits:**
   - **Me (`nervous`):** *"Hey—before I get down... do you want to go out sometime?"*
   - **Her (`gf_shy_surprised` — slightly surprised & shy):** *"Sure."*
   - **Me (`me_shocked_happy` — shocked/surprised yet happy):** *"Really?!"*
   - **Her (`gf_laugh` — laughing):** *"Yes, sure."*
   - **Me (`me_beaming` — beaming):** *"Then I will call you."*
   - **Story Accuracy Fix:** Remove `"Wait—isn't your stop further ahead?"` from Ch.4! She assumes he lives nearby at Marathahalli and waves as the bus leaves—followed by a short comedic beat of him standing on the curb looking for an auto because his actual stop was further ahead.

---

## 6. Chapter 5: The First Date Arcade (`Chapter5ArcadeScene.ts`, `dialogues.ts`)

### 6.1 Story Callback & Better Arcade Floor Art
- **First-Date Bus-Stop Callback (`CH5_SETUP`):** She brings up the Marathahalli mystery right as the date begins:
  - **Her:** *"Wait—before we start, why WERE you waiting at the Marathahalli bus stop for an auto after my bus left?!"*
  - **Me:** *"Busted. My stop was actually further ahead—I just got off early so I could ask you out!"*
- **Better Backgrounds & Sprites:** Add `arcade_floor_bg.png`, `arcade_bowling_bg.png`, `arcade_balltoss_bg.png`, plus upgraded `bowling_pin`, `bowling_ball`, `doll_target`, and `arcade_monster_red`.

### 6.2 Game 1 — Monster Shooter: Red Penalty Monsters & Combo
- **Red Trap Monsters (`arcade_monster_red`):** Mixed in with green monsters (`+15 TIX`) and rare Golden Bonus Monsters (`+30 TIX`). Shooting a Red Monster deducts **`-15 TIX`** (clamped `>= 0`), flashes red, plays `SoundFX.hurt()`, and resets combo.
- **Minimum Play Guard:** Cannot finish with 0 shots fired; idle >4s triggers GF banter.

### 6.3 Game 2 — Mini Bowling: Real 2D Physics & Better Sprites (New: `src/game/bowlingPhysics.ts`)
- **Real Rigid-Body Lane Physics (`bowlingPhysics.ts`):**
  - Aim lane position + angle, apply spin/curve (**optional Gyro tilt steer** down the lane), real left/right gutter drop-offs, elastic ball-to-pin impacts, and **pin-to-pin domino collisions**!
- **3 Full 2-Ball Frames:** Knocked pins clear between Ball 1 and Ball 2 so **SPARE!** and **STRIKE!** feel earned (never auto-completes without bowling).

### 6.4 Game 3 — Ball Toss: *Smash Hit*-Style Swipe & 3D Pyramid Physics (New: `src/game/ballTossPhysics.ts`)
- **Swipe-to-Throw Controls:** Baseball sits at bottom foreground (`y=292`); **swipe/flick upward** toward the shelf (angle = aim, swipe velocity = arc height & depth power, with D-Pad/keyboard fallback).
- **Pseudo-3D Depth & Tumbling Pyramid (`ballTossPhysics.ts`):** Ball shrinks smoothly along a 3D parabolic arc over a floor shadow; hitting the bottom dolls collapses upper pyramid tiers with angular spin and shelf bounce.
- **Waves & Ammo Guard:** Wave 1 static pyramid → Wave 2 moving shelf → Wave 3 Golden Top Doll (`+40 TIX`). 10-ball ammo round (no passive auto-completion).

---

## 7. New Pixel-Art Asset Pipeline List

| Asset Key | Type & Path | Purpose |
| :--- | :--- | :--- |
| `me_flex` | Sprite sheet (`sprites/me_flex.png`) | Multi-frame shirtless double-bicep flex animation (Ch.3 Beach) |
| `me_beach_exertion` | Portrait (`portraits/me_beach_exertion.png`) | Straining/exertion flexing portrait with sweat & sunglasses (Ch.3 Beach) |
| `cliff_bay_vista` | Background (`bg/cliff_bay_vista.png`) | Panoramic pixel-art Gokarna cliff overlook vista (Ch.3 Trek Stop 1) |
| `night_bus_bg` | Background (`bg/night_bus_bg.png`) | Overnight sleeper bus interior during horror-story banter (Ch.4 Battle) |
| `marathahalli_stop_bg` | Background (`bg/marathahalli_stop_bg.png`) | Early-morning Marathahalli bus stop curb, Metro pillars, bus pulling away & auto-rickshaw (Ch.4 Climax) |
| `gf_shy_surprised` | Portrait (`portraits/gf_shy_surprised.png`) | Slightly surprised & shy *"Sure."* expression (Ch.4 Ending) |
| `gf_laugh` | Portrait (`portraits/gf_laugh.png`) | Warm laughing *"Yes, sure."* expression (Ch.4 Ending) |
| `me_shocked_happy` | Portrait (`portraits/me_shocked_happy.png`) | Shocked/surprised yet happy *"Really?!"* expression (Ch.4 Ending) |
| `me_beaming` | Portrait (`portraits/me_beaming.png`) | Beaming *"Then I will call you."* expression (Ch.4 Ending) |
| `arcade_floor_bg` | Background (`bg/arcade_floor_bg.png`) | Neon Bangalore arcade floor & prize counter backdrop (Ch.5 Hub) |
| `arcade_bowling_bg` | Background (`bg/arcade_bowling_bg.png`) | Retro mini-bowling alley & wooden lane backdrop (Ch.5 Bowling) |
| `arcade_balltoss_bg` | Background (`bg/arcade_balltoss_bg.png`) | Carnival plushie shelf booth backdrop (Ch.5 Ball Toss) |
| `arcade_monster_red`, `arcade_monster_gold`, `arcade_crosshair` | Props (`props/*.png`) | Red penalty monster (`-15 TIX`), Golden bonus monster (`+30 TIX`), and neon crosshair for Ch.5 Shooter |
| `arcade_baseball`, upgraded `bowling_pin`, `bowling_ball`, `doll_target`, `brain_boss` | Props (`props/*.png`) | Crisp shaded sprites for Ch.4 Boss & Ch.5 Booths |
| `photo_ch1`, `photo_ch4`, `photo_ch5` | Photos (`photos/ch1.png`, `ch4.png`, `ch5.png`) | Real-memory 16-bit pixel-art Polaroids generated from actual trip & first-date photos |

> **Asset Verification Notes:** All assets above have been generated, chroma-keyed, and installed into `public/assets/`. In `Chapter5ArcadeScene.ts`, align the 3 booth trigger rings along the upper cabinet row of `arcade_floor_bg.png` and the Prize Counter trigger directly onto the center-bottom counter showcase. `me_flex.png` uses `64x64` frames (`256x64` 1x4 strip) to match `me_walk_shirtless` scale without clipping flexed elbows.

---

## 8. Real-Life Reference Photos Needed First (Before Pixel-Art Generation)

To make the new pixel art authentic to your actual memories and likenesses:

1. **You Shirtless / Flexing Photo (for `me_flex` & `me_beach_exertion`):**
   - A photo of you shirtless/at the beach (or flexing/straining pose with sunglasses) so the exertion portrait and double-bicep flex animation match your build, hair, and sunglasses.
2. **Shocked-Happy & Beaming Reference Selfies (for `me_shocked_happy`, `me_beaming`):**
   - Optional if you want specific expressions beyond your existing `me_happy`/`me_nervous` portraits (e.g., wide-eyed happy surprise and big ear-to-ear grin).
3. **Her Shy-Surprised & Laughing Reference Photos (for `gf_shy_surprised`, `gf_laugh`):**
   - 1–2 photos of her laughing warmly / smiling shyly (with or without glasses as she looked on the bus/date).
4. **Gokarna Cliff / Beach View Photo (for `cliff_bay_vista`):**
   - Any real photo from the Kudle/Om Beach cliff trail overlook looking down over the bay and hills.
5. **Overnight Bus / Marathahalli Stop Reference (for `night_bus_bg`, `marathahalli_stop_bg`):**
   - Optional (we can also design authentic Bangalore sleeper bus interior + Marathahalli Outer Ring Rd bus stop + green-yellow auto-rickshaw), OR share a photo if you have a specific bus/stop/outfit memory!
6. **Arcade / First Date Reference (for `arcade_floor_bg`, outfits, or Polaroid `photo_ch1`–`photo_ch5`):**
   - Any photo from the actual Bangalore arcade you went to (for colors/vibe/signs) and any real trip photos you'd like turned into the 5 Polaroids (`ch1`–`ch5` in `public/assets/photos/`), if desired!
