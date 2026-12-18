import Phaser from 'phaser';
import { TouchControls } from '../ui/TouchControls';
import { DialogueSystem } from '../ui/DialogueSystem';
import { createChapterHeader } from '../ui/ChapterHeader';
import { SoundFX } from '../audio/SoundFX';

interface RiverItem {
  sprite: Phaser.GameObjects.Image;
  kind: 'splash' | 'waterfall' | 'rock';
  speedY: number;
  collected: boolean;
}

export class Chapter1RaftingScene extends Phaser.Scene {
  private controls!: TouchControls;
  private dialogue!: DialogueSystem;
  private setHeaderStatus!: (s: string) => void;

  private raft!: Phaser.GameObjects.Image;
  private riverLines: Phaser.GameObjects.Rectangle[] = [];
  private bankTrees: Phaser.GameObjects.Image[] = [];
  private items: RiverItem[] = [];

  private gfFrame!: Phaser.GameObjects.Container;
  private gfPortrait!: Phaser.GameObjects.Image;
  private gfStatusText!: Phaser.GameObjects.Text;
  private gfFrameBase = { x: 584, y: 80 };

  private cheerBubble!: Phaser.GameObjects.Text;
  private cheerTimer = 0;

  private playing = false;
  private timeLeft = 30;
  private score = 0;
  private soakCount = 0;
  private rockHits = 0;
  private spawnTimer = 0;
  private dashBoost = 0;
  private raftVx = 0;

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
    this.timeLeft = 30;
    this.score = 0;
    this.soakCount = 0;
    this.rockHits = 0;
    this.spawnTimer = 0;
    this.dashBoost = 0;
    this.raftVx = 0;
    this.items = [];
    this.riverLines = [];
    this.bankTrees = [];

    this.drawRiverEnvironment();

    this.raft = this.add.image(320, 265, 'raft').setDisplaySize(44, 54).setDepth(20);

