import Phaser from 'phaser';
import { TouchControls } from '../ui/TouchControls';
import { DialogueSystem, type DialogueLine } from '../ui/DialogueSystem';
import { ChatFeed } from '../ui/ChatFeed';
import { createChapterHeader } from '../ui/ChapterHeader';
import { SoundFX } from '../audio/SoundFX';
import {
  CH1_BANTER,
  CH1_CATCHPHRASES,
  CH1_DEBRIEF,
  CH1_FINALE_CREST_GF,
  CH1_FINALE_CREST_ME,
  CH1_SETUP,
  type Ch1CatchPhrase
} from '../data/dialogues';
import { getIdleFrame } from '../textures/CharacterAnimations';
import { MotionControls } from '../input/MotionControls';
import { ActivityGuard } from '../game/activityGuard';
import { SaveManager } from '../state/SaveManager';
import { tryUnlockAchievement } from '../ui/AchievementToast';
import { showMiniGameFailModal } from '../ui/MiniGameFailModal';

interface RiverItem {
  sprite: Phaser.GameObjects.Image | Phaser.GameObjects.Arc;
  kind: 'splash' | 'waterfall' | 'rock' | 'golden_rapid';
  speedY: number;
  collected: boolean;
  closeCalled?: boolean;
}

const FEAR_STATES: Array<{ key: string; fallback: string; label: string; color: string; amp: number; freq: number }> = [
  { key: 'gf_ch1_happy', fallback: 'gf_happy', label: 'CHILL', color: '#a7f3d0', amp: 0, freq: 0 },
  { key: 'gf_ch1_uneasy', fallback: 'gf_uneasy', label: 'UNEASY...', color: '#fde68a', amp: 0.9, freq: 0.018 },
  { key: 'gf_ch1_scared', fallback: 'gf_scared', label: 'SCARED!', color: '#fdba74', amp: 1.8, freq: 0.032 },
  { key: 'gf_ch1_terrified', fallback: 'gf_terrified', label: 'TERRIFIED!', color: '#fb923c', amp: 2.8, freq: 0.048 },
  { key: 'gf_ch1_max_panic', fallback: 'gf_max_panic', label: 'MAX PANIC!!', color: '#fca5a5', amp: 4.2, freq: 0.07 }
];

const FEAR_THRESHOLDS = [0, 1.0, 2.6, 4.5, 6.8];
const FEAR_MIN_HOLD_MS = 3800;

export class Chapter1RaftingScene extends Phaser.Scene {
  private controls!: TouchControls;
  private motion!: MotionControls;
  private activityGuard!: ActivityGuard;
  private dialogue!: DialogueSystem;
  private chatFeed!: ChatFeed;
  private setHeaderStatus!: (s: string) => void;

  private raft!: Phaser.GameObjects.Image;
  private gfRaftSprite!: Phaser.GameObjects.Sprite;
  private meRaftSprite!: Phaser.GameObjects.Sprite;

  private riverLines: Phaser.GameObjects.Rectangle[] = [];
  private bankTrees: Phaser.GameObjects.Image[] = [];
  private items: RiverItem[] = [];

  private gfFrame!: Phaser.GameObjects.Container;
  private gfFrameOuter!: Phaser.GameObjects.Rectangle;
  private gfPortrait!: Phaser.GameObjects.Image;
  private gfStatusText!: Phaser.GameObjects.Text;
  private gfSweatDrop!: Phaser.GameObjects.Arc;
  private gfAlarmRing!: Phaser.GameObjects.Arc;
  private gfFrameBase = { x: 584, y: 80 };

  private cheerBubble!: Phaser.GameObjects.Text;
  private cheerTimer = 0;

  private playing = false;
  private reviewingChat = false;
  private finaleActive = false;
  private gfIconRemoved = false;
  private timeLeft = 30;
  private score = 0;
  private soakCount = 0;
  private streak = 0;
  private maxStreak = 0;
  private fearLevel = 0;
  private fearMeter = 0;
  private lastFearChangeAt = -10000;
  private rockHits = 0;
  private closeCalls = 0;
  private usedGyro = false;
  private failModalOpen = false;
  private spawnTimer = 0;
  private dashBoost = 0;
  private raftVx = 0;
  private gfShakeTimer = 0;
  private lastBanterAt = -5000;
  private usedPhraseIndices: Set<number> = new Set();

  // Live banter trigger flags
  private firedZorbingBanter = false;
  private spawnedGoldenRapid = false;
  private comboText!: Phaser.GameObjects.Text;

  private readonly cheerLines = [
    'Just sit in front and chill!',
    'Water-Type supremacy!!',
    'Free river facial!',
    'Watch this pro steering!',
    'Totally safe! Probably!',
    'Squirtle mode: ACTIVATED!'
  ];

