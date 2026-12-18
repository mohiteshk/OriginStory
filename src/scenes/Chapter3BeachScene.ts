import Phaser from 'phaser';
import { TouchControls } from '../ui/TouchControls';
import { DialogueSystem } from '../ui/DialogueSystem';
import { createChapterHeader } from '../ui/ChapterHeader';
import { SoundFX } from '../audio/SoundFX';
import {
  CH3_BEACH_AFTER,
  CH3_BEACH_BANTER,
  CH3_BEACH_SETUP,
  CH3_BEACH_TREK_STOPS,
  CH3_DEBRIEF,
  CH3_SHACK_INTRO,
  CH3_SHACK_TOPICS,
  CH3_SHOWER_BANTER,
  CH3_SHOWER_SETUP
} from '../data/dialogues';
import {
  getIdleFrame,
  updateCharacterWalkState,
  type WalkDir
} from '../textures/CharacterAnimations';
import {
  moveWithinZones,
  ZoneDebugOverlay,
  type CircleTrigger,
  type PolyZone
} from '../game/venueZones';

type Beat = 'intro' | 'beach_trek' | 'beach_water' | 'shack_stories' | 'shower_game' | 'outro';

const BEACH_WALKABLES: PolyZone[] = [
  {
    label: 'CLIFF TREK TOP',
    kind: 'walkable',
    points: [
      { x: 18, y: 64 },
      { x: 124, y: 64 },
      { x: 132, y: 120 },
      { x: 18, y: 120 }
    ]
  },
  {
    label: 'CLIFF STAIRS',
    kind: 'walkable',
    points: [
      { x: 50, y: 114 },
      { x: 194, y: 114 },
      { x: 242, y: 274 },
      { x: 112, y: 274 }
    ]
  },
  {
    label: 'GOLDEN BEACH SAND',
    kind: 'walkable',
    points: [
      { x: 170, y: 120 },
      { x: 368, y: 112 },
      { x: 382, y: 338 },
      { x: 146, y: 338 }
    ]
  },
  {
    label: 'UPPER COVE SAND',
    kind: 'walkable',
    points: [
      { x: 318, y: 84 },
      { x: 446, y: 84 },
      { x: 446, y: 142 },
      { x: 318, y: 142 }
    ]
  }
];

const BEACH_DEBUG_ZONES: PolyZone[] = [
  ...BEACH_WALKABLES,
  {
    label: 'DRY SAND / SHACKS',
    kind: 'dry_boulder',
    points: [
      { x: 224, y: 126 },
      { x: 294, y: 126 },
      { x: 294, y: 196 },
      { x: 224, y: 196 }
    ]
  },
  {
    label: 'OCEAN WAVES (WATER)',
    kind: 'water',
    points: [
      { x: 372, y: 136 },
      { x: 632, y: 136 },
      { x: 632, y: 355 },
      { x: 382, y: 355 }
    ]
  }
];

const TREK_STOP_TRIGGERS: CircleTrigger[] = [
  { label: 'TREK STOP 1', kind: 'trigger', x: 126, y: 136, radius: 26 },
  { label: 'TREK STOP 2', kind: 'trigger', x: 206, y: 214, radius: 26 },
  { label: 'TREK STOP 3', kind: 'trigger', x: 278, y: 242, radius: 26 }
];

const SHORELINE_SURF_TRIGGER: CircleTrigger = {
  label: 'SHALLOW SURF (FLEX)',
  kind: 'trigger',
  x: 342,
  y: 234,
  radius: 34
};

export class Chapter3BeachScene extends Phaser.Scene {
  private controls!: TouchControls;
  private dialogue!: DialogueSystem;
  private debugOverlay!: ZoneDebugOverlay;
  private setHeaderStatus!: (s: string) => void;

  private bgImage!: Phaser.GameObjects.Image;
  private player!: Phaser.GameObjects.Sprite;
  private gf!: Phaser.GameObjects.Sprite;
  private playerSheetKey = 'me_walk_shirtless';
  private playerDir: WalkDir = 'down';
  private gfDir: WalkDir = 'right';

