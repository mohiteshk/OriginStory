import Phaser from 'phaser';
import { DialogueSystem } from '../ui/DialogueSystem';
import { createChapterHeader } from '../ui/ChapterHeader';
import { SoundFX } from '../audio/SoundFX';
import { CH2_BANTER, CH2_DEBRIEF, CH2_SETUP } from '../data/dialogues';
import { SPEAKER_GF, SPEAKER_ME } from '../data/characters';
import {
  areAnyBodiesMoving,
  isStrikerOverlappingCoin,
  stepCarromPhysics,
  type CarromBoardBounds,
  type CarromBody
} from '../game/carromPhysics';
import { ActivityGuard } from '../game/activityGuard';
import { tryUnlockAchievement } from '../ui/AchievementToast';
import { SaveManager } from '../state/SaveManager';

const COINS_PER_SIDE = 5;
const MAX_ROUNDS = 8;

type ActivePlayer = 'me' | 'gf';
type MatchPhase = 'dialogue' | 'aim' | 'ai_thinking' | 'shot' | 'finished';

interface PieceVisual {
  body: CarromBody;
  sprite: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Ellipse;
  baseDisplaySize: number;
}

const DRUNK_ME_PORTRAITS = ['me_happy', 'me_dizzy', 'me_drunk_mid', 'me_drunk_max'];
const DRUNK_GF_PORTRAITS = ['gf_smirk', 'gf_tipsy', 'gf_drunk_mid', 'gf_drunk_max'];
const DRUNK_LABELS = ['Sober', 'Tipsy', 'Buzzed', 'Wasted!'];

export class Chapter2CarromScene extends Phaser.Scene {
  private dialogue!: DialogueSystem;
  private setHeaderStatus!: (s: string) => void;

  // Board geometry (aligned to 512x512 carrom_board.png scaled to 268x268)
  private readonly bx = 320;
  private readonly by = 166;
  private readonly boardSize = 268;
  private readonly baselineDy = 75.4;
  private readonly baselineHalfW = 72;
  private readonly coinRadius = 7.4;
  private readonly strikerRadius = 9.8;
  private boardBounds!: CarromBoardBounds;

  private bodies: CarromBody[] = [];
  private visuals: Map<string, PieceVisual> = new Map();
  private strikerBody!: CarromBody;
  private aimGraphics!: Phaser.GameObjects.Graphics;

  // Turn & match state
  private phase: MatchPhase = 'dialogue';
  private activePlayer: ActivePlayer = 'me';
  private autoPlayHer = false;
  private round = 1;

  private myScore = 0;
  private gfScore = 0;
  private queenBonusPending = false;
  private queenOwner: ActivePlayer | null = null;
  private queenCoverPending: {
    owner: ActivePlayer;
    justPocketedThisShot: boolean;
    coveredThisShot: boolean;
  } | null = null;
  private myDrunkLevel = 0;
  private herDrunkLevel = 0;

  private pocketedOwnThisShot = 0;
  private scratchedThisShot = false;
  private firedLateBanter = false;

  // Aim & power state
  private strikerSliderNorm = 0; // -1..1 along baseline
  private strikerOverlapBlocked = false;
  private aimAngle = -Math.PI / 2;
  private isCharging = false;
  private chargePhase = 0; // oscillates 0..1..0
  private chargeDir = 1;
  private chargePower = 0.6;
  private isBoardDragging = false;

  // Input states (buttons + keyboard)
  private slideDirInput = 0;
  private rotateDirInput = 0;
  private keyLeftDown = false;
  private keyRightDown = false;
  private keyADown = false;
  private keyDDown = false;
  private spaceCharging = false;
  private lastClackAt = 0;
  private activityGuard!: ActivityGuard;

  // UI elements
  private myPortrait!: Phaser.GameObjects.Image;
  private myCardBorder!: Phaser.GameObjects.Rectangle;
  private myTurnTag!: Phaser.GameObjects.Text;
  private myCoinsText!: Phaser.GameObjects.Text;
  private myBeerIcons: Phaser.GameObjects.Image[] = [];
  private myDrunkText!: Phaser.GameObjects.Text;

  private gfPortrait!: Phaser.GameObjects.Image;
  private gfCardBorder!: Phaser.GameObjects.Rectangle;
  private gfTurnTag!: Phaser.GameObjects.Text;
  private gfCoinsText!: Phaser.GameObjects.Text;
  private gfBeerIcons: Phaser.GameObjects.Image[] = [];
  private gfDrunkText!: Phaser.GameObjects.Text;

  private scoreBoardText!: Phaser.GameObjects.Text;
  private turnBanner!: Phaser.GameObjects.Text;
  private hintBanner!: Phaser.GameObjects.Text;
  private autoToggleText!: Phaser.GameObjects.Text;
  private cheersBtnBg!: Phaser.GameObjects.Rectangle;

  private sliderTrackX = 320;
  private sliderTrackY = 332;
  private sliderTrackW = 148;
  private sliderKnob!: Phaser.GameObjects.Arc;
  private powerBarFill!: Phaser.GameObjects.Rectangle;
  private powerPctText!: Phaser.GameObjects.Text;
  private strikeBtnBg!: Phaser.GameObjects.Rectangle;
  private strikeBtnLabel!: Phaser.GameObjects.Text;

  constructor() {
    super({ key: 'Chapter2CarromScene' });
  }

  public create(): void {
    this.phase = 'dialogue';
    this.activePlayer = 'me';
    this.autoPlayHer = false;
    this.round = 1;
    this.myScore = 0;
    this.gfScore = 0;
    this.queenBonusPending = false;
    this.queenOwner = null;
    this.queenCoverPending = null;
    this.myDrunkLevel = 0;
    this.herDrunkLevel = 0;
    this.pocketedOwnThisShot = 0;
    this.scratchedThisShot = false;
    this.firedLateBanter = false;
    this.strikerSliderNorm = 0;
    this.strikerOverlapBlocked = false;
    this.aimAngle = -Math.PI / 2;
    this.isCharging = false;
    this.chargePhase = 0;
    this.chargeDir = 1;
    this.chargePower = 0.6;
    this.isBoardDragging = false;
    this.slideDirInput = 0;
    this.rotateDirInput = 0;
    this.keyLeftDown = false;
    this.keyRightDown = false;
    this.keyADown = false;
    this.keyDDown = false;
    this.spaceCharging = false;
    this.bodies = [];
    this.visuals = new Map();
    this.myBeerIcons = [];
    this.gfBeerIcons = [];

    this.drawBackdropAndBoard();
    this.aimGraphics = this.add.graphics().setDepth(45);
    this.createPieces();

    const header = createChapterHeader(this, 'CH.2: THE CARROM SHARK');
    this.setHeaderStatus = header.setStatus;

    this.createSidePanelsAndControls();
    this.setupKeyboardControls();
    this.setupBoardPointerDrag();

    this.dialogue = new DialogueSystem(this);
    this.activityGuard = new ActivityGuard(
      [
        { speaker: 'gf', expr: 'smirk', text: 'Any day now, Carrom Grandmaster!' },
        { speaker: 'gf', expr: 'tipsy', text: 'Did the beer freeze your aiming hand?' }
      ],
      6500,
      7000
    );
    this.refreshHud();
    this.cameras.main.fadeIn(250, 26, 26, 46);

    this.dialogue.showSequence(CH2_SETUP, () => {
      this.startTurn('me');
    });
  }

  private drawBackdropAndBoard(): void {
    // Warm homestay table surface
    this.add.rectangle(320, 180, 640, 360, 0x26150c);
    const g = this.add.graphics();
    g.fillStyle(0x341d10, 1);
    for (let x = 0; x < 640; x += 64) {
      g.fillRect(x, 0, 58, 360);
    }

    // Drop shadow behind board
    this.add.rectangle(this.bx + 4, this.by + 5, this.boardSize, this.boardSize, 0x000000, 0.45).setDepth(5);

    if (this.textures.exists('carrom_board')) {
      this.add.image(this.bx, this.by, 'carrom_board').setDisplaySize(this.boardSize, this.boardSize).setDepth(10);
    } else {
      this.add.rectangle(this.bx, this.by, this.boardSize, this.boardSize, 0x5c2e14).setDepth(10);
      this.add.rectangle(this.bx, this.by, 218, 218, 0xf3ddb1).setDepth(11);
    }

    const half = this.boardSize / 2;
    const innerHalf = half * 0.81;
    const pocketOffset = half * 0.715;
    const pocketRadius = this.boardSize * 0.045;

    this.boardBounds = {
      cx: this.bx,
      cy: this.by,
      innerHalf,
      pocketRadius,
      pockets: [
        { x: this.bx - pocketOffset, y: this.by - pocketOffset },
        { x: this.bx + pocketOffset, y: this.by - pocketOffset },
        { x: this.bx - pocketOffset, y: this.by + pocketOffset },
        { x: this.bx + pocketOffset, y: this.by + pocketOffset }
      ]
    };
  }