  constructor() {
    super({ key: 'Chapter1RaftingScene' });
  }

  public create(): void {
    this.playing = false;
    this.reviewingChat = false;
    this.finaleActive = false;
    this.gfIconRemoved = false;
    this.timeLeft = 30;
    this.score = 0;
    this.soakCount = 0;
    this.streak = 0;
    this.maxStreak = 0;
    this.fearLevel = 0;
    this.fearMeter = 0;
    this.lastFearChangeAt = -10000;
    this.rockHits = 0;
    this.closeCalls = 0;
    this.usedGyro = false;
    this.failModalOpen = false;
    this.spawnTimer = 0;
    this.dashBoost = 0;
    this.raftVx = 0;
    this.gfShakeTimer = 0;
    this.lastBanterAt = -5000;
    this.usedPhraseIndices = new Set();
    this.firedZorbingBanter = false;
    this.spawnedGoldenRapid = false;
    this.items = [];
    this.riverLines = [];
    this.bankTrees = [];

    this.drawRiverEnvironment();

    const raftKey = this.textures.exists('raft_topdown') ? 'raft_topdown' : 'raft';
    const gfSpriteKey = this.textures.exists('gf_walk_ch1') ? 'gf_walk_ch1' : 'gf_walk';
    const meSpriteKey = this.textures.exists('me_walk_ch1') ? 'me_walk_ch1' : 'me_walk';
    this.raft = this.add.image(320, 265, raftKey).setDisplaySize(54, 88).setDepth(20);
    this.gfRaftSprite = this.add
      .sprite(320, 249, gfSpriteKey, getIdleFrame('down'))
      .setDisplaySize(28, 38)
      .setDepth(22);
    this.meRaftSprite = this.add
      .sprite(320, 274, meSpriteKey, getIdleFrame('down'))
      .setDisplaySize(28, 38)
      .setDepth(23);

    this.cheerBubble = this.add
      .text(320, 212, '', {
        fontFamily: 'Courier New, monospace',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#1a1a2e',
        backgroundColor: '#fff6e5',
        padding: { x: 6, y: 3 }
      })
      .setOrigin(0.5)
      .setDepth(35)
      .setVisible(false);

    const header = createChapterHeader(this, 'CH.1: THE WATER-TYPE & THE PASSENGER');
    this.setHeaderStatus = header.setStatus;
    this.setHeaderStatus('TIME 30s | PTS 0');

    this.createGfReactionHud();
    this.comboText = this.add
      .text(584, 134, 'STREAK x1', {
        fontFamily: 'Courier New, monospace',
        fontSize: '9px',
        fontStyle: 'bold',
        color: '#fde047',
        backgroundColor: '#1a1a2edd',
        padding: { x: 5, y: 2 }
      })
      .setOrigin(0.5)
      .setDepth(800);

    this.controls = new TouchControls(this, {
      aLabel: 'PADDLE',
      showB: false,
      visible: false
    });
    this.motion = new MotionControls(this);
    this.motion.createToggleBadge(584, 152);
    this.activityGuard = new ActivityGuard(
      [
        { speaker: 'gf', expr: 'squint', portrait: 'gf_ch1_squint', text: 'Hello?? Are you even steering the raft?!' },
        { speaker: 'me', expr: 'smirk', portrait: 'me_ch1_smirk', text: 'Oops, got distracted! Grabbing the paddle!' },
        { speaker: 'gf', expr: 'uneasy', portrait: 'gf_ch1_uneasy', text: "Do something, Water-Type! We're drifting!" }
      ],
      4500,
      5000
    );
    this.dialogue = new DialogueSystem(this);
    this.chatFeed = new ChatFeed(this, {
      x: 4,
      y: 32,
      width: 122,
      height: 198,
      title: 'RAFT CHAT',
      minIntervalMs: 700,
      maxQueue: 5,
      emptyText: 'Chat is quiet...\nmake a splash!',
      visible: false
    });

    this.cameras.main.fadeIn(250, 26, 26, 46);

    // Beat 1: Setup
    this.dialogue.showSequence(CH1_SETUP, () => {
      this.playing = true;
      this.motion.calibrate();
      this.activityGuard.reset(this.time.now);
      this.controls.show();
      this.chatFeed.show();
      this.showCheerLine('Just sit in front and chill!');
    });
  }