    this.cheerBubble = this.add
      .text(320, 224, '', {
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

    this.controls = new TouchControls(this, {
      aLabel: 'PADDLE',
      showB: false,
      visible: false
    });
    this.dialogue = new DialogueSystem(this);

    this.cameras.main.fadeIn(250, 26, 26, 46);

    this.dialogue.showSequence(
      [
        {
          speaker: 'Girlfriend',
          portrait: 'gf_happy',
          text: 'Okay, first time river rafting! It looks peaceful. Where should I sit?',
          pitch: 620
        },
        {
          speaker: 'You',
          portrait: 'me_smirk',
          text: 'Right at the very front! I will steer from the back. Just sit in front and chill!',
          pitch: 440
        },
        {
          speaker: 'Girlfriend',
          portrait: 'gf_squint',
          text: '...Why are you smiling like a Pokemon trainer who picked Squirtle?',
          pitch: 600
        },
        {
          speaker: 'You',
          portrait: 'me_cool',
          text: 'Steer into the big splashes and waterfalls for Water-Type Bonus points! Hold tight!',
          pitch: 450
        }
      ],
      () => {
        this.playing = true;
        this.controls.show();
        this.showCheerLine('Just sit in front and chill!');
      }
    );
  }

  private drawRiverEnvironment(): void {
    // River water
    this.add.rectangle(320, 180, 640, 360, 0x0284c7);
    // Jungle banks
    this.add.rectangle(52, 180, 104, 360, 0x15803d).setDepth(5);
    this.add.rectangle(588, 180, 104, 360, 0x15803d).setDepth(5);
    this.add.rectangle(106, 180, 8, 360, 0xb45309).setDepth(5);
    this.add.rectangle(534, 180, 8, 360, 0xb45309).setDepth(5);

    // Scrolling water foam streaks
    for (let i = 0; i < 24; i++) {
      const rx = Phaser.Math.Between(126, 514);
      const ry = Phaser.Math.Between(28, 360);
      const line = this.add.rectangle(rx, ry, 4, Phaser.Math.Between(16, 32), 0x7dd3fc, 0.45);
      this.riverLines.push(line);
    }

    // Scrolling palm trees along banks
    for (let i = 0; i < 8; i++) {
      const x = i % 2 === 0 ? Phaser.Math.Between(26, 74) : Phaser.Math.Between(566, 614);
      const y = (i * 54) % 380;
      const tree = this.add.image(x, y, 'palm_tree').setDisplaySize(34, 44).setDepth(8);
      this.bankTrees.push(tree);
    }
  }

  private createGfReactionHud(): void {
    this.gfFrame = this.add.container(this.gfFrameBase.x, this.gfFrameBase.y).setDepth(800);
    const bg = this.add.rectangle(0, 0, 74, 84, 0x2b1810).setStrokeStyle(3, 0xf4d58d);
    const inner = this.add.rectangle(0, -6, 62, 62, 0xfde2e4);
    this.gfPortrait = this.add.image(0, -6, 'gf_happy').setDisplaySize(58, 58);
    this.gfStatusText = this.add
      .text(0, 32, 'CHILL', {
        fontFamily: 'Courier New, monospace',
        fontSize: '9px',
        fontStyle: 'bold',
        color: '#a7f3d0'
      })
      .setOrigin(0.5);

    this.gfFrame.add([bg, inner, this.gfPortrait, this.gfStatusText]);
  }

  private updateGfReaction(): void {
    let key = 'gf_happy';
    let label = 'CHILL';
    let color = '#a7f3d0';
    let shake = 0;

    if (this.soakCount >= 7) {
      key = 'gf_absolute_terror';
      label = 'TERROR!!';
      color = '#fca5a5';
      shake = 3.2;
    } else if (this.soakCount >= 4) {
      key = 'gf_terrified';
      label = 'SOAKED!';
      color = '#fdba74';
      shake = 1.8;
    } else if (this.soakCount >= 1) {
      key = 'gf_mildly_nervous';
      label = 'NERVOUS';
      color = '#fde047';
      shake = 0.7;
    }

    if (this.gfPortrait.texture.key !== key) {
      this.gfPortrait.setTexture(key).setDisplaySize(58, 58);
    }
    this.gfStatusText.setText(label).setColor(color);

    if (shake > 0) {
      this.gfFrame.setPosition(
        this.gfFrameBase.x + (Math.random() - 0.5) * shake * 2,
        this.gfFrameBase.y + (Math.random() - 0.5) * shake * 2
      );
    } else {
      this.gfFrame.setPosition(this.gfFrameBase.x, this.gfFrameBase.y);
    }
  }

  private showCheerLine(text: string): void {
    this.cheerBubble.setText(text).setVisible(true);
    this.cheerTimer = 2.1;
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
    let tex = 'splash';
    let w = 32;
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

  public update(_time: number, deltaMs: number): void {
    const dt = deltaMs / 1000;

    // Scroll water & trees even gently during intro for life
    const scrollSpeed = this.playing ? 155 + this.dashBoost : 55;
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

    if (!this.playing) return;

    this.timeLeft = Math.max(0, this.timeLeft - dt);
    this.setHeaderStatus(`TIME ${Math.ceil(this.timeLeft)}s | PTS ${this.score}`);

    // Raft steering
    const vec = this.controls.getVector();
    if (this.controls.consumeJustPressedA()) {
      this.dashBoost = 95;
      SoundFX.splash();
      this.showCheerLine(Phaser.Utils.Array.GetRandom(this.cheerLines));
    }
    this.dashBoost = Math.max(0, this.dashBoost - 140 * dt);

    const targetVx = vec.x * 235;
    this.raftVx = Phaser.Math.Linear(this.raftVx, targetVx, Math.min(1, dt * 10));
    this.raft.x = Phaser.Math.Clamp(this.raft.x + this.raftVx * dt, 134, 506);
    this.raft.y = Phaser.Math.Clamp(this.raft.y + vec.y * 120 * dt, 185, 308);
    this.raft.setRotation(this.raftVx * 0.0012);

    if (this.cheerTimer > 0) {
      this.cheerTimer -= dt;
      this.cheerBubble.setPosition(this.raft.x, this.raft.y - 38);
      if (this.cheerTimer <= 0) this.cheerBubble.setVisible(false);
    }

    // Spawn river items
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnRiverItem();
      this.spawnTimer = 0.62;
    }

    // Update & collide items
    for (let i = this.items.length - 1; i >= 0; i--) {
      const item = this.items[i];
      item.sprite.y += (item.speedY + this.dashBoost * 0.6) * dt;

      if (!item.collected) {
        const hitDist = item.kind === 'waterfall' ? 38 : 26;
        const dist = Phaser.Math.Distance.Between(this.raft.x, this.raft.y, item.sprite.x, item.sprite.y);
        if (dist < hitDist) {
          item.collected = true;
          if (item.kind === 'splash' || item.kind === 'waterfall') {
            const pts = item.kind === 'waterfall' ? 35 : 15;
            this.score += pts;
            this.soakCount++;
            SoundFX.splash();
            this.spawnFloatingScore(
              item.sprite.x,
              item.sprite.y,
              item.kind === 'waterfall' ? 'WATER-TYPE MEGA! +35' : 'SPLASH! +15',
              '#fde047'
            );
            this.showCheerLine(Phaser.Utils.Array.GetRandom(this.cheerLines));
            this.cameras.main.shake(110, 0.005);
            item.sprite.setAlpha(0.35);
          } else {
            // Rock bonk: zero Game Over, just funny bounce!
            this.rockHits++;
            SoundFX.bump();
            this.raftVx = this.raft.x < item.sprite.x ? -240 : 240;
            this.spawnFloatingScore(item.sprite.x, item.sprite.y, 'BONK! Oops!', '#fca5a5');
            this.showCheerLine('Just a minor river speedbump!');
            this.cameras.main.shake(140, 0.008);
          }
        }
      }

      if (item.sprite.y > 400) {
        item.sprite.destroy();
        this.items.splice(i, 1);
      }
    }

    this.updateGfReaction();

    if (this.timeLeft <= 0) {
      this.finishChapter();
    }
  }

  private finishChapter(): void {
    this.playing = false;
    this.controls.hide();
    this.gfFrame.setPosition(this.gfFrameBase.x, this.gfFrameBase.y);

    const usedAlt = this.score < 90;
    const endLines = usedAlt
      ? [
          {
            speaker: 'Girlfriend',
            portrait: this.soakCount > 0 ? 'gf_mildly_nervous' : 'gf_squint',
            text: `We bumped ${this.rockHits} rocks sideways and somehow dodged half the waves...`,
            pitch: 610
          },
          {
            speaker: 'You',
            portrait: 'me_happy',
            text: 'Hey! Nobody fell out AND we survived as a team. Best co-pilot ever!',
            pitch: 450
          },
          {
            speaker: 'Girlfriend',
            portrait: 'gf_happy',
            text: 'Okay fine, that was hilarious. Keep the tiny paddle as evidence.',
            pitch: 620
          }
        ]
      : [
          {
            speaker: 'Girlfriend',
            portrait: 'gf_absolute_terror',
            text: '"JUST SIT IN FRONT AND CHILL" HE SAID!! MY EYEBROWS ARE STILL UNDERWATER!!',
            pitch: 650
          },
          {
            speaker: 'You',
            portrait: 'me_cool',
            text: `${this.score} Water-Type points! Honestly, we crushed those rapids!`,
            pitch: 450
          },
          {
            speaker: 'Girlfriend',
            portrait: 'gf_blush',
            text: '...Ugh, why am I still laughing? Give me a towel before I freeze!',
            pitch: 600
          }
        ];

    this.dialogue.showSequence(endLines, () => {
      this.scene.start('PhotoRevealScene', {
        chapterId: 'ch1',
        usedAltEnding: usedAlt,
        summaryStat: `Water-Type Score: ${this.score} pts | Splashes: ${this.soakCount}`
      });
    });
  }
}