  private objectiveText!: Phaser.GameObjects.Text;
  private beat: Beat = 'intro';

  // Zone 1: Beach Trek stops
  private trekStopIdx = 0;
  private trekMarker!: Phaser.GameObjects.Arc;

  // Zone 2: Shallow surf Flex (3 streak) & Her POV
  private beachMarker!: Phaser.GameObjects.Arc;
  private flexStreak = 0;
  private didPov = false;
  private isFlexing = false;
  private herPovOn = false;
  private povFallbackOverlay!: Phaser.GameObjects.Rectangle;
  private povHudLabel!: Phaser.GameObjects.Text;
  private povFxPixel?: Phaser.FX.Pixelate;
  private povFxBlur?: Phaser.FX.Blur;

  // Zone 3: Sunset Shack Table & 4 Story Topic Cards
  private skyTintOverlay!: Phaser.GameObjects.Rectangle;
  private twilightStars: Phaser.GameObjects.Arc[] = [];
  private shackUiContainer!: Phaser.GameObjects.Container;
  private topicCardBgs: Phaser.GameObjects.Rectangle[] = [];
  private topicCardLabels: Phaser.GameObjects.Text[] = [];
  private readTopics: Set<string> = new Set();
  private shackBusy = false;

  // Epilogue: 15s 2-Bottle Shack Shower
  private showerContainer!: Phaser.GameObjects.Container;
  private sandSpots: Phaser.GameObjects.Image[] = [];
  private spongeCursor!: Phaser.GameObjects.Rectangle;
  private waterMeterFill!: Phaser.GameObjects.Rectangle;
  private waterText!: Phaser.GameObjects.Text;
  private showerTimer = 15;
  private spotsRemaining = 10;
  private firedHalfWaterBanter = false;
  private firedLowWaterBanter = false;

  constructor() {
    super({ key: 'Chapter3BeachScene' });
  }

  public create(): void {
    this.beat = 'intro';
    this.trekStopIdx = 0;
    this.flexStreak = 0;
    this.didPov = false;
    this.isFlexing = false;
    this.herPovOn = false;
    this.playerSheetKey = this.textures.exists('me_walk_shirtless') ? 'me_walk_shirtless' : 'me_walk';
    this.playerDir = 'down';
    this.gfDir = 'right';
    this.sandSpots = [];
    this.twilightStars = [];
    this.topicCardBgs = [];
    this.topicCardLabels = [];
    this.readTopics = new Set();
    this.shackBusy = false;
    this.povFxPixel = undefined;
    this.povFxBlur = undefined;
    this.firedHalfWaterBanter = false;
    this.firedLowWaterBanter = false;

    if (this.textures.exists('beach_trek_bg')) {
      this.bgImage = this.add.image(320, 180, 'beach_trek_bg').setDisplaySize(640, 360).setDepth(0);
    } else {
      this.bgImage = this.add.image(320, 180, 'palm_tree').setDisplaySize(640, 360).setDepth(0);
      this.add.rectangle(320, 180, 640, 360, 0xf3d08a).setDepth(0);
    }

    this.skyTintOverlay = this.add.rectangle(320, 180, 640, 360, 0xf59e0b, 0).setDepth(5);

    // GF starts just behind Me on the upper coastal trail
    this.gf = this.add
      .sprite(62, 86, 'gf_walk', getIdleFrame('right'))
      .setDisplaySize(34, 46)
      .setDepth(25);

    // Shirtless Me always leads on the beach trek
    this.player = this.add
      .sprite(84, 98, this.playerSheetKey, getIdleFrame('down'))
      .setDisplaySize(34, 46)
      .setDepth(30);

    this.trekMarker = this.add
      .circle(TREK_STOP_TRIGGERS[0].x, TREK_STOP_TRIGGERS[0].y, 22, 0x22c55e, 0.32)
      .setStrokeStyle(2, 0xfde047)
      .setDepth(15);
    this.tweens.add({ targets: this.trekMarker, scale: 1.18, duration: 550, yoyo: true, repeat: -1 });

    this.beachMarker = this.add
      .circle(SHORELINE_SURF_TRIGGER.x, SHORELINE_SURF_TRIGGER.y, 26, 0x38bdf8, 0.3)
      .setStrokeStyle(2, 0xfde047)
      .setDepth(15)
      .setVisible(false);
    this.tweens.add({ targets: this.beachMarker, scale: 1.16, duration: 550, yoyo: true, repeat: -1 });

    this.povFallbackOverlay = this.add
      .rectangle(320, 180, 640, 360, 0xfef3c7, 0)
      .setDepth(700)
      .setScrollFactor(0);

    this.povHudLabel = this.add
      .text(320, 56, 'HER POV (NO GLASSES): Unrecognizable blurry smudge!', {
        fontFamily: 'Courier New, monospace',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#fef08a',
        backgroundColor: '#1a1a2edd',
        padding: { x: 8, y: 4 }
      })
      .setOrigin(0.5)
      .setDepth(820)
      .setVisible(false);

    const header = createChapterHeader(this, 'CH.3 (3/3): PEAK FITNESS VS. NO GLASSES');
    this.setHeaderStatus = header.setStatus;
    this.setHeaderStatus('ZONE 1/3: BEACH TREK');

    this.objectiveText = this.add
      .text(320, 38, 'Walk down the coastal trail to Scenic Stop 1/3!', {
        fontFamily: 'Courier New, monospace',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#fff6e5',
        backgroundColor: '#1a1a2edd',
        padding: { x: 8, y: 3 }
      })
      .setOrigin(0.5)
      .setDepth(810);

    this.controls = new TouchControls(this, {
      aLabel: 'FLEX',
      bLabel: 'HER POV',
      showB: false,
      visible: false
    });
    this.dialogue = new DialogueSystem(this);
    this.debugOverlay = new ZoneDebugOverlay(this, BEACH_DEBUG_ZONES, [
      ...TREK_STOP_TRIGGERS,
      SHORELINE_SURF_TRIGGER
    ]);

    this.cameras.main.fadeIn(250, 26, 26, 46);

    this.dialogue.showSequence(CH3_BEACH_SETUP, () => {
      this.beat = 'beach_trek';
      this.controls.show();
    });
  }