  private drawRiverEnvironment(): void {
    this.add.rectangle(320, 180, 640, 360, 0x0284c7);
    this.add.rectangle(52, 180, 104, 360, 0x15803d).setDepth(5);
    this.add.rectangle(588, 180, 104, 360, 0x15803d).setDepth(5);
    this.add.rectangle(106, 180, 8, 360, 0xb45309).setDepth(5);
    this.add.rectangle(534, 180, 8, 360, 0xb45309).setDepth(5);

    for (let i = 0; i < 24; i++) {
      const rx = Phaser.Math.Between(126, 514);
      const ry = Phaser.Math.Between(28, 360);
      const line = this.add.rectangle(rx, ry, 4, Phaser.Math.Between(16, 32), 0x7dd3fc, 0.45);
      this.riverLines.push(line);
    }

    for (let i = 0; i < 8; i++) {
      const x = i % 2 === 0 ? Phaser.Math.Between(26, 74) : Phaser.Math.Between(566, 614);
      const y = (i * 54) % 380;
      const tree = this.add.image(x, y, 'palm_tree').setDisplaySize(34, 44).setDepth(8);
      this.bankTrees.push(tree);
    }
  }

  private createGfReactionHud(): void {
    this.gfFrame = this.add.container(this.gfFrameBase.x, this.gfFrameBase.y).setDepth(800);
    this.gfAlarmRing = this.add
      .circle(0, 0, 44, 0xef4444, 0)
      .setStrokeStyle(2, 0xf87171, 0)
      .setVisible(false);
    this.gfFrameOuter = this.add.rectangle(0, 0, 74, 84, 0x2b1810).setStrokeStyle(3, 0xf4d58d);
    const inner = this.add.rectangle(0, -6, 62, 62, 0xfde2e4);
    const startPortraitKey = this.textures.exists('gf_ch1_happy') ? 'gf_ch1_happy' : 'gf_happy';
    this.gfPortrait = this.add.image(0, -6, startPortraitKey).setDisplaySize(58, 58);
    this.gfSweatDrop = this.add.circle(23, -24, 3.5, 0x38bdf8, 0).setStrokeStyle(1, 0xe0f2fe, 0);
    this.gfStatusText = this.add
      .text(0, 32, 'CHILL', {
        fontFamily: 'Courier New, monospace',
        fontSize: '9px',
        fontStyle: 'bold',
        color: '#a7f3d0'
      })
      .setOrigin(0.5);

    this.gfFrame.add([this.gfAlarmRing, this.gfFrameOuter, inner, this.gfPortrait, this.gfSweatDrop, this.gfStatusText]);
  }

  private addFear(amount: number): void {
    this.fearMeter = Math.min(7.5, this.fearMeter + amount);
    this.syncFearLevel();
  }

  private syncFearLevel(): void {
    if (this.fearLevel >= FEAR_STATES.length - 1) return;
    const nextThreshold = FEAR_THRESHOLDS[this.fearLevel + 1];
    if (
      this.fearMeter >= nextThreshold &&
      this.time.now - this.lastFearChangeAt >= FEAR_MIN_HOLD_MS
    ) {
      this.fearLevel++;
      this.lastFearChangeAt = this.time.now;
    }
  }

  private updateGfReaction(time: number): void {
    const state = FEAR_STATES[Phaser.Math.Clamp(this.fearLevel, 0, FEAR_STATES.length - 1)];
    const targetPortraitKey = this.textures.exists(state.key) ? state.key : state.fallback;
    if (this.gfPortrait.texture.key !== targetPortraitKey && this.textures.exists(targetPortraitKey)) {
      this.gfPortrait.setTexture(targetPortraitKey).setDisplaySize(58, 58);
    }
    this.gfStatusText.setText(state.label).setColor(state.color);

    const pulse = this.fearLevel > 0 ? 0.5 + 0.5 * Math.sin(time * (0.008 + this.fearLevel * 0.005)) : 0;

    if (this.fearLevel >= 1) {
      this.gfSweatDrop.setFillStyle(0x38bdf8, 0.45 + 0.55 * pulse);
      this.gfSweatDrop.setStrokeStyle(1, 0xe0f2fe, 0.7);
      this.gfSweatDrop.setScale(0.85 + 0.25 * this.fearLevel * 0.35 + pulse * 0.2);
    } else {
      this.gfSweatDrop.setFillStyle(0x38bdf8, 0);
      this.gfSweatDrop.setStrokeStyle(1, 0xe0f2fe, 0);
    }

    if (this.fearLevel >= 2) {
      this.gfAlarmRing.setVisible(true);
      this.gfAlarmRing.setStrokeStyle(2, this.fearLevel >= 4 ? 0xef4444 : 0xfbbf24, 0.35 + 0.55 * pulse);
      this.gfAlarmRing.setScale(0.95 + 0.14 * pulse);
      this.gfFrameOuter.setStrokeStyle(3, this.fearLevel >= 4 ? 0xef4444 : 0xfbbf24);
    } else {
      this.gfAlarmRing.setVisible(false);
      this.gfFrameOuter.setStrokeStyle(3, 0xf4d58d);
    }

    if (state.amp > 0) {
      const sx = Math.sin(time * state.freq) * state.amp + (Math.random() - 0.5) * state.amp * 0.6;
      const sy = Math.cos(time * state.freq * 1.37) * state.amp * 0.8 + (Math.random() - 0.5) * state.amp * 0.6;
      this.gfFrame.setPosition(this.gfFrameBase.x + sx, this.gfFrameBase.y + sy);
    } else {
      this.gfFrame.setPosition(this.gfFrameBase.x, this.gfFrameBase.y);
    }
  }