  private createPieces(): void {
    // 5 White + 5 Black + 1 Queen in a crisp non-overlapping hexagonal Carrom rack
    const ring1Dist = 16.6;
    const ring2Dist = 31.8;
    const rack: Array<{ dx: number; dy: number; kind: 'white' | 'black' | 'queen' }> = [
      { dx: 0, dy: 0, kind: 'queen' }
    ];

    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i - Math.PI / 2;
      rack.push({
        dx: Math.cos(a) * ring1Dist,
        dy: Math.sin(a) * ring1Dist,
        kind: i % 2 === 0 ? 'white' : 'black'
      });
    }

    const outerAngles = [-Math.PI / 2, 0, Math.PI / 2, Math.PI];
    outerAngles.forEach((a, idx) => {
      rack.push({
        dx: Math.cos(a) * ring2Dist,
        dy: Math.sin(a) * ring2Dist,
        kind: idx % 2 === 0 ? 'white' : 'black'
      });
    });

    rack.forEach((item, idx) => {
      const body: CarromBody = {
        id: `coin_${idx}`,
        kind: item.kind,
        x: this.bx + item.dx,
        y: this.by + item.dy,
        vx: 0,
        vy: 0,
        radius: this.coinRadius,
        mass: 1.0,
        pocketed: false,
        pocketing: false
      };
      this.bodies.push(body);
      const tex =
        item.kind === 'queen' ? 'coin_queen' : item.kind === 'white' ? 'coin_white' : 'coin_black';
      this.registerPieceVisual(body, tex, 16.4, 46);
    });