  private triggerNextTrekStop(): void {
    const lines = CH3_BEACH_TREK_STOPS[this.trekStopIdx];
    this.trekStopIdx++;
    this.beat = 'intro';
    this.controls.hide();
    SoundFX.tap();

    this.dialogue.showSequence(lines, () => {
      if (this.trekStopIdx < TREK_STOP_TRIGGERS.length) {
        const nextTrig = TREK_STOP_TRIGGERS[this.trekStopIdx];
        this.trekMarker.setPosition(nextTrig.x, nextTrig.y);
        this.objectiveText.setText(`Walk down the trail to Scenic Stop ${this.trekStopIdx + 1}/3!`);
        this.beat = 'beach_trek';
        this.controls.show();
      } else {
        // Enter Zone 2: Shallow surf Flex & Her POV
        this.trekMarker.setVisible(false);
        this.beachMarker.setVisible(true);
        this.beat = 'beach_water';
        this.setHeaderStatus('ZONE 2/3: SHALLOW SURF');
        this.controls.setButtonLabels('FLEX', 'HER POV');
        this.controls.setShowB(true);
        this.controls.show();
        this.refreshBeachWaterObjective();
      }
    });
  }

  private playBeachFlexEffect(): void {
    if (this.isFlexing) return;
    this.isFlexing = true;
    this.flexStreak = Math.min(3, this.flexStreak + 1);
    this.playerDir = 'down';
    this.player.anims.play(`${this.playerSheetKey}_idle_down`, true);
    SoundFX.chime();

    this.tweens.add({
      targets: this.player,
      scaleX: (34 / 48) * 1.22,
      scaleY: (46 / 64) * 0.88,
      duration: 140,
      yoyo: true,
      repeat: 2,
      onComplete: () => {
        if (this.player.scene) this.player.setDisplaySize(34, 46);
      }
    });

    for (let i = 0; i < 12; i++) {
      const ang = (Math.PI * 2 * i) / 12;
      const sx = this.player.x + Math.cos(ang) * 8;
      const sy = this.player.y - 4 + Math.sin(ang) * 8;
      const spark = this.add.star(sx, sy, 4, 2, 5, 0xfde047, 1).setDepth(38);
      this.tweens.add({
        targets: spark,
        x: sx + Math.cos(ang) * 24,
        y: sy + Math.sin(ang) * 24 - 10,
        alpha: 0,
        scale: 0.4,
        duration: 620,
        onComplete: () => spark.destroy()
      });
    }

    const banter =
      this.flexStreak === 1
        ? CH3_BEACH_BANTER.flex
        : this.flexStreak === 2
          ? CH3_BEACH_BANTER.flex2
          : CH3_BEACH_BANTER.flex3;
    this.dialogue.showBanter(banter, 2600);

    this.refreshBeachWaterObjective();
    this.checkZone2Done();
    this.time.delayedCall(900, () => {
      this.isFlexing = false;
    });
  }