  private pickNonRepeatingCatchPhrase(preferred?: Ch1CatchPhrase['category']): DialogueLine {
    const candidates: number[] = [];
    for (let i = 0; i < CH1_CATCHPHRASES.length; i++) {
      if (this.usedPhraseIndices.has(i)) continue;
      if (!preferred || CH1_CATCHPHRASES[i].category === preferred) {
        candidates.push(i);
      }
    }
    let pool = candidates;
    if (pool.length === 0) {
      for (let i = 0; i < CH1_CATCHPHRASES.length; i++) {
        if (!this.usedPhraseIndices.has(i)) pool.push(i);
      }
    }
    if (pool.length === 0) {
      this.usedPhraseIndices.clear();
      pool = CH1_CATCHPHRASES.map((_, idx) => idx);
    }
    const chosenIdx = Phaser.Utils.Array.GetRandom(pool);
    this.usedPhraseIndices.add(chosenIdx);
    return CH1_CATCHPHRASES[chosenIdx].line;
  }

  private triggerMidgameBanter(category?: Ch1CatchPhrase['category'], forcedLine?: DialogueLine): void {
    const now = this.time.now;
    if (!forcedLine && now - this.lastBanterAt < 1600) return;
    const line = forcedLine ?? this.pickNonRepeatingCatchPhrase(category);
    if (this.chatFeed.pushMessage(line)) {
      this.lastBanterAt = now;
    }
  }

  private spawnSplashBurst(x: number, y: number, count = 3, scale = 1): void {
    const tex = this.textures.exists('splash_burst') ? 'splash_burst' : 'splash';
    for (let i = 0; i < count; i++) {
      const ox = (Math.random() - 0.5) * 24 * scale;
      const oy = (Math.random() - 0.5) * 16 * scale;
      const img = this.add
        .image(x + ox, y + oy, tex)
        .setDisplaySize(32 * scale, 28 * scale)
        .setDepth(32)
        .setAlpha(0.95);
      this.tweens.add({
        targets: img,
        x: x + ox * 2.2,
        y: y + oy - 22 * scale,
        scaleX: img.scaleX * 1.45,
        scaleY: img.scaleY * 1.45,
        alpha: 0,
        duration: 460 + i * 70,
        ease: 'Quad.Out',
        onComplete: () => img.destroy()
      });
    }
  }

  private syncCharactersToRaft(dt: number): void {
    const rot = this.raft.rotation;
    const sin = Math.sin(rot);
    const cos = Math.cos(rot);

    let gfShakeX = 0;
    let gfShakeY = 0;
    if (this.gfShakeTimer > 0 || this.fearLevel >= 3) {
      this.gfShakeTimer = Math.max(0, this.gfShakeTimer - dt);
      const amp = this.gfShakeTimer > 0 ? 2.4 : 0.7 + this.fearLevel * 0.3;
      gfShakeX = (Math.random() - 0.5) * amp * 2;
      gfShakeY = (Math.random() - 0.5) * amp * 2;
    }

    const frontDy = -16;
    const backDy = 11;
    this.gfRaftSprite.setPosition(
      this.raft.x - frontDy * sin + gfShakeX,
      this.raft.y + frontDy * cos + gfShakeY
    );
    this.gfRaftSprite.setRotation(rot);

    const paddleBob = this.dashBoost > 15 ? Math.sin(this.time.now * 0.03) * 1.5 : 0;
    this.meRaftSprite.setPosition(
      this.raft.x - backDy * sin + paddleBob,
      this.raft.y + backDy * cos
    );
    this.meRaftSprite.setRotation(rot);
  }

  private showCheerLine(text: string): void {
    this.cheerBubble.setText(text).setVisible(true);
    this.cheerTimer = 2.0;
  }

  private spawnFloatingScore(x: number, y: number, label: string, color: string): void {
    const txt = this.add
      .text(x, y, label, {
        fontFamily: 'Courier New, monospace',
        fontSize: '11px',
        fontStyle: 'bold',
        color,
        stroke: '#1a1a2e',
        strokeThickness: 3
      })
      .setOrigin(0.5)
      .setDepth(60);

    this.tweens.add({
      targets: txt,
      y: y - 34,
      alpha: 0,
      duration: 850,
      onComplete: () => txt.destroy()
    });
  }