    // Striker
    this.strikerBody = {
      id: 'striker',
      kind: 'striker',
      x: this.bx,
      y: this.by + this.baselineDy,
      vx: 0,
      vy: 0,
      radius: this.strikerRadius,
      mass: 1.6,
      pocketed: false,
      pocketing: false
    };
    this.bodies.push(this.strikerBody);
    const strikerTex = this.textures.exists('striker') ? 'striker' : 'carrom_striker';
    this.registerPieceVisual(this.strikerBody, strikerTex, 21.0, 50);
  }

  private registerPieceVisual(body: CarromBody, tex: string, displaySize: number, depth: number): void {
    const shadow = this.add
      .ellipse(body.x + 1.5, body.y + 2, displaySize * 0.88, displaySize * 0.72, 0x000000, 0.32)
      .setDepth(depth - 1);
    const sprite = this.add.image(body.x, body.y, tex).setDisplaySize(displaySize, displaySize).setDepth(depth);
    this.visuals.set(body.id, { body, sprite, shadow, baseDisplaySize: displaySize });
  }

  private createSidePanelsAndControls(): void {
    const beerKey = this.textures.exists('beer_mug') ? 'beer_mug' : 'beer_mug';

    // === LEFT PANEL: P1 (ME) + SCOREBOARD + CHEERS / AUTO TOGGLE ===
    this.myCardBorder = this.add.rectangle(92, 92, 164, 114, 0x1a1a2e, 0.92).setStrokeStyle(2, 0x3b82f6).setDepth(80);
    this.add.rectangle(46, 80, 56, 56, 0x3b2820).setStrokeStyle(2, 0xc89f68).setDepth(81);
    this.myPortrait = this.add.image(46, 80, 'me_happy').setDisplaySize(52, 52).setDepth(82);

    this.myTurnTag = this.add
      .text(122, 52, `${SPEAKER_ME.toUpperCase()} (WHITE)`, {
        fontFamily: 'Courier New, monospace',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#93c5fd'
      })
      .setOrigin(0.5)
      .setDepth(82);

    this.myCoinsText = this.add
      .text(122, 72, 'Coins: 5/5\nPts: 0', {
        fontFamily: 'Courier New, monospace',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#fff6e5',
        align: 'center'
      })
      .setOrigin(0.5)
      .setDepth(82);

    this.myDrunkText = this.add
      .text(122, 102, 'Sober', {
        fontFamily: 'Courier New, monospace',
        fontSize: '9px',
        fontStyle: 'bold',
        color: '#a7f3d0'
      })
      .setOrigin(0.5)
      .setDepth(82);

    for (let i = 0; i < 3; i++) {
      const mug = this.add
        .image(34 + i * 24, 128, beerKey)
        .setDisplaySize(18, 20)
        .setAlpha(0.2)
        .setDepth(82);
      this.myBeerIcons.push(mug);
    }

    // Score & Round Summary Box
    this.add.rectangle(92, 188, 164, 62, 0x1a1a2e, 0.9).setStrokeStyle(2, 0xf4d58d).setDepth(80);
    this.scoreBoardText = this.add
      .text(92, 188, '', {
        fontFamily: 'Courier New, monospace',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#fff6e5',
        align: 'center',
        lineSpacing: 3
      })
      .setOrigin(0.5)
      .setDepth(82);

    // Cheers! Drink Beer button
    this.cheersBtnBg = this.add
      .rectangle(92, 246, 164, 34, 0x451a03, 0.95)
      .setStrokeStyle(2, 0xfbbf24)
      .setDepth(80)
      .setInteractive({ useHandCursor: true });
    this.add.image(28, 246, beerKey).setDisplaySize(20, 22).setDepth(82);
    this.add
      .text(102, 246, 'CHEERS! DRINK BEER', {
        fontFamily: 'Courier New, monospace',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#fde047'
      })
      .setOrigin(0.5)
      .setDepth(82);
    this.cheersBtnBg.on('pointerdown', () => {
      if (this.phase === 'aim') {
        this.cheersDrinkBeer(true);
      }
    });

    // Auto-play Her Turn toggle
    const autoBg = this.add
      .rectangle(92, 288, 164, 28, 0x1e293b, 0.95)
      .setStrokeStyle(2, 0x94a3b8)
      .setDepth(80)
      .setInteractive({ useHandCursor: true });
    this.autoToggleText = this.add
      .text(92, 288, 'Auto-play Her Turn: OFF', {
        fontFamily: 'Courier New, monospace',
        fontSize: '9px',
        fontStyle: 'bold',
        color: '#cbd5e1'
      })
      .setOrigin(0.5)
      .setDepth(82);
    autoBg.on('pointerdown', () => {
      SoundFX.tap();
      this.autoPlayHer = !this.autoPlayHer;
      this.autoToggleText.setText(`Auto-play Her Turn: ${this.autoPlayHer ? 'ON' : 'OFF'}`);
      this.autoToggleText.setColor(this.autoPlayHer ? '#fde047' : '#cbd5e1');
      if (this.autoPlayHer && this.activePlayer === 'gf' && this.phase === 'aim') {
        this.beginAiShotForHer();
      }
    });

    this.add
      .text(92, 330, 'A/D: Slide Striker\n◄/►: Aim | Space: Shoot', {
        fontFamily: 'Courier New, monospace',
        fontSize: '9px',
        color: '#cbd5e1',
        align: 'center',
        lineSpacing: 3
      })
      .setOrigin(0.5)
      .setDepth(82);

    // === RIGHT PANEL: P2 (HER) + CONTROL 2 (AIM ROTATE + POWER + STRIKE) ===
    this.gfCardBorder = this.add.rectangle(548, 92, 164, 114, 0x1a1a2e, 0.92).setStrokeStyle(2, 0xf43f5e).setDepth(80);
    this.add.rectangle(502, 80, 56, 56, 0x3b2820).setStrokeStyle(2, 0xc89f68).setDepth(81);
    this.gfPortrait = this.add.image(502, 80, 'gf_smirk').setDisplaySize(52, 52).setDepth(82);

    this.gfTurnTag = this.add
      .text(578, 52, `${SPEAKER_GF.toUpperCase()} (BLACK)`, {
        fontFamily: 'Courier New, monospace',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#fda4af'
      })
      .setOrigin(0.5)
      .setDepth(82);

    this.gfCoinsText = this.add
      .text(578, 72, 'Coins: 5/5\nPts: 0', {
        fontFamily: 'Courier New, monospace',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#fff6e5',
        align: 'center'
      })
      .setOrigin(0.5)
      .setDepth(82);

    this.gfDrunkText = this.add
      .text(578, 102, 'Sober', {
        fontFamily: 'Courier New, monospace',
        fontSize: '9px',
        fontStyle: 'bold',
        color: '#a7f3d0'
      })
      .setOrigin(0.5)
      .setDepth(82);

    for (let i = 0; i < 3; i++) {
      const mug = this.add
        .image(490 + i * 24, 128, beerKey)
        .setDisplaySize(18, 20)
        .setAlpha(0.2)
        .setDepth(82);
      this.gfBeerIcons.push(mug);
    }

    // Control 2A: Aim Rotate Buttons
    this.add.rectangle(548, 188, 164, 58, 0x1a1a2e, 0.92).setStrokeStyle(2, 0xc89f68).setDepth(80);
    this.add
      .text(548, 168, 'AIM DIRECTION', {
        fontFamily: 'Courier New, monospace',
        fontSize: '9px',
        fontStyle: 'bold',
        color: '#f4d58d'
      })
      .setOrigin(0.5)
      .setDepth(82);

    this.makeHoldButton(506, 194, 72, 28, '↺ LEFT', 0x334155, 0x93c5fd, () => {
      this.rotateDirInput = -1;
    }, () => {
      if (this.rotateDirInput === -1) this.rotateDirInput = 0;
    });

    this.makeHoldButton(590, 194, 72, 28, 'RIGHT ↻', 0x334155, 0x93c5fd, () => {
      this.rotateDirInput = 1;
    }, () => {
      if (this.rotateDirInput === 1) this.rotateDirInput = 0;
    });

    // Control 2B: Power Meter + Hold-to-Charge / Release STRIKE
    this.add.rectangle(548, 286, 164, 118, 0x1a1a2e, 0.92).setStrokeStyle(2, 0xe84a5f).setDepth(80);
    this.add
      .text(548, 238, 'STRIKE POWER', {
        fontFamily: 'Courier New, monospace',
        fontSize: '9px',
        fontStyle: 'bold',
        color: '#f4d58d'
      })
      .setOrigin(0.5)
      .setDepth(82);

    this.add.rectangle(548, 256, 144, 14, 0x0f172a).setStrokeStyle(1, 0x64748b).setDepth(81);
    this.powerBarFill = this.add.rectangle(478, 256, 84, 10, 0x22c55e).setOrigin(0, 0.5).setDepth(82);
    this.powerPctText = this.add
      .text(548, 273, 'HOLD TO CHARGE', {
        fontFamily: 'Courier New, monospace',
        fontSize: '9px',
        fontStyle: 'bold',
        color: '#fde047'
      })
      .setOrigin(0.5)
      .setDepth(82);

    this.strikeBtnBg = this.add
      .rectangle(548, 314, 144, 44, 0xe84a5f, 0.95)
      .setStrokeStyle(3, 0xfff6e5)
      .setDepth(82)
      .setInteractive({ useHandCursor: true });
    this.strikeBtnLabel = this.add
      .text(548, 314, 'HOLD TO STRIKE!', {
        fontFamily: 'Courier New, monospace',
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#fff6e5'
      })
      .setOrigin(0.5)
      .setDepth(83);

    this.strikeBtnBg.on('pointerdown', () => {
      this.beginChargeStrike();
    });
    this.strikeBtnBg.on('pointerup', () => {
      this.releaseChargeStrike();
    });
    this.strikeBtnBg.on('pointerout', () => {
      if (this.isCharging && !this.spaceCharging) {
        this.releaseChargeStrike();
      }
    });

    // === BOTTOM CENTER: CONTROL 1 — STRIKER BASELINE SLIDER + < > NUDGE ===
    this.add.rectangle(320, 332, 266, 44, 0x1a1a2e, 0.94).setStrokeStyle(2, 0xf4d58d).setDepth(80);
    this.add
      .text(320, 317, 'MOVE STRIKER ON BASELINE', {
        fontFamily: 'Courier New, monospace',
        fontSize: '9px',
        fontStyle: 'bold',
        color: '#f4d58d'
      })
      .setOrigin(0.5)
      .setDepth(82);

    this.makeHoldButton(212, 335, 34, 24, '<', 0x3b2820, 0xf4d58d, () => {
      this.slideDirInput = -1;
    }, () => {
      if (this.slideDirInput === -1) this.slideDirInput = 0;
    });

    this.makeHoldButton(428, 335, 34, 24, '>', 0x3b2820, 0xf4d58d, () => {
      this.slideDirInput = 1;
    }, () => {
      if (this.slideDirInput === 1) this.slideDirInput = 0;
    });

    const track = this.add
      .rectangle(this.sliderTrackX, this.sliderTrackY + 3, this.sliderTrackW, 8, 0x334155)
      .setStrokeStyle(1, 0xc89f68)
      .setDepth(82)
      .setInteractive({ useHandCursor: true });
    this.sliderKnob = this.add
      .circle(this.sliderTrackX, this.sliderTrackY + 3, 9, 0xfde047)
      .setStrokeStyle(2, 0x5c3d2e)
      .setDepth(84);

    const setFromSliderPointer = (pointer: Phaser.Input.Pointer) => {
      if (this.phase !== 'aim') return;
      const wp = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
      const norm = Phaser.Math.Clamp((wp.x - this.sliderTrackX) / (this.sliderTrackW / 2), -1, 1);
      this.setStrikerPositionNorm(norm);
    };
    track.on('pointerdown', (p: Phaser.Input.Pointer) => setFromSliderPointer(p));
    track.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (p.isDown) setFromSliderPointer(p);
    });

    // Top Turn / Hint Banners
    this.turnBanner = this.add
      .text(320, 34, '', {
        fontFamily: 'Courier New, monospace',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#1a1a2e',
        backgroundColor: '#f4d58d',
        padding: { x: 8, y: 2 }
      })
      .setOrigin(0.5)
      .setDepth(120);

    this.hintBanner = this.add
      .text(320, 300, '', {
        fontFamily: 'Courier New, monospace',
        fontSize: '9px',
        fontStyle: 'bold',
        color: '#fde047',
        backgroundColor: '#1a1a2edd',
        padding: { x: 6, y: 2 }
      })
      .setOrigin(0.5)
      .setDepth(120);
  }

  private makeHoldButton(
    x: number,
    y: number,
    w: number,
    h: number,
    label: string,
    fill: number,
    stroke: number,
    onDown: () => void,
    onUp: () => void
  ): void {
    const bg = this.add
      .rectangle(x, y, w, h, fill)
      .setStrokeStyle(2, stroke)
      .setDepth(82)
      .setInteractive({ useHandCursor: true });
    this.add
      .text(x, y, label, {
        fontFamily: 'Courier New, monospace',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#fff6e5'
      })
      .setOrigin(0.5)
      .setDepth(83);

    bg.on('pointerdown', () => {
      bg.setScale(0.95);
      onDown();
    });
    const release = () => {
      bg.setScale(1);
      onUp();
    };
    bg.on('pointerup', release);
    bg.on('pointerout', release);
  }

  private setupKeyboardControls(): void {
    const kb = this.input.keyboard;
    if (!kb) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (this.dialogue.isActive() || this.phase !== 'aim') return;
      if (e.code === 'KeyA') this.keyADown = true;
      else if (e.code === 'KeyD') this.keyDDown = true;
      else if (e.code === 'ArrowLeft') this.keyLeftDown = true;
      else if (e.code === 'ArrowRight') this.keyRightDown = true;
      else if (e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        this.spaceCharging = true;
        this.beginChargeStrike();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'KeyA') this.keyADown = false;
      else if (e.code === 'KeyD') this.keyDDown = false;
      else if (e.code === 'ArrowLeft') this.keyLeftDown = false;
      else if (e.code === 'ArrowRight') this.keyRightDown = false;
      else if (e.code === 'Space' && this.spaceCharging) {
        e.preventDefault();
        this.spaceCharging = false;
        this.releaseChargeStrike();
      }
    };

    kb.on('keydown', onKeyDown);
    kb.on('keyup', onKeyUp);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      kb.off('keydown', onKeyDown);
      kb.off('keyup', onKeyUp);
    });
  }

  private setupBoardPointerDrag(): void {
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (this.phase !== 'aim') return;
      const wp = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
      const half = this.boardSize / 2;
      if (Math.abs(wp.x - this.bx) <= half && Math.abs(wp.y - this.by) <= half) {
        this.isBoardDragging = true;
        this.updateAimFromPointer(wp.x, wp.y);
      }
    });

    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (!this.isBoardDragging || this.phase !== 'aim') return;
      const wp = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
      this.updateAimFromPointer(wp.x, wp.y);
    });

    this.input.on('pointerup', (pointer: Phaser.Input.Pointer) => {
      if (!this.isBoardDragging || this.phase !== 'aim') {
        this.isBoardDragging = false;
        return;
      }
      const wp = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
      const dist = Phaser.Math.Distance.Between(this.strikerBody.x, this.strikerBody.y, wp.x, wp.y);
      this.isBoardDragging = false;
      // Pull-back slingshot shoot if user dragged noticeably away from striker
      if (dist > 22 && !this.strikerOverlapBlocked) {
        const power = Phaser.Math.Clamp((dist - 16) / 95, 0.25, 1.0);
        this.fireActiveStriker(power);
      }
    });
  }

  private updateAimFromPointer(wx: number, wy: number): void {
    const dx = this.strikerBody.x - wx;
    const dy = this.strikerBody.y - wy;
    if (Math.hypot(dx, dy) > 10) {
      this.aimAngle = this.clampAimForActivePlayer(Math.atan2(dy, dx));
    }
  }

  private clampAimForActivePlayer(rawAngle: number): number {
    // Allow forward/angled shots primarily toward the center board, plus shallow back-cuts
    if (this.activePlayer === 'me') {
      // Bottom baseline: mostly upward (-PI to 0)
      let a = Phaser.Math.Angle.Wrap(rawAngle);
      if (a > 0.22 && a < Math.PI - 0.22) {
        a = a < Math.PI / 2 ? 0.22 : -Math.PI + 0.22;
      }
      return a;
    }
    // Top baseline: mostly downward (0 to PI)
    let a = Phaser.Math.Angle.Wrap(rawAngle);
    if (a < -0.22 && a > -Math.PI + 0.22) {
      a = a > -Math.PI / 2 ? -0.22 : Math.PI - 0.22;
    }
    return a;
  }

  private setStrikerPositionNorm(norm: number): void {
    this.strikerSliderNorm = Phaser.Math.Clamp(norm, -1, 1);
    const sx = this.bx + this.strikerSliderNorm * this.baselineHalfW;
    const sy = this.activePlayer === 'me' ? this.by + this.baselineDy : this.by - this.baselineDy;
    this.strikerBody.x = sx;
    this.strikerBody.y = sy;
    this.sliderKnob.setX(this.sliderTrackX + this.strikerSliderNorm * (this.sliderTrackW / 2));

    const coins = this.bodies.filter((b) => b.kind !== 'striker');
    this.strikerOverlapBlocked = isStrikerOverlappingCoin(sx, sy, this.strikerRadius, coins);

    const vis = this.visuals.get('striker');
    if (vis) {
      if (this.strikerOverlapBlocked) {
        vis.sprite.setTint(0xef4444);
        this.hintBanner.setText('OVERLAPPING COIN! Slide striker to a clear spot!').setColor('#fca5a5');
      } else {
        vis.sprite.clearTint();
        this.hintBanner.setText(
          this.queenCoverPending?.owner === this.activePlayer
            ? 'QUEEN PENDING! Sink your own coin on this shot to COVER it!'
            : this.activePlayer === 'me'
              ? 'YOUR TURN: Slide striker, aim, hold STRIKE!'
              : 'HER TURN: Slide striker, aim, hold STRIKE!'
        ).setColor(this.queenCoverPending?.owner === this.activePlayer ? '#fb7185' : '#fde047');
      }
    }
  }

  private startTurn(player: ActivePlayer): void {
    this.activePlayer = player;
    this.pocketedOwnThisShot = 0;
    this.scratchedThisShot = false;
    if (this.queenCoverPending && this.queenCoverPending.owner === player) {
      this.queenCoverPending.justPocketedThisShot = false;
      this.queenCoverPending.coveredThisShot = false;
    }
    this.isCharging = false;
    this.chargePhase = 0;
    this.chargeDir = 1;
    this.spaceCharging = false;

    // Reset striker onto active player's baseline
    this.strikerBody.pocketed = false;
    this.strikerBody.pocketing = false;
    this.strikerBody.pocketProgress = 0;
    this.strikerBody.vx = 0;
    this.strikerBody.vy = 0;
    const vis = this.visuals.get('striker');
    if (vis) {
      vis.sprite.setVisible(true).setAlpha(1).setRotation(0).setDisplaySize(vis.baseDisplaySize, vis.baseDisplaySize);
      vis.shadow.setVisible(true);
    }

    this.aimAngle = player === 'me' ? -Math.PI / 2 : Math.PI / 2;

    // Auto-find a clear spot near center if center of baseline is blocked
    const coins = this.bodies.filter((b) => b.kind !== 'striker');
    const sy = player === 'me' ? this.by + this.baselineDy : this.by - this.baselineDy;
    let bestNorm = 0;
    if (isStrikerOverlappingCoin(this.bx, sy, this.strikerRadius, coins)) {
      for (let step = 0.12; step <= 1.0; step += 0.12) {
        if (!isStrikerOverlappingCoin(this.bx + step * this.baselineHalfW, sy, this.strikerRadius, coins)) {
          bestNorm = step;
          break;
        }
        if (!isStrikerOverlappingCoin(this.bx - step * this.baselineHalfW, sy, this.strikerRadius, coins)) {
          bestNorm = -step;
          break;
        }
      }
    }
    this.setStrikerPositionNorm(bestNorm);

    this.phase = 'aim';
    this.activityGuard.reset(this.time.now);
    this.refreshHud();

    if (this.round >= 3 && !this.firedLateBanter) {
      this.firedLateBanter = true;
      this.dialogue.showBanter(CH2_BANTER.lateMatch, 3000);
    }

    if (player === 'gf' && this.autoPlayHer) {
      this.beginAiShotForHer();
    }
  }

  private beginAiShotForHer(): void {
    this.phase = 'ai_thinking';
    this.aimGraphics.clear();
    this.hintBanner.setText('HER TURN (AUTO): Lining up a surgical Carrom Shark shot...').setColor('#fda4af');
    this.refreshHud();

    const blackCoins = this.bodies.filter((b) => b.kind === 'black' && !b.pocketed && !b.pocketing);
    const queen = this.bodies.find((b) => b.kind === 'queen' && !b.pocketed && !b.pocketing);
    const mustCoverQueen = this.queenCoverPending?.owner === 'gf';
    const targets = mustCoverQueen
      ? blackCoins
      : blackCoins.length > 0
        ? (queen ? [...blackCoins, queen] : blackCoins)
        : queen
          ? [queen]
          : [];

    let bestAngle = Math.PI / 2;
    let bestNorm = 0;
    let bestScore = Infinity;

    const coins = this.bodies.filter((b) => b.kind !== 'striker');
    const sy = this.by - this.baselineDy;

    for (const target of targets) {
      for (const pocket of this.boardBounds.pockets) {
        const toPocketAngle = Math.atan2(pocket.y - target.y, pocket.x - target.x);
        const ghostX = target.x - Math.cos(toPocketAngle) * (this.coinRadius + this.strikerRadius - 1);
        const ghostY = target.y - Math.sin(toPocketAngle) * (this.coinRadius + this.strikerRadius - 1);

        // Pick a clear striker X on top baseline aligned nicely with ghost ball
        const idealNorm = Phaser.Math.Clamp((ghostX - this.bx) / this.baselineHalfW, -0.9, 0.9);
        const sx = this.bx + idealNorm * this.baselineHalfW;
        if (isStrikerOverlappingCoin(sx, sy, this.strikerRadius, coins)) continue;

        const shotAngle = Math.atan2(ghostY - sy, ghostX - sx);
        const cutAngle = Math.abs(Phaser.Math.Angle.Wrap(shotAngle - toPocketAngle));
        const dist = Math.hypot(ghostX - sx, ghostY - sy) + Math.hypot(pocket.x - target.x, pocket.y - target.y);
        const evalCost = cutAngle * 140 + dist * 0.4;
        if (evalCost < bestScore && cutAngle < 1.25) {
          bestScore = evalCost;
          bestAngle = shotAngle;
          bestNorm = idealNorm;
        }
      }
    }

    this.setStrikerPositionNorm(bestNorm);
    this.aimAngle = bestAngle;
    // Render her multi-body coin + pocket trajectory preview while she lines up!
    this.drawAimTrajectory(this.time.now, true);

    this.time.delayedCall(1100, () => {
      if (this.phase !== 'ai_thinking') return;
      this.fireActiveStriker(0.78);
    });
  }

  private beginChargeStrike(): void {
    if (this.phase !== 'aim' || this.strikerOverlapBlocked) {
      if (this.strikerOverlapBlocked) SoundFX.bump();
      return;
    }
    this.isCharging = true;
    this.chargePhase = 0.15;
    this.chargeDir = 1;
    this.strikeBtnBg.setFillStyle(0xfbbf24, 1);
    this.strikeBtnLabel.setText('RELEASE TO SHOOT!').setColor('#1a1a2e');
  }

  private releaseChargeStrike(): void {
    if (!this.isCharging || this.phase !== 'aim') return;
    this.isCharging = false;
    this.strikeBtnBg.setFillStyle(0xe84a5f, 0.95);
    this.strikeBtnLabel.setText('HOLD TO STRIKE!').setColor('#fff6e5');
    if (this.strikerOverlapBlocked) return;
    const power = Phaser.Math.Clamp(0.22 + this.chargePhase * 0.78, 0.22, 1.0);
    this.fireActiveStriker(power);
  }

  private getMySwayAngle(timeMs: number): number {
    if (this.activePlayer !== 'me' || this.myDrunkLevel === 0) return 0;
    const degAmp = [0, 4.5, 9.5, 16.0][this.myDrunkLevel] ?? 16;
    const speed = [0, 0.0032, 0.0046, 0.0062][this.myDrunkLevel] ?? 0.006;
    return Phaser.Math.DegToRad(degAmp) * Math.sin(timeMs * speed);
  }

  private fireActiveStriker(powerNorm: number): void {
    let finalAngle = this.aimAngle;
    let finalPower = powerNorm;

    if (this.activePlayer === 'me') {
      // Progressive Asymmetric Drunk Mechanics: ONLY MY aim breaks!
      const sway = this.getMySwayAngle(this.time.now);
      const jitterDeg = [2, 6, 12, 20][this.myDrunkLevel] ?? 20;
      const powerJitter = [0.04, 0.1, 0.18, 0.26][this.myDrunkLevel] ?? 0.26;
      const randAngle = Phaser.Math.DegToRad((Math.random() * 2 - 1) * jitterDeg);
      const randPower = 1 + (Math.random() * 2 - 1) * powerJitter;
      finalAngle += sway + randAngle;
      finalPower = Phaser.Math.Clamp(powerNorm * randPower, 0.2, 1.08);
    } else {
      // Her Turn: laser-focused Carrom Shark regardless of beer count!
      finalAngle += Phaser.Math.DegToRad((Math.random() * 2 - 1) * 0.6);
    }

    const launchSpeed = 240 + finalPower * 380;
    this.strikerBody.vx = Math.cos(finalAngle) * launchSpeed;
    this.strikerBody.vy = Math.sin(finalAngle) * launchSpeed;

    this.phase = 'shot';
    this.pocketedOwnThisShot = 0;
    this.scratchedThisShot = false;
    this.aimGraphics.clear();
    SoundFX.clack();
    this.hintBanner.setText('Striker away!').setColor('#93c5fd');
  }

  private cheersDrinkBeer(fromButton: boolean): void {
    if (this.myDrunkLevel >= 3 && this.herDrunkLevel >= 3) {
      if (fromButton) {
        SoundFX.tap();
        this.hintBanner.setText('Max tipsy reached! Focus on the board!').setColor('#fca5a5');
      }
      return;
    }

    this.myDrunkLevel = Math.min(3, this.myDrunkLevel + 1);
    this.herDrunkLevel = Math.min(3, this.herDrunkLevel + 1);
    if (fromButton) {
      SoundFX.sip();
      this.hintBanner.setText('*Cheers!* Both drank! Why is ONLY my aim swaying?!').setColor('#fde047');
      if (this.myDrunkLevel >= 3) {
        this.dialogue.showBanter(CH2_BANTER.beerSipHeavy, 2600);
      } else if (this.herDrunkLevel === 1) {
        this.dialogue.showBanter(CH2_BANTER.gfTipsy, 2400);
      } else if (this.herDrunkLevel === 2) {
        this.dialogue.showBanter(CH2_BANTER.gfDrunkMid, 2400);
      } else {
        this.dialogue.showBanter(CH2_BANTER.beerSip, 2400);
      }
    }
    this.refreshHud();
  }

  private refreshHud(): void {
    const whiteLeft = this.bodies.filter((b) => b.kind === 'white' && !b.pocketed && !b.pocketing).length;
    const blackLeft = this.bodies.filter((b) => b.kind === 'black' && !b.pocketed && !b.pocketing).length;
    const queenLeft = this.bodies.some((b) => b.kind === 'queen' && !b.pocketed && !b.pocketing);

    const myPortKey = DRUNK_ME_PORTRAITS[this.myDrunkLevel] ?? 'me_happy';
    if (this.textures.exists(myPortKey)) {
      this.myPortrait.setTexture(myPortKey).setDisplaySize(52, 52);
    }

    // Her portrait flashes carrom_focused when it's her turn & aiming!
    let gfPortKey = DRUNK_GF_PORTRAITS[this.herDrunkLevel] ?? 'gf_smirk';
    if (this.activePlayer === 'gf' && (this.phase === 'aim' || this.phase === 'ai_thinking') && this.textures.exists('gf_carrom_focused')) {
      gfPortKey = 'gf_carrom_focused';
    }
    if (this.textures.exists(gfPortKey)) {
      this.gfPortrait.setTexture(gfPortKey).setDisplaySize(52, 52);
    }

    this.myCoinsText.setText(`White: ${COINS_PER_SIDE - whiteLeft}/${COINS_PER_SIDE}\nPts: ${this.myScore}`);
    this.gfCoinsText.setText(`Black: ${COINS_PER_SIDE - blackLeft}/${COINS_PER_SIDE}\nPts: ${this.gfScore}`);

    this.myDrunkText
      .setText(`Beer: ${DRUNK_LABELS[this.myDrunkLevel]}`)
      .setColor(this.myDrunkLevel >= 2 ? '#fca5a5' : this.myDrunkLevel === 1 ? '#fde047' : '#a7f3d0');
    this.gfDrunkText
      .setText(`Beer: ${DRUNK_LABELS[this.herDrunkLevel]}`)
      .setColor(this.herDrunkLevel >= 2 ? '#fda4af' : this.herDrunkLevel === 1 ? '#fde047' : '#a7f3d0');

    this.myBeerIcons.forEach((m, idx) => m.setAlpha(idx < this.myDrunkLevel ? 1 : 0.18));
    this.gfBeerIcons.forEach((m, idx) => m.setAlpha(idx < this.herDrunkLevel ? 1 : 0.18));

    this.myCardBorder.setStrokeStyle(this.activePlayer === 'me' ? 3 : 2, this.activePlayer === 'me' ? 0xfde047 : 0x3b82f6);
    this.gfCardBorder.setStrokeStyle(this.activePlayer === 'gf' ? 3 : 2, this.activePlayer === 'gf' ? 0xfde047 : 0xf43f5e);
    this.myTurnTag.setColor(this.activePlayer === 'me' ? '#fde047' : '#93c5fd');
    this.gfTurnTag.setColor(this.activePlayer === 'gf' ? '#fde047' : '#fda4af');

    this.turnBanner.setText(
      this.activePlayer === 'me' ? '▶ P1: MY TURN (WHITE) ◀' : '▶ P2: HER TURN (BLACK) ◀'
    );
    this.turnBanner.setBackgroundColor(this.activePlayer === 'me' ? '#93c5fd' : '#fda4af');

    const queenStatus = this.queenCoverPending
      ? `COVER (${this.queenCoverPending.owner === 'me' ? 'YOU' : 'HER'})`
      : this.queenOwner
        ? `CLAIMED (${this.queenOwner === 'me' ? 'YOU' : 'HER'})`
        : queenLeft
          ? 'ON BOARD'
          : 'CLAIMED';
    this.scoreBoardText.setText(
      `${SPEAKER_ME.toUpperCase()} ${this.myScore} - ${this.gfScore} ${SPEAKER_GF.toUpperCase()}\nROUND ${Math.min(this.round, MAX_ROUNDS)}/${MAX_ROUNDS}\nQUEEN: ${queenStatus}`
    );
    this.setHeaderStatus(
      `${SPEAKER_ME.toUpperCase()} ${this.myScore} - ${this.gfScore} ${SPEAKER_GF.toUpperCase()} | RND ${Math.min(this.round, MAX_ROUNDS)}/${MAX_ROUNDS}`
    );
  }

  private handlePocketedBody(body: CarromBody): void {
    if (body.kind === 'striker') {
      this.scratchedThisShot = true;
      if (this.activePlayer === 'me') tryUnlockAchievement(this, 'ch2_scratch_oops');
      SoundFX.bump();
      this.dialogue.showBanter(CH2_BANTER.scratch, 2200);
      this.spawnPocketText(body.pocketX ?? this.bx, body.pocketY ?? this.by, 'SCRATCH!', '#fca5a5');
      return;
    }

    SoundFX.pocket();
    const px = body.pocketX ?? this.bx;
    const py = body.pocketY ?? this.by;

    if (body.kind === 'queen') {
      this.queenCoverPending = {
        owner: this.activePlayer,
        justPocketedThisShot: true,
        coveredThisShot: this.pocketedOwnThisShot > 0
      };
      this.spawnPocketText(px, py, 'QUEEN! COVER IT!', '#fb7185');
      this.dialogue.showBanter(CH2_BANTER.queenPocket, 2300);
    } else if (body.kind === 'white') {
      this.myScore += 1;
      if (this.activePlayer === 'me') {
        this.pocketedOwnThisShot++;
        if (this.queenCoverPending?.owner === 'me') {
          this.queenCoverPending.coveredThisShot = true;
        }
      }
      this.spawnPocketText(px, py, '+1 WHITE', '#fde047');
    } else if (body.kind === 'black') {
      this.gfScore += 1;
      if (this.activePlayer === 'gf') {
        this.pocketedOwnThisShot++;
        if (this.queenCoverPending?.owner === 'gf') {
          this.queenCoverPending.coveredThisShot = true;
        }
      }
      this.spawnPocketText(px, py, '+1 BLACK', '#fda4af');
      if (this.activePlayer === 'gf') {
        this.dialogue.showBanter(
          this.herDrunkLevel >= 3 ? CH2_BANTER.gfDrunkMax : CH2_BANTER.aiPocket,
          2100
        );
      }
    }

    this.refreshHud();
  }

  private spawnPocketText(x: number, y: number, label: string, color: string): void {
    const pop = this.add
      .text(x, y - 8, label, {
        fontFamily: 'Courier New, monospace',
        fontSize: '10px',
        fontStyle: 'bold',
        color,
        stroke: '#1a1a2e',
        strokeThickness: 3
      })
      .setOrigin(0.5)
      .setDepth(140);
    this.tweens.add({
      targets: pop,
      y: y - 30,
      alpha: 0,
      duration: 750,
      onComplete: () => pop.destroy()
    });
  }

  private syncPieceVisuals(): void {
    for (const body of this.bodies) {
      const vis = this.visuals.get(body.id);
      if (!vis) continue;

      if (body.pocketed) {
        vis.sprite.setVisible(false);
        vis.shadow.setVisible(false);
        continue;
      }

      vis.sprite.setPosition(body.x, body.y);
      vis.shadow.setPosition(body.x + 1.5, body.y + 2);

      if (body.pocketing) {
        const p = body.pocketProgress ?? 0;
        const scale = Math.max(0.15, 1 - p * 0.85);
        vis.sprite.setDisplaySize(vis.baseDisplaySize * scale, vis.baseDisplaySize * scale);
        vis.sprite.setRotation(p * Math.PI * 2.5);
        vis.sprite.setAlpha(1 - p * 0.7);
        vis.shadow.setVisible(false);
      } else {
        vis.sprite.setDisplaySize(vis.baseDisplaySize, vis.baseDisplaySize);
        vis.sprite.setAlpha(1);
      }
    }
  }

  private drawAimTrajectory(timeMs: number, forceHerPreview = false): void {
    this.aimGraphics.clear();
    if (this.phase !== 'aim' && !(forceHerPreview && this.phase === 'ai_thinking')) return;

    const sway = this.getMySwayAngle(timeMs);
    const displayAngle = this.aimAngle + sway;
    const dx = Math.cos(displayAngle);
    const dy = Math.sin(displayAngle);

    if (this.activePlayer === 'gf') {
      // Her Turn ("Carrom Shark" skill showcase): show striker path -> ghost contact -> coin & pocket trajectory!
      const preview = this.traceCarromImpact(this.strikerBody.x, this.strikerBody.y, dx, dy);
      const lineCol = this.strikerOverlapBlocked ? 0xef4444 : 0xfb7185;

      this.aimGraphics.lineStyle(1.8, lineCol, 0.85);
      this.aimGraphics.beginPath();
      this.aimGraphics.moveTo(this.strikerBody.x, this.strikerBody.y);
      this.aimGraphics.lineTo(preview.hitX, preview.hitY);
      this.aimGraphics.strokePath();

      // Ghost striker ring at first contact
      this.aimGraphics.lineStyle(1.4, 0xfde047, 0.8);
      this.aimGraphics.strokeCircle(preview.hitX, preview.hitY, this.strikerRadius);

      if (preview.hitCoin) {
        const coin = preview.hitCoin;
        const cnx = coin.x - preview.hitX;
        const cny = coin.y - preview.hitY;
        const cLen = Math.hypot(cnx, cny) || 1;
        const cdx = cnx / cLen;
        const cdy = cny / cLen;

        // Trace impacted coin path (including 1 cushion bounce & pocket highlight)
        const coinTrace = this.traceCoinPath(coin.x, coin.y, cdx, cdy, coin.radius);
        const coinColor = coinTrace.pocketHit ? 0x22c55e : 0x38bdf8;

        for (let i = 0; i < coinTrace.points.length - 1; i++) {
          const p0 = coinTrace.points[i];
          const p1 = coinTrace.points[i + 1];
          this.aimGraphics.lineStyle(2.1, coinColor, i === 0 ? 0.92 : 0.65);
          this.aimGraphics.beginPath();
          this.aimGraphics.moveTo(p0.x, p0.y);
          this.aimGraphics.lineTo(p1.x, p1.y);
          this.aimGraphics.strokePath();
        }

        if (coinTrace.pocketHit) {
          this.aimGraphics.lineStyle(2.5, 0x22c55e, 0.95);
          this.aimGraphics.strokeCircle(coinTrace.pocketHit.x, coinTrace.pocketHit.y, this.boardBounds.pocketRadius + 3);
        }
      }
      return;
    }

    // My Turn: basic striker-only dotted line (sways with beer count!)
    const len = 84 + (this.isCharging ? this.chargePhase * 60 : 28);
    const col = this.strikerOverlapBlocked ? 0xef4444 : 0xfbbf24;

    for (let d = 16; d <= len; d += 11) {
      const px = this.strikerBody.x + dx * d;
      const py = this.strikerBody.y + dy * d;
      if (
        Math.abs(px - this.bx) > this.boardBounds.innerHalf ||
        Math.abs(py - this.by) > this.boardBounds.innerHalf
      ) {
        break;
      }
      const alpha = Math.max(0.25, 0.95 - (d / len) * 0.6);
      this.aimGraphics.fillStyle(col, alpha);
      this.aimGraphics.fillCircle(px, py, 2.3);
    }
  }

  private traceCarromImpact(
    sx: number,
    sy: number,
    dx: number,
    dy: number
  ): { hitX: number; hitY: number; hitCoin?: CarromBody } {
    const minX = this.bx - this.boardBounds.innerHalf + this.strikerRadius;
    const maxX = this.bx + this.boardBounds.innerHalf - this.strikerRadius;
    const minY = this.by - this.boardBounds.innerHalf + this.strikerRadius;
    const maxY = this.by + this.boardBounds.innerHalf - this.strikerRadius;

    let bestT = 280;
    if (dx < -1e-5) bestT = Math.min(bestT, (minX - sx) / dx);
    if (dx > 1e-5) bestT = Math.min(bestT, (maxX - sx) / dx);
    if (dy < -1e-5) bestT = Math.min(bestT, (minY - sy) / dy);
    if (dy > 1e-5) bestT = Math.min(bestT, (maxY - sy) / dy);

    let hitCoin: CarromBody | undefined;
    for (const c of this.bodies) {
      if (c.kind === 'striker' || c.pocketed || c.pocketing) continue;
      const rSum = this.strikerRadius + c.radius;
      const ocx = sx - c.x;
      const ocy = sy - c.y;
      const b = ocx * dx + ocy * dy;
      const cTerm = ocx * ocx + ocy * ocy - rSum * rSum;
      const disc = b * b - cTerm;
      if (disc >= 0) {
        const t = -b - Math.sqrt(disc);
        if (t > 0 && t < bestT) {
          bestT = t;
          hitCoin = c;
        }
      }
    }

    bestT = Math.max(0, bestT);
    return {
      hitX: sx + dx * bestT,
      hitY: sy + dy * bestT,
      hitCoin
    };
  }

  private traceCoinPath(
    cx: number,
    cy: number,
    dx: number,
    dy: number,
    radius: number
  ): { points: Array<{ x: number; y: number }>; pocketHit?: { x: number; y: number } } {
    const points: Array<{ x: number; y: number }> = [{ x: cx, y: cy }];
    let px = cx;
    let py = cy;
    let vx = dx;
    let vy = dy;
    let remaining = 220;

    for (let seg = 0; seg < 2 && remaining > 5; seg++) {
      // Check pocket capture along segment
      let pocketT = Infinity;
      let pocketHit: { x: number; y: number } | undefined;
      for (const p of this.boardBounds.pockets) {
        const ocx = px - p.x;
        const ocy = py - p.y;
        const b = ocx * vx + ocy * vy;
        const pr = this.boardBounds.pocketRadius + 1.5;
        const disc = b * b - (ocx * ocx + ocy * ocy - pr * pr);
        if (disc >= 0) {
          const t = -b - Math.sqrt(disc);
          if (t > 0 && t <= remaining && t < pocketT) {
            pocketT = t;
            pocketHit = p;
          }
        }
      }

      const minX = this.bx - this.boardBounds.innerHalf + radius;
      const maxX = this.bx + this.boardBounds.innerHalf - radius;
      const minY = this.by - this.boardBounds.innerHalf + radius;
      const maxY = this.by + this.boardBounds.innerHalf - radius;

      let wallT = remaining;
      let bounceX = false;
      let bounceY = false;
      if (vx < -1e-5 && (minX - px) / vx < wallT) {
        wallT = (minX - px) / vx;
        bounceX = true;
        bounceY = false;
      }
      if (vx > 1e-5 && (maxX - px) / vx < wallT) {
        wallT = (maxX - px) / vx;
        bounceX = true;
        bounceY = false;
      }
      if (vy < -1e-5 && (minY - py) / vy < wallT) {
        wallT = (minY - py) / vy;
        bounceX = false;
        bounceY = true;
      }
      if (vy > 1e-5 && (maxY - py) / vy < wallT) {
        wallT = (maxY - py) / vy;
        bounceX = false;
        bounceY = true;
      }

      if (pocketHit && pocketT <= wallT) {
        points.push({ x: pocketHit.x, y: pocketHit.y });
        return { points, pocketHit };
      }

      const stepT = Math.max(0, wallT);
      px += vx * stepT;
      py += vy * stepT;
      points.push({ x: px, y: py });
      remaining -= stepT;
      if (bounceX) vx = -vx;
      if (bounceY) vy = -vy;
      if (!bounceX && !bounceY) break;
    }

    return { points };
  }

  public update(time: number, deltaMs: number): void {
    const dt = deltaMs / 1000;

    // Camera drunk wobble ONLY during My Turn (aiming or mid-shot) when myDrunkLevel > 0!
    const applyDrunkCam =
      this.phase !== 'finished' &&
      this.phase !== 'dialogue' &&
      this.activePlayer === 'me' &&
      this.myDrunkLevel > 0;

    if (applyDrunkCam) {
      const intensity = this.myDrunkLevel * 0.0085;
      this.cameras.main.setRotation(Math.sin(time * 0.0028) * intensity);
      this.cameras.main.setScroll(
        Math.cos(time * 0.0036) * this.myDrunkLevel * 1.4,
        Math.sin(time * 0.0044) * this.myDrunkLevel * 1.1
      );
    } else {
      this.cameras.main.setRotation(0);
      this.cameras.main.setScroll(0, 0);
    }

    if (this.phase === 'aim') {
      // Striker baseline slide
      let slide = this.slideDirInput;
      if (this.keyADown) slide -= 1;
      if (this.keyDDown) slide += 1;
      if (slide !== 0) {
        this.activityGuard.markAction(time, 1);
        this.setStrikerPositionNorm(this.strikerSliderNorm + Phaser.Math.Clamp(slide, -1, 1) * 1.35 * dt);
      }

      // Aim angle rotate
      let rot = this.rotateDirInput;
      if (this.keyLeftDown) rot -= 1;
      if (this.keyRightDown) rot += 1;
      if (rot !== 0) {
        this.activityGuard.markAction(time, 1);
        this.aimAngle = this.clampAimForActivePlayer(this.aimAngle + Phaser.Math.Clamp(rot, -1, 1) * 1.75 * dt);
      }

      if (this.isCharging || this.isBoardDragging) {
        this.activityGuard.markAction(time, 1);
      } else if (this.activePlayer === 'me') {
        const quip = this.activityGuard.pollIdleQuip(time);
        if (quip) this.dialogue.showBanter(quip, 2200);
      }

      // Oscillating Power Meter when holding STRIKE
      if (this.isCharging) {
        this.chargePhase += this.chargeDir * 1.55 * dt;
        if (this.chargePhase >= 1) {
          this.chargePhase = 1;
          this.chargeDir = -1;
        } else if (this.chargePhase <= 0) {
          this.chargePhase = 0;
          this.chargeDir = 1;
        }
        this.powerBarFill.width = 140 * this.chargePhase;
        this.powerBarFill.setFillStyle(
          this.chargePhase > 0.78 ? 0xef4444 : this.chargePhase > 0.45 ? 0xfbbf24 : 0x22c55e
        );
        this.powerPctText.setText(`POWER: ${Math.round(this.chargePhase * 100)}%`);
      } else {
        this.powerBarFill.width = 140 * this.chargePower;
        this.powerBarFill.setFillStyle(0x38bdf8);
        this.powerPctText.setText('HOLD BUTTON OR SPACE');
      }

      this.drawAimTrajectory(time);
      this.syncPieceVisuals();
      return;
    }

    if (this.phase === 'shot') {
      const events = stepCarromPhysics(this.bodies, this.boardBounds, dt);
      if ((events.collisions > 0 || events.wallHits > 0) && time - this.lastClackAt > 45) {
        this.lastClackAt = time;
        SoundFX.clack();
      }
      for (const pocketed of events.pocketedBodies) {
        this.handlePocketedBody(pocketed);
      }
      this.syncPieceVisuals();

      if (!areAnyBodiesMoving(this.bodies)) {
        this.resolveShotEnd();
      }
    }
  }

  private respawnQueenToCenter(): void {
    const queen = this.bodies.find((b) => b.kind === 'queen');
    if (!queen) return;
    const coins = this.bodies.filter((b) => b.kind !== 'striker' && b.id !== queen.id);

    let qx = this.bx;
    let qy = this.by;
    if (isStrikerOverlappingCoin(qx, qy, queen.radius, coins)) {
      let found = false;
      for (let r = 8; r <= 48 && !found; r += 6) {
        for (let a = 0; a < Math.PI * 2; a += Math.PI / 6) {
          const tx = this.bx + Math.cos(a) * r;
          const ty = this.by + Math.sin(a) * r;
          if (!isStrikerOverlappingCoin(tx, ty, queen.radius, coins)) {
            qx = tx;
            qy = ty;
            found = true;
            break;
          }
        }
      }
    }

    queen.pocketed = false;
    queen.pocketing = false;
    queen.pocketProgress = 0;
    queen.vx = 0;
    queen.vy = 0;
    queen.x = qx;
    queen.y = qy;

    const vis = this.visuals.get(queen.id);
    if (vis) {
      vis.sprite
        .setVisible(true)
        .setAlpha(1)
        .setRotation(0)
        .setPosition(qx, qy)
        .setDisplaySize(vis.baseDisplaySize, vis.baseDisplaySize);
      vis.shadow.setVisible(true).setPosition(qx + 1.5, qy + 2);
    }
    this.refreshHud();
  }

  private resolveShotEnd(): void {
    let whiteLeft = this.bodies.filter((b) => b.kind === 'white' && !b.pocketed).length;
    let blackLeft = this.bodies.filter((b) => b.kind === 'black' && !b.pocketed).length;
    let forceQueenCoverTurn = false;

    if (this.queenCoverPending) {
      const pending = this.queenCoverPending;
      if (this.scratchedThisShot) {
        this.queenCoverPending = null;
        this.respawnQueenToCenter();
        if (pending.owner === 'me') tryUnlockAchievement(this, 'ch2_queen_returned');
        this.spawnPocketText(this.bx, this.by - 10, 'SCRATCH! QUEEN RETURNED!', '#fca5a5');
        this.dialogue.showBanter(CH2_BANTER.queenReturned, 2200);
      } else if (pending.coveredThisShot) {
        this.queenCoverPending = null;
        this.queenOwner = pending.owner;
        this.queenBonusPending = true;
        if (pending.owner === 'me') {
          this.myScore += 2;
          tryUnlockAchievement(this, 'ch2_queen_covered');
        } else {
          this.gfScore += 2;
        }
        SoundFX.chime();
        this.spawnPocketText(this.bx, this.by - 12, 'QUEEN COVERED! +2', '#fde047');
        this.dialogue.showBanter(CH2_BANTER.queenCovered, 2300);
        this.refreshHud();
      } else if (!pending.justPocketedThisShot) {
        // Cover shot failed -> return Queen to center!
        this.queenCoverPending = null;
        this.respawnQueenToCenter();
        if (pending.owner === 'me') tryUnlockAchievement(this, 'ch2_queen_returned');
        SoundFX.bump();
        this.spawnPocketText(this.bx, this.by - 10, 'NO COVER! QUEEN BACK!', '#fca5a5');
        this.dialogue.showBanter(CH2_BANTER.queenReturned, 2200);
      } else {
        // Queen pocketed alone on this shot -> grant 1 cover shot if owner has coins left
        const ownerCoinsLeft = pending.owner === 'me' ? whiteLeft : blackLeft;
        if (ownerCoinsLeft === 0) {
          this.queenCoverPending = null;
          this.respawnQueenToCenter();
          this.spawnPocketText(this.bx, this.by - 10, 'NO COINS TO COVER!', '#fca5a5');
        } else {
          forceQueenCoverTurn = true;
          this.spawnPocketText(this.bx, this.by - 10, 'COVER THE QUEEN NEXT!', '#fde047');
        }
      }
    }

    whiteLeft = this.bodies.filter((b) => b.kind === 'white' && !b.pocketed).length;
    blackLeft = this.bodies.filter((b) => b.kind === 'black' && !b.pocketed).length;

    if (whiteLeft === 0 || blackLeft === 0) {
      this.endMatch();
      return;
    }

    const earnedBonusTurn =
      forceQueenCoverTurn || (this.pocketedOwnThisShot > 0 && !this.scratchedThisShot);
    if (earnedBonusTurn) {
      if (!forceQueenCoverTurn) {
        if (this.activePlayer === 'me') {
          this.dialogue.showBanter(CH2_BANTER.playerHitMe, 2000);
        } else {
          this.dialogue.showBanter(CH2_BANTER.playerHitGf, 2000);
        }
      }
      this.startTurn(this.activePlayer);
      return;
    }

    if (this.activePlayer === 'me') {
      if (this.pocketedOwnThisShot === 0 && !this.scratchedThisShot) {
        this.dialogue.showBanter(CH2_BANTER.playerMiss, 2000);
      }
      this.startTurn('gf');
    } else {
      if (this.round >= MAX_ROUNDS) {
        this.endMatch();
        return;
      }
      this.round++;
      // Every full round auto-increments drunkenness!
      this.cheersDrinkBeer(false);
      this.startTurn('me');
    }
  }

  private endMatch(): void {
    this.phase = 'finished';
    this.aimGraphics.clear();
    this.dialogue.hideBanter();
    this.cameras.main.setRotation(0);
    this.cameras.main.setScroll(0, 0);

    const playerWon = this.myScore > this.gfScore;
    if (playerWon) tryUnlockAchievement(this, 'ch2_beat_shark');
    if (this.myDrunkLevel >= 3 && (playerWon || this.myScore >= 3)) {
      tryUnlockAchievement(this, 'ch2_wasted_victory');
    }
    void this.queenBonusPending;
    const score = this.myScore * 50 + (playerWon ? 100 : 25);
    const stars: 1 | 2 | 3 = playerWon ? 3 : this.myScore >= 3 ? 2 : 1;
    const rankLabel = playerWon
      ? 'Carrom Giant Killer'
      : this.myScore >= 3
        ? 'Wobbly Contender'
        : 'Humbled by the Shark';
    this.dialogue.showSequence(CH2_DEBRIEF, () => {
      if (SaveManager.isProMode() && !playerWon) {
        const c = this.add.container(0, 0).setDepth(920);
        const veil = this.add.rectangle(320, 180, 640, 360, 0x0f172a, 0.7).setInteractive();
        const box = this.add.rectangle(320, 180, 356, 168, 0x2b213a).setStrokeStyle(3, 0xfbbf24);
        const h = this.add
          .text(320, 130, 'THE SHARK PREVAILS!', {
            fontFamily: 'Courier New, monospace',
            fontSize: '14px',
            fontStyle: 'bold',
            color: '#fde047'
          })
          .setOrigin(0.5);
        const sub = this.add
          .text(320, 160, `${SPEAKER_ME} ${this.myScore} - ${this.gfScore} ${SPEAKER_GF}\nWant a rematch or keep the story rolling?`, {
            fontFamily: 'Courier New, monospace',
            fontSize: '10px',
            color: '#fff6e5',
            align: 'center'
          })
          .setOrigin(0.5);
        const rematchBtn = this.add
          .text(244, 218, '↻ REMATCH', {
            fontFamily: 'Courier New, monospace',
            fontSize: '11px',
            fontStyle: 'bold',
            color: '#1a1a2e',
            backgroundColor: '#86efac',
            padding: { x: 14, y: 7 }
          })
          .setOrigin(0.5)
          .setInteractive({ useHandCursor: true });
        rematchBtn.on('pointerdown', () => {
          SoundFX.tap();
          this.scene.restart();
        });
        const contBtn = this.add
          .text(394, 218, 'CONTINUE →', {
            fontFamily: 'Courier New, monospace',
            fontSize: '11px',
            fontStyle: 'bold',
            color: '#fff6e5',
            backgroundColor: '#e84a5f',
            padding: { x: 14, y: 7 }
          })
          .setOrigin(0.5)
          .setInteractive({ useHandCursor: true });
        contBtn.on('pointerdown', () => {
          SoundFX.tap();
          c.destroy();
          this.scene.start('PhotoRevealScene', {
            chapterId: 'ch2',
            usedAltEnding: playerWon,
            score,
            stars,
            rankLabel,
            summaryStat: `Carrom Final: ${SPEAKER_ME} ${this.myScore} - ${this.gfScore} ${SPEAKER_GF} (Beers: ${this.myDrunkLevel}/3)`
          });
        });
        c.add([veil, box, h, sub, rematchBtn, contBtn]);
        return;
      }
      this.scene.start('PhotoRevealScene', {
        chapterId: 'ch2',
        usedAltEnding: playerWon,
        score,
        stars,
        rankLabel,
        summaryStat: `Carrom Final: ${SPEAKER_ME} ${this.myScore} - ${this.gfScore} ${SPEAKER_GF} (Beers: ${this.myDrunkLevel}/3)`
      });
    });
  }
}