  private toggleHerPov(): void {
    const firstPov = !this.didPov;
    this.herPovOn = !this.herPovOn;
    this.didPov = true;
    SoundFX.tap();

    const cam = this.cameras.main;
    if (this.herPovOn) {
      this.povHudLabel.setVisible(true);
      this.povFallbackOverlay.setAlpha(0.32);
      if (cam.postFX) {
        this.povFxPixel = cam.postFX.addPixelate(26);
        this.povFxBlur = cam.postFX.addBlur(0, 2, 2, 1.4);
      }
      if (firstPov) {
        this.dialogue.showBanter(CH3_BEACH_BANTER.pov, 3000);
      }
    } else {
      this.povHudLabel.setVisible(false);
      this.povFallbackOverlay.setAlpha(0);
      if (cam.postFX) {
        if (this.povFxPixel) cam.postFX.remove(this.povFxPixel);
        if (this.povFxBlur) cam.postFX.remove(this.povFxBlur);
        this.povFxPixel = undefined;
        this.povFxBlur = undefined;
      }
    }
    this.refreshBeachWaterObjective();
    this.checkZone2Done();
  }

  private refreshBeachWaterObjective(): void {
    this.objectiveText.setText(
      `Shallow Surf: FLEX STREAK [${this.flexStreak}/3]  |  HER POV [${this.didPov ? '✓' : ' '}]`
    );
  }

  private checkZone2Done(): void {
    if (this.flexStreak >= 3 && this.didPov && this.beat === 'beach_water') {
      this.beat = 'intro';
      this.time.delayedCall(1200, () => {
        if (this.herPovOn) this.toggleHerPov();
        this.beachMarker.setVisible(false);
        this.controls.hide();
        this.dialogue.showSequence(CH3_BEACH_AFTER, () => {
          this.enterZone3SunsetShack();
        });
      });
    }
  }