  private spawnRiverItem(): void {
    const roll = Math.random();
    const x = Phaser.Math.Between(142, 498);
    let kind: RiverItem['kind'] = 'splash';
    let tex = this.textures.exists('splash_burst') ? 'splash_burst' : 'splash';
    let w = 34;
    let h = 32;

    if (roll < 0.25) {
      kind = 'waterfall';
      tex = 'waterfall';
      w = 56;
      h = 46;
    } else if (roll < 0.5) {
      kind = 'rock';
      tex = 'river_rock';
      w = 30;
      h = 26;
    }

    const sprite = this.add.image(x, -30, tex).setDisplaySize(w, h).setDepth(15);
    this.items.push({
      sprite,
      kind,
      speedY: kind === 'waterfall' ? 125 : Phaser.Math.Between(135, 175),
      collected: false
    });
  }

  public update(time: number, deltaMs: number): void {
    const dt = deltaMs / 1000;

    if (this.finaleActive) {
      if (!this.gfIconRemoved) {
        this.updateGfReaction(time);
      }
      return;
    }

    const scrollSpeed = this.playing ? 155 + this.dashBoost : this.reviewingChat ? 32 : 55;
    for (const line of this.riverLines) {
      line.y += scrollSpeed * dt;
      if (line.y > 380) {
        line.y = -20;
        line.x = Phaser.Math.Between(126, 514);
      }
    }
    for (const tree of this.bankTrees) {
      tree.y += scrollSpeed * 0.7 * dt;
      if (tree.y > 395) {
        tree.y = -30;
      }
    }

    this.syncCharactersToRaft(dt);

    if (!this.playing) return;

    this.timeLeft = Math.max(0, this.timeLeft - dt);
    this.setHeaderStatus(`TIME ${Math.ceil(this.timeLeft)}s | PTS ${this.score}`);

    if (!this.firedZorbingBanter && this.timeLeft <= 10) {
      this.firedZorbingBanter = true;
      this.triggerMidgameBanter('tease', CH1_BANTER.zorbing);
    }

    if (!this.spawnedGoldenRapid && this.timeLeft <= 12 && this.activityGuard.hasEngaged(1)) {
      this.spawnedGoldenRapid = true;
      const gx = Phaser.Math.Between(180, 460);
      const ring = this.add.circle(gx, -26, 20, 0xfde047, 0.25).setStrokeStyle(3, 0xfbbf24).setDepth(16);
      this.items.push({ sprite: ring, kind: 'golden_rapid', speedY: 130, collected: false });
    }

    // Raft steering (Touch/Keys + Default-ON Gyro tilt)
    const vec = this.controls.getVector();
    const tilt = this.motion.getTiltVector();
    if (Math.abs(tilt.x) > 0.18 || Math.abs(tilt.y) > 0.18) this.usedGyro = true;
    const steerX = Phaser.Math.Clamp(vec.x + tilt.x * 1.15, -1, 1);
    const steerY = Phaser.Math.Clamp(vec.y + tilt.y * 0.75, -1, 1);
    if (Math.abs(vec.x) > 0.15 || Math.abs(vec.y) > 0.15 || Math.abs(tilt.x) > 0.18) {
      this.activityGuard.markAction(this.time.now, 0.05);
    }
    if (this.controls.consumeJustPressedA()) {
      this.activityGuard.markAction(this.time.now, 1);
      this.dashBoost = 95;
      SoundFX.splash();
      this.spawnSplashBurst(this.raft.x, this.raft.y + 34, 2, 0.75);
      this.showCheerLine(Phaser.Utils.Array.GetRandom(this.cheerLines));
    }
    this.dashBoost = Math.max(0, this.dashBoost - 140 * dt);

    const targetVx = steerX * 235;
    this.raftVx = Phaser.Math.Linear(this.raftVx, targetVx, Math.min(1, dt * 10));
    this.raft.x = Phaser.Math.Clamp(this.raft.x + this.raftVx * dt, 134, 506);
    this.raft.y = Phaser.Math.Clamp(this.raft.y + steerY * 120 * dt, 185, 308);
    this.raft.setRotation(this.raftVx * 0.0012);

    if (this.cheerTimer > 0) {
      this.cheerTimer -= dt;
      this.cheerBubble.setPosition(this.raft.x, this.raft.y - 52);
      if (this.cheerTimer <= 0) this.cheerBubble.setVisible(false);
    }

    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnRiverItem();
      this.spawnTimer = 0.62;
    }

    for (let i = this.items.length - 1; i >= 0; i--) {
      const item = this.items[i];
      item.sprite.y += (item.speedY + this.dashBoost * 0.6) * dt;

      if (!item.collected) {
        const hitDist = item.kind === 'waterfall' ? 38 : item.kind === 'golden_rapid' ? 32 : 26;
        const dist = Phaser.Math.Distance.Between(this.raft.x, this.raft.y, item.sprite.x, item.sprite.y);
        if (dist < hitDist) {
          item.collected = true;
          this.activityGuard.markAction(this.time.now, 1);
          if (item.kind === 'golden_rapid') {
            this.streak++;
            this.maxStreak = Math.max(this.maxStreak, this.streak);
            const bonus = 50;
            this.score += bonus;
            this.soakCount++;
            this.addFear(0.9);
            tryUnlockAchievement(this, 'ch1_zorb_wave');
            SoundFX.chime();
            this.spawnSplashBurst(item.sprite.x, item.sprite.y, 6, 1.3);
            this.spawnFloatingScore(item.sprite.x, item.sprite.y, 'ZORB RAPID! +50', '#fde047');
            item.sprite.setAlpha(0.15);
          } else if (item.kind === 'splash' || item.kind === 'waterfall') {
            this.streak++;
            this.maxStreak = Math.max(this.maxStreak, this.streak);
            const mult = this.streak >= 5 ? 3 : this.streak >= 3 ? 2 : 1;
            if (mult === 3) tryUnlockAchievement(this, 'ch1_max_multiplier');
            const pts = (item.kind === 'waterfall' ? 35 : 15) * mult;
            this.score += pts;
            this.soakCount++;
            this.addFear(item.kind === 'waterfall' ? 0.75 : 0.45);
            this.gfShakeTimer = 0.95;
            SoundFX.splash();
            this.spawnSplashBurst(
              item.sprite.x,
              item.sprite.y,
              item.kind === 'waterfall' ? 5 : 3,
              item.kind === 'waterfall' ? 1.35 : 1.0
            );
            this.spawnFloatingScore(
              item.sprite.x,
              item.sprite.y,
              item.kind === 'waterfall' ? `WATER-TYPE MEGA! +${pts}` : `SPLASH! +${pts}`,
              '#fde047'
            );
            this.showCheerLine(Phaser.Utils.Array.GetRandom(this.cheerLines));
            this.cameras.main.shake(110, 0.004 + this.fearLevel * 0.0012);
            item.sprite.setAlpha(0.25);

            if (this.soakCount === 1) {
              this.triggerMidgameBanter('hit', CH1_BANTER.splash1);
            } else if (item.kind === 'waterfall') {
              this.triggerMidgameBanter('waterfall');
            } else {
              this.triggerMidgameBanter(Math.random() < 0.7 ? 'hit' : 'tease');
            }
          } else {
            this.streak = 0;
            this.rockHits++;
            SoundFX.bump();
            this.raftVx = this.raft.x < item.sprite.x ? -240 : 240;
            this.spawnFloatingScore(item.sprite.x, item.sprite.y, 'BONK! Streak Lost', '#fca5a5');
            this.showCheerLine('Just a minor river speedbump!');
            this.cameras.main.shake(140, 0.008);
            this.triggerMidgameBanter('dodge');
            if (SaveManager.isProMode() && this.rockHits >= 3 && !this.failModalOpen) {
              this.playing = false;
              this.failModalOpen = true;
              this.controls.hide();
              showMiniGameFailModal(this, {
                title: 'Raft Deflated!',
                reason: '3 river boulders later, the front chamber gave up on your steering.',
                statText: `Score: ${this.score} pts | Rocks Hit: ${this.rockHits}/3`,
                onRetry: () => this.scene.restart(),
                onSwitchToStory: () => this.scene.restart()
              });
              return;
            }
          }
        } else if (
          item.kind === 'rock' &&
          !item.closeCalled &&
          item.sprite.y > this.raft.y + 18 &&
          dist < 52
        ) {
          item.closeCalled = true;
          this.closeCalls++;
          if (this.closeCalls >= 3) tryUnlockAchievement(this, 'ch1_close_call_ace');
          this.score += 10;
          SoundFX.tap();
          this.spawnFloatingScore(this.raft.x, this.raft.y - 24, 'CLOSE CALL! +10', '#86efac');
        }
      }

      if (item.sprite.y > 400) {
        item.sprite.destroy();
        this.items.splice(i, 1);
      }
    }

    const multNow = this.streak >= 5 ? 3 : this.streak >= 3 ? 2 : 1;
    this.comboText.setText(multNow > 1 ? `STREAK x${multNow}!` : `STREAK ${this.streak}`);
    this.comboText.setColor(multNow >= 3 ? '#fb7185' : multNow === 2 ? '#fde047' : '#a7f3d0');