  private enterZone3SunsetShack(): void {
    this.cameras.main.fadeOut(300, 26, 18, 22);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.beat = 'shack_stories';
      this.debugOverlay.setDebugVisible(false);

      if (this.textures.exists('shack_table_bg')) {
        this.bgImage.setTexture('shack_table_bg').setDisplaySize(640, 360);
      }

      // Position both characters seated at the beach shack table under fairy lights
      this.gf.setPosition(224, 214).setFrame(getIdleFrame('right')).setDepth(26);
      this.player.setPosition(422, 224).setFrame(getIdleFrame('left')).setDepth(26);

      // Prepare twilight stars in upper sky (fade in as topics progress)
      for (let i = 0; i < 18; i++) {
        const star = this.add
          .circle(Phaser.Math.Between(30, 610), Phaser.Math.Between(34, 140), 1.3, 0xfffbeb, 0)
          .setDepth(6);
        this.twilightStars.push(star);
      }

      this.setHeaderStatus('ZONE 3/3: SUNSET SHACK');
      this.objectiveText.setText('Tap all 4 Story Topic Cards at the table!');
      this.buildShackStoryCards();

      this.cameras.main.fadeIn(300, 26, 18, 22);
      this.dialogue.showSequence(CH3_SHACK_INTRO, () => {
        this.shackUiContainer.setVisible(true);
      });
    });
  }

  private buildShackStoryCards(): void {
    this.shackUiContainer = this.add.container(0, 0).setDepth(750).setVisible(false);
    const coords = [
      { x: 164, y: 112 },
      { x: 476, y: 112 },
      { x: 164, y: 162 },
      { x: 476, y: 162 }
    ];

    CH3_SHACK_TOPICS.forEach((topic, idx) => {
      const pos = coords[idx];
      const bg = this.add
        .rectangle(pos.x, pos.y, 198, 38, 0x2b1810, 0.92)
        .setStrokeStyle(2, 0xf4d58d)
        .setInteractive({ useHandCursor: true });
      const lbl = this.add
        .text(pos.x, pos.y, topic.title, {
          fontFamily: 'Courier New, monospace',
          fontSize: '10px',
          fontStyle: 'bold',
          color: '#fff6e5',
          align: 'center'
        })
        .setOrigin(0.5);

      bg.on('pointerdown', () => {
        if (this.shackBusy || this.beat !== 'shack_stories') return;
        this.playShackTopic(topic.id, idx);
      });

      this.topicCardBgs.push(bg);
      this.topicCardLabels.push(lbl);
      this.shackUiContainer.add([bg, lbl]);
    });
  }

  private playShackTopic(id: string, idx: number): void {
    const topic = CH3_SHACK_TOPICS[idx];
    this.shackBusy = true;
    this.shackUiContainer.setVisible(false);

    // Beer-clink animation between two beer mugs at the table!
    const beerKey = this.textures.exists('beer_mug') ? 'beer_mug' : 'keepsake_water_bottles';
    const mugL = this.add.image(286, 224, beerKey).setDisplaySize(24, 28).setDepth(45);
    const mugR = this.add.image(354, 224, beerKey).setDisplaySize(24, 28).setFlipX(true).setDepth(45);
    this.tweens.add({
      targets: mugL,
      x: 312,
      y: 214,
      angle: 14,
      duration: 240,
      yoyo: true,
      onComplete: () => mugL.destroy()
    });
    this.tweens.add({
      targets: mugR,
      x: 328,
      y: 214,
      angle: -14,
      duration: 240,
      yoyo: true,
      onYoyo: () => {
        SoundFX.sip();
        SoundFX.chime();
      },
      onComplete: () => mugR.destroy()
    });

    this.readTopics.add(id);
    this.topicCardBgs[idx].setFillStyle(0x1e293b, 0.85).setStrokeStyle(2, 0x22c55e);
    this.topicCardLabels[idx].setText(`✓ ${topic.title}`).setColor('#86efac');
    this.updateSkySunsetTint();

    this.dialogue.showSequence(topic.lines, () => {
      this.shackBusy = false;
      if (this.readTopics.size >= CH3_SHACK_TOPICS.length) {
        this.objectiveText.setText('Twilight settled in... time for the famous 2-bottle shower!');
        this.time.delayedCall(650, () => {
          this.dialogue.showSequence(CH3_SHOWER_SETUP, () => {
            this.startShackShowerMiniGame();
          });
        });
      } else {
        this.shackUiContainer.setVisible(true);
        this.objectiveText.setText(
          `Stories Shared (${this.readTopics.size}/4): Pick another topic card!`
        );
      }
    });
  }

  private updateSkySunsetTint(): void {
    const count = this.readTopics.size;
    const stages: Array<{ color: number; alpha: number; starAlpha: number }> = [
      { color: 0xf59e0b, alpha: 0, starAlpha: 0 },
      { color: 0xf97316, alpha: 0.14, starAlpha: 0 },
      { color: 0xf43f5e, alpha: 0.22, starAlpha: 0.15 },
      { color: 0x6d28d9, alpha: 0.30, starAlpha: 0.45 },
      { color: 0x1e1b4b, alpha: 0.42, starAlpha: 0.85 }
    ];
    const st = stages[Math.min(count, stages.length - 1)];
    this.skyTintOverlay.setFillStyle(st.color, st.alpha);
    for (const s of this.twilightStars) {
      s.setAlpha(st.starAlpha);
    }
  }

  private startShackShowerMiniGame(): void {
    this.beat = 'shower_game';
    this.shackUiContainer.setVisible(false);
    this.setHeaderStatus('EPILOGUE: 2-BOTTLE SHOWER');
    this.objectiveText.setText('SCRUB ALL SAND! Tap spots or D-Pad + A before 2 bottles run dry!');
    this.controls.setButtonLabels('SCRUB', '');
    this.controls.setShowB(false);
    this.controls.show();

    this.showerTimer = 15;
    this.spotsRemaining = 10;

    this.showerContainer = this.add.container(0, 0).setDepth(780);
    const dim = this.add.rectangle(320, 180, 640, 360, 0x0f172a, 0.72);
    const panel = this.add.rectangle(320, 174, 340, 224, 0x3b2820).setStrokeStyle(3, 0xf4d58d);

    const title = this.add
      .text(320, 82, 'SHACK SHOWER PANIC! (15s)', {
        fontFamily: 'Courier New, monospace',
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#fde047'
      })
      .setOrigin(0.5);

    this.showerContainer.add([dim, panel, title]);
    this.showerContainer.add(this.add.image(208, 120, 'keepsake_water_bottles').setDisplaySize(28, 28));

    const meterBg = this.add.rectangle(340, 120, 180, 16, 0x1e293b).setStrokeStyle(2, 0x93c5fd);
    this.waterMeterFill = this.add.rectangle(252, 120, 176, 10, 0x38bdf8).setOrigin(0, 0.5);
    this.waterText = this.add
      .text(442, 120, '2.0 BTL', {
        fontFamily: 'Courier New, monospace',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#bae6fd'
      })
      .setOrigin(0, 0.5);

    const sandySprite = this.add
      .sprite(320, 204, this.playerSheetKey, getIdleFrame('down'))
      .setDisplaySize(84, 112);
    this.showerContainer.add([meterBg, this.waterMeterFill, this.waterText, sandySprite]);

    this.sandSpots = [];
    for (let i = 0; i < 10; i++) {
      const sx = 320 + Phaser.Math.Between(-36, 36);
      const sy = 204 + Phaser.Math.Between(-42, 42);
      const spot = this.add.image(sx, sy, 'sand_spot').setDisplaySize(24, 24).setInteractive({ useHandCursor: true });
      spot.on('pointerdown', () => this.scrubSpot(spot));
      spot.on('pointerover', (pointer: Phaser.Input.Pointer) => {
        if (pointer.isDown) this.scrubSpot(spot);
      });
      this.sandSpots.push(spot);
      this.showerContainer.add(spot);
    }

    this.spongeCursor = this.add.rectangle(320, 204, 28, 28, 0xfef08a, 0.35).setStrokeStyle(2, 0xfde047);
    this.showerContainer.add(this.spongeCursor);
  }

  private scrubSpot(spot: Phaser.GameObjects.Image): void {
    if (!spot.visible || this.beat !== 'shower_game') return;
    spot.setVisible(false);
    this.spotsRemaining--;
    SoundFX.splash();

    const pop = this.add
      .text(spot.x, spot.y, '*wash!*', {
        fontFamily: 'Courier New, monospace',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#7dd3fc'
      })
      .setOrigin(0.5)
      .setDepth(800);
    this.tweens.add({ targets: pop, y: spot.y - 20, alpha: 0, duration: 400, onComplete: () => pop.destroy() });

    if (this.spotsRemaining <= 0) {
      this.finishChapter(true);
    }
  }

  private finishChapter(allClean: boolean): void {
    this.beat = 'outro';
    this.controls.hide();
    this.dialogue.hideBanter();

    this.dialogue.showSequence(CH3_DEBRIEF, () => {
      this.scene.start('PhotoRevealScene', {
        chapterId: 'ch3',
        usedAltEnding: !allClean,
        summaryStat: allClean
          ? 'Shack Shower: 100% Sand-Free!'
          : `Sand Left: ${this.spotsRemaining} spots (Free Exfoliation!)`
      });
    });
  }

  public update(_time: number, deltaMs: number): void {
    const dt = deltaMs / 1000;
    this.debugOverlay.updatePlayerPos(this.player.x, this.player.y);

    if (this.beat === 'beach_trek' || this.beat === 'beach_water') {
      const vec = this.controls.getVector();
      const speed = 135;

      if (!this.isFlexing) {
        const next = moveWithinZones(
          this.player.x,
          this.player.y,
          vec.x * speed * dt,
          vec.y * speed * dt,
          BEACH_WALKABLES
        );
        this.player.setPosition(next.x, next.y);
        this.playerDir = updateCharacterWalkState(this.player, this.playerSheetKey, vec.x, vec.y, this.playerDir);
      }

      // GF trails along dry trail & stops safely on dry sand (never past ankle-deep x=284!)
      const gfTargetX = Phaser.Math.Clamp(this.player.x - 42, 46, 282);
      const gfTargetY = Phaser.Math.Clamp(this.player.y - 14, 72, 245);
      const dxGf = gfTargetX - this.gf.x;
      const dyGf = gfTargetY - this.gf.y;
      const distGf = Math.hypot(dxGf, dyGf);
      if (distGf > 20) {
        const vx = (dxGf / distGf) * 90;
        const vy = (dyGf / distGf) * 90;
        this.gf.x += vx * dt;
        this.gf.y += vy * dt;
        this.gfDir = updateCharacterWalkState(this.gf, 'gf_walk', vx, vy, this.gfDir);
      } else {
        this.gfDir = updateCharacterWalkState(this.gf, 'gf_walk', 0, 0, 'right');
      }

      if (this.beat === 'beach_trek') {
        const curStop = TREK_STOP_TRIGGERS[this.trekStopIdx];
        if (curStop) {
          const d = Phaser.Math.Distance.Between(this.player.x, this.player.y, curStop.x, curStop.y);
          if (d <= curStop.radius) {
            this.triggerNextTrekStop();
          }
        }
      } else if (this.beat === 'beach_water') {
        const distSurf = Phaser.Math.Distance.Between(
          this.player.x,
          this.player.y,
          SHORELINE_SURF_TRIGGER.x,
          SHORELINE_SURF_TRIGGER.y
        );
        const nearSurf = distSurf <= SHORELINE_SURF_TRIGGER.radius + 26 || this.player.x >= 295;
        if (this.controls.consumeJustPressedA()) {
          if (nearSurf) {
            this.playBeachFlexEffect();
          } else {
            this.objectiveText.setText('Walk into the glowing shallow surf (Right) to FLEX!');
          }
        }
        if (this.controls.consumeJustPressedB()) {
          this.toggleHerPov();
        }
      }
      return;
    }

    if (this.beat === 'shower_game') {
      this.showerTimer = Math.max(0, this.showerTimer - dt);
      const ratio = this.showerTimer / 15;
      this.waterMeterFill.width = 176 * ratio;
      this.waterText.setText(`${(ratio * 2).toFixed(1)} BTL`);

      if (!this.firedHalfWaterBanter && ratio <= 0.5) {
        this.firedHalfWaterBanter = true;
        this.dialogue.showBanter(CH3_SHOWER_BANTER.halfWater, 2600);
      } else if (!this.firedLowWaterBanter && ratio <= 0.25) {
        this.firedLowWaterBanter = true;
        this.dialogue.showBanter(CH3_SHOWER_BANTER.lowWater, 2600);
      }

      const vec = this.controls.getVector();
      this.spongeCursor.x = Phaser.Math.Clamp(this.spongeCursor.x + vec.x * 165 * dt, 265, 375);
      this.spongeCursor.y = Phaser.Math.Clamp(this.spongeCursor.y + vec.y * 165 * dt, 152, 260);

      if (this.controls.consumeJustPressedA() || this.controls.isADown()) {
        for (const spot of this.sandSpots) {
          if (
            spot.visible &&
            Phaser.Math.Distance.Between(this.spongeCursor.x, this.spongeCursor.y, spot.x, spot.y) < 28
          ) {
            this.scrubSpot(spot);
          }
        }
      }

      if (this.showerTimer <= 0 && this.beat === 'shower_game') {
        this.finishChapter(false);
      }
    }
  }
}