    const idleQuip = this.activityGuard.pollIdleQuip(this.time.now);
    if (idleQuip) {
      this.chatFeed.pushMessage(idleQuip);
    }

    this.syncFearLevel();
    this.updateGfReaction(time);

    if (this.timeLeft <= 0) {
      if (!this.activityGuard.hasEngaged(2)) {
        this.timeLeft = 2.0;
        this.setHeaderStatus('STEER OR PADDLE FIRST! | PTS ' + this.score);
      } else if (SaveManager.isProMode() && this.score < 100 && !this.failModalOpen) {
        this.playing = false;
        this.failModalOpen = true;
        this.controls.hide();
        showMiniGameFailModal(this, {
          title: 'Whirlpool Stall!',
          reason: 'Pro Mode needs at least 100 points before the waterfall drop.',
          statText: `Score: ${this.score}/100 pts | Rocks: ${this.rockHits}`,
          onRetry: () => this.scene.restart(),
          onSwitchToStory: () => this.scene.restart()
        });
      } else {
        this.startChatReview();
      }
    }
  }

  private startChatReview(): void {
    this.playing = false;
    this.reviewingChat = true;
    this.controls.hide();
    this.cheerBubble.setVisible(false);
    this.dialogue.hideBanter();
    this.gfFrame.setPosition(this.gfFrameBase.x, this.gfFrameBase.y);
    this.setHeaderStatus('CHAT RECAP | READ & CONTINUE');

    for (const item of this.items) {
      item.sprite.destroy();
    }
    this.items = [];

    this.chatFeed.openReviewOverlay(
      () => {
        if (!this.scene.isActive()) return;
        this.reviewingChat = false;
        this.startWaterfallDropFinale();
      },
      {
        title: 'RAFT CHAT LOG',
        buttonLabel: 'CONTINUE >>'
      }
    );
  }

  private startWaterfallDropFinale(): void {
    this.playing = false;
    this.finaleActive = true;
    this.controls.hide();
    this.chatFeed.hide();
    this.cheerBubble.setVisible(false);
    this.dialogue.hideBanter();
    this.setHeaderStatus('FINALE: THE BIG DROP!');

    for (const item of this.items) {
      item.sprite.destroy();
    }
    this.items = [];

    // Smooth camera fade into the dramatic big waterfall drop view
    this.cameras.main.fadeOut(300, 20, 35, 55);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      const bgKey = this.textures.exists('big_waterfall_drop_bg') ? 'big_waterfall_drop_bg' : undefined;
      const finaleLayers: Phaser.GameObjects.GameObject[] = [];

      if (bgKey) {
        const bg = this.add.image(320, 180, bgKey).setDisplaySize(640, 360).setDepth(500);
        finaleLayers.push(bg);
      } else {
        finaleLayers.push(this.add.rectangle(320, 180, 640, 360, 0x0c4a6e).setDepth(500));
      }

      this.fearLevel = 4;

      // Bring raft & characters onto the upper cliff river crest
      const raftTopKey = this.textures.exists('raft_topdown') ? 'raft_topdown' : 'raft';
      const gfSpriteKey = this.textures.exists('gf_walk_ch1') ? 'gf_walk_ch1' : 'gf_walk';
      const meSpriteKey = this.textures.exists('me_walk_ch1') ? 'me_walk_ch1' : 'me_walk';
      const finaleRaft = this.add.image(94, 48, raftTopKey).setDisplaySize(34, 54).setRotation(0.85).setDepth(520);
      const fGf = this.add.sprite(104, 43, gfSpriteKey, getIdleFrame('right')).setDisplaySize(20, 28).setDepth(522);
      const fMe = this.add.sprite(84, 53, meSpriteKey, getIdleFrame('right')).setDisplaySize(20, 28).setDepth(523);
      finaleLayers.push(finaleRaft, fGf, fMe);

      this.cameras.main.fadeIn(260, 20, 35, 55);

      // Beat A (~1.6s): Coast near cliff crest
      this.dialogue.showBanter(CH1_FINALE_CREST_ME, 1400);
      this.tweens.add({
        targets: finaleRaft,
        x: 164,
        y: 72,
        duration: 1550,
        ease: 'Sine.In',
        onUpdate: () => {
          fGf.setPosition(finaleRaft.x + 9, finaleRaft.y - 5);
          fMe.setPosition(finaleRaft.x - 9, finaleRaft.y + 5);
        }
      });

      this.time.delayedCall(900, () => {
        if (!this.scene.isActive()) return;
        this.dialogue.showBanter(CH1_FINALE_CREST_GF, 1300);
        SoundFX.alert();
      });

      // Beat B (~1.8s): Swap to raft_drop, tip steeply, and plummet down the waterfall!
      this.time.delayedCall(1600, () => {
        if (!this.scene.isActive()) return;
        finaleRaft.setVisible(false);
        fGf.setVisible(false);
        fMe.setVisible(false);

        const dropKey = this.textures.exists('raft_drop') ? 'raft_drop' : raftTopKey;
        const dropRaft = this.add
          .image(174, 82, dropKey)
          .setDisplaySize(76, 66)
          .setRotation(-0.35)
          .setDepth(530);
        finaleLayers.push(dropRaft);

        // Speed lines rushing upward while plummeting
        const speedTimer = this.time.addEvent({
          delay: 65,
          repeat: 24,
          callback: () => {
            const lx = Phaser.Math.Between(80, 560);
            const line = this.add.rectangle(lx, 370, 2, Phaser.Math.Between(28, 56), 0xe0f2fe, 0.72).setDepth(540);
            this.tweens.add({
              targets: line,
              y: -30,
              duration: 240,
              onComplete: () => line.destroy()
            });
          }
        });
        void speedTimer;

        SoundFX.splash();
        this.cameras.main.shake(1750, 0.011);
        this.tweens.add({
          targets: this.cameras.main,
          zoom: 3.35, // subtle zoom in from HD_SCALE=3
          duration: 900,
          yoyo: true,
          ease: 'Sine.InOut'
        });

        this.tweens.add({
          targets: dropRaft,
          x: 236,
          y: 268,
          rotation: 0.42,
          duration: 1750,
          ease: 'Cubic.In'
        });

        // Beat C (~1.6s): Massive splash_burst explosion + white impact flash -> drenched debrief
        this.time.delayedCall(1750, () => {
          if (!this.scene.isActive()) return;
          dropRaft.setVisible(false);
          this.cameras.main.flash(380, 255, 255, 255);
          this.cameras.main.shake(320, 0.016);
          SoundFX.splash();

          const burstTex = this.textures.exists('splash_burst') ? 'splash_burst' : 'splash';
          for (let i = 0; i < 6; i++) {
            const sx = 236 + (i - 2.5) * 28;
            const sy = 266 + (Math.random() - 0.5) * 18;
            const sb = this.add
              .image(sx, sy, burstTex)
              .setDisplaySize(78, 70)
              .setDepth(550)
              .setAlpha(0.95);
            this.tweens.add({
              targets: sb,
              y: sy - 46 - Math.random() * 28,
              scaleX: sb.scaleX * 1.6,
              scaleY: sb.scaleY * 1.6,
              alpha: 0,
              duration: 950,
              ease: 'Quad.Out',
              onComplete: () => sb.destroy()
            });
          }

          this.gfIconRemoved = true;
          this.fearLevel = 0;
          this.gfAlarmRing.setVisible(false);
          this.gfFrame.setPosition(this.gfFrameBase.x, this.gfFrameBase.y);
          this.tweens.add({
            targets: this.gfFrame,
            alpha: 0,
            duration: 280,
            onComplete: () => {
              this.gfFrame.setVisible(false);
            }
          });

          this.time.delayedCall(1450, () => {
            if (!this.scene.isActive()) return;
            this.finishChapter();
          });
        });
      });
    });
  }

  private finishChapter(): void {
    this.playing = false;
    this.reviewingChat = false;
    this.finaleActive = false;
    this.controls.hide();
    this.chatFeed.hide();
    this.dialogue.hideBanter();
    this.gfIconRemoved = true;
    this.gfAlarmRing.setVisible(false);
    this.gfFrame.setVisible(false).setAlpha(0).setPosition(this.gfFrameBase.x, this.gfFrameBase.y);

    const usedAlt = this.score < 90;
    if (this.rockHits === 0) tryUnlockAchievement(this, 'ch1_rock_free');
    if (this.rockHits >= 3 && usedAlt) tryUnlockAchievement(this, 'ch1_boulder_magnet');
    if (this.fearLevel >= 4) tryUnlockAchievement(this, 'ch1_full_panic');
    if (SaveManager.isGyroEnabled() && this.usedGyro) tryUnlockAchievement(this, 'meta_gyro_player');
    const stars: 1 | 2 | 3 = this.score >= 220 ? 3 : this.score >= 100 ? 2 : 1;
    const rankLabel =
      stars === 3 ? 'Supreme Water-Type' : stars === 2 ? 'Rapid Wrangler' : 'Bouncy Rafter';
    this.dialogue.showSequence(CH1_DEBRIEF, () => {
      this.scene.start('PhotoRevealScene', {
        chapterId: 'ch1',
        usedAltEnding: usedAlt,
        score: this.score,
        stars,
        rankLabel,
        summaryStat: `Score: ${this.score} pts | Splashes: ${this.soakCount} | Max Streak: ${this.maxStreak}`
      });
    });
  }
}
