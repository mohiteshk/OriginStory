import Phaser from 'phaser';
import { resolvePortraitKey } from '../data/characters';
import type { DialogueLine } from './DialogueSystem';

export interface ChatFeedOptions {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  title?: string;
  depth?: number;
  minIntervalMs?: number;
  maxQueue?: number;
  emptyText?: string;
  visible?: boolean;
}

interface ChatEntry {
  container: Phaser.GameObjects.Container;
  height: number;
  targetY: number;
}

export class ChatFeed {
  private scene: Phaser.Scene;
  private root: Phaser.GameObjects.Container;
  private messageLayer: Phaser.GameObjects.Container;
  private emptyHint: Phaser.GameObjects.Text;
  private liveDot: Phaser.GameObjects.Arc;
  private liveTween?: Phaser.Tweens.Tween;

  private readonly panelX: number;
  private readonly panelY: number;
  private readonly panelWidth: number;
  private readonly panelHeight: number;
  private readonly headerHeight = 18;
  private readonly innerPad = 4;
  private readonly rowGap = 5;
  private readonly avatarSize = 20;
  private readonly minIntervalMs: number;
  private readonly maxQueue: number;

  private entries: ChatEntry[] = [];
  private queue: DialogueLine[] = [];
  private lastEnqueuedKey: string | null = null;
  private lastDisplayedAt = -99999;
  private drainTimer?: Phaser.Time.TimerEvent;
  private destroyed = false;

  constructor(scene: Phaser.Scene, options: ChatFeedOptions = {}) {
    this.scene = scene;
    this.panelX = options.x ?? 4;
    this.panelY = options.y ?? 32;
    this.panelWidth = options.width ?? 122;
    this.panelHeight = options.height ?? 198;
    this.minIntervalMs = options.minIntervalMs ?? 650;
    this.maxQueue = options.maxQueue ?? 4;

    const depth = options.depth ?? 790;
    const title = options.title ?? 'RAFT CHAT';

    this.root = scene.add
      .container(this.panelX, this.panelY)
      .setDepth(depth)
      .setScrollFactor(0);

    // Translucent rounded panel backdrop (non-interactive so gameplay touches pass through)
    const bgGfx = scene.add.graphics();
    bgGfx.fillStyle(0x0f172a, 0.74);
    bgGfx.fillRoundedRect(0, 0, this.panelWidth, this.panelHeight, 7);
    bgGfx.fillStyle(0x1e293b, 0.92);
    bgGfx.fillRoundedRect(0, 0, this.panelWidth, this.headerHeight, {
      tl: 7,
      tr: 7,
      bl: 0,
      br: 0
    });
    bgGfx.lineStyle(1.5, 0xf4d58d, 0.65);
    bgGfx.strokeRoundedRect(0, 0, this.panelWidth, this.panelHeight, 7);
    bgGfx.lineStyle(1, 0x334155, 0.9);
    bgGfx.lineBetween(1, this.headerHeight, this.panelWidth - 1, this.headerHeight);

    this.liveDot = scene.add.circle(9, this.headerHeight / 2, 2.8, 0x4ade80, 1);
    this.liveTween = scene.tweens.add({
      targets: this.liveDot,
      alpha: 0.35,
      duration: 900,
      yoyo: true,
      repeat: -1
    });

    const titleText = scene.add
      .text(16, this.headerHeight / 2, title, {
        fontFamily: 'Courier New, monospace',
        fontSize: '8px',
        fontStyle: 'bold',
        color: '#f8fafc'
      })
      .setOrigin(0, 0.5);

    this.emptyHint = scene.add
      .text(
        this.panelWidth / 2,
        this.headerHeight + (this.panelHeight - this.headerHeight) / 2,
        options.emptyText ?? 'Chat is quiet...\nmake a splash!',
        {
          fontFamily: 'Arial, Helvetica, sans-serif',
          fontSize: '7.5px',
          color: '#94a3b8',
          align: 'center',
          lineSpacing: 2
        }
      )
      .setOrigin(0.5);

    this.messageLayer = scene.add.container(0, 0);

    this.root.add([bgGfx, this.liveDot, titleText, this.emptyHint, this.messageLayer]);

    if (options.visible === false) {
      this.root.setVisible(false);
    }

    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.destroy();
    });
  }

  public show(): void {
    if (this.destroyed) return;
    this.root.setVisible(true);
  }

  public hide(): void {
    if (this.destroyed) return;
    this.root.setVisible(false);
  }

  public clear(): void {
    if (this.drainTimer) {
      this.drainTimer.remove(false);
      this.drainTimer = undefined;
    }
    this.queue = [];
    this.lastEnqueuedKey = null;
    this.lastDisplayedAt = -99999;

    for (const entry of this.entries) {
      entry.container.destroy();
    }
    this.entries = [];
    this.emptyHint.setVisible(true);
  }

  /**
   * Enqueues a message for the side chat feed.
   * Returns false if suppressed as a consecutive duplicate.
   */
  public pushMessage(line: DialogueLine): boolean {
    if (this.destroyed) return false;
    const normalizedText = line.text.trim();
    if (!normalizedText) return false;

    const msgKey = `${line.speaker}::${normalizedText.toLowerCase()}`;
    if (this.lastEnqueuedKey === msgKey) {
      return false;
    }
    this.lastEnqueuedKey = msgKey;

    if (this.queue.length >= this.maxQueue) {
      this.queue.shift();
    }
    this.queue.push({ ...line, text: normalizedText });
    this.scheduleDrain();
    return true;
  }

  private scheduleDrain(): void {
    if (this.destroyed || this.drainTimer || this.queue.length === 0) return;

    const elapsed = this.scene.time.now - this.lastDisplayedAt;
    const waitMs = Math.max(0, this.minIntervalMs - elapsed);

    if (waitMs <= 0) {
      this.displayNext();
      if (this.queue.length > 0) {
        this.drainTimer = this.scene.time.delayedCall(this.minIntervalMs, () => {
          this.drainTimer = undefined;
          this.scheduleDrain();
        });
      }
    } else {
      this.drainTimer = this.scene.time.delayedCall(waitMs, () => {
        this.drainTimer = undefined;
        this.scheduleDrain();
      });
    }
  }

  private displayNext(): void {
    if (this.destroyed || this.queue.length === 0) return;
    const line = this.queue.shift()!;
    this.lastDisplayedAt = this.scene.time.now;
    this.emptyHint.setVisible(false);

    const entry = this.buildMessageEntry(line);
    this.messageLayer.add(entry.container);
    this.entries.push(entry);

    this.reflowEntries(entry);
  }

  private buildMessageEntry(line: DialogueLine): ChatEntry {
    const isMe = line.speaker === 'me';
    const isNarrator = line.speaker === 'narrator';
    const rowWidth = this.panelWidth - this.innerPad * 2;
    const avatarSize = this.avatarSize;
    const gap = 3;
    const bubblePadX = 5;
    const bubblePadY = 4;

    const portraitKey =
      !isNarrator && line.portrait && this.scene.textures.exists(line.portrait)
        ? line.portrait
        : resolvePortraitKey(line.speaker, line.expr);
    const hasPortrait = Boolean(portraitKey && this.scene.textures.exists(portraitKey));

    const maxBubbleW = hasPortrait ? rowWidth - avatarSize - gap : rowWidth - 4;
    const wrapW = Math.max(40, maxBubbleW - bubblePadX * 2);

    const container = this.scene.add.container(0, 0);

    const textColor = isNarrator ? '#f8fafc' : isMe ? '#0f172a' : '#2b1810';
    const bodyText = this.scene.add.text(0, 0, line.text, {
      fontFamily: 'Arial, Helvetica, sans-serif',
      fontSize: '7.5px',
      fontStyle: 'bold',
      color: textColor,
      wordWrap: { width: wrapW, useAdvancedWrap: true },
      lineSpacing: 1.5
    });

    const bubbleW = Math.min(maxBubbleW, Math.max(24, Math.ceil(bodyText.width) + bubblePadX * 2));
    const bubbleH = Math.max(avatarSize, Math.ceil(bodyText.height) + bubblePadY * 2);

    const bubbleGfx = this.scene.add.graphics();
    const fillHex = isNarrator ? 0x334155 : isMe ? 0xdcfce7 : 0xfff1f2;
    const strokeHex = isNarrator ? 0x64748b : isMe ? 0x4ade80 : 0xfda4af;

    let bubbleX: number;
    let avatarX: number | null = null;

    if (!hasPortrait) {
      bubbleX = this.innerPad + (rowWidth - bubbleW) / 2;
    } else if (isMe) {
      avatarX = this.panelWidth - this.innerPad - avatarSize / 2;
      bubbleX = this.panelWidth - this.innerPad - avatarSize - gap - bubbleW;
    } else {
      avatarX = this.innerPad + avatarSize / 2;
      bubbleX = this.innerPad + avatarSize + gap;
    }

    bubbleGfx.fillStyle(fillHex, 0.96);
    bubbleGfx.fillRoundedRect(bubbleX, 0, bubbleW, bubbleH, 5);
    bubbleGfx.lineStyle(1, strokeHex, 0.95);
    bubbleGfx.strokeRoundedRect(bubbleX, 0, bubbleW, bubbleH, 5);

    const textY = Math.max(bubblePadY, (bubbleH - bodyText.height) / 2);
    bodyText.setPosition(bubbleX + bubblePadX, textY);

    container.add([bubbleGfx, bodyText]);

    if (hasPortrait && portraitKey && avatarX !== null) {
      const avatarY = bubbleH - avatarSize / 2;
      const frameGfx = this.scene.add.graphics();
      frameGfx.fillStyle(0x1e293b, 1);
      frameGfx.fillRoundedRect(
        avatarX - avatarSize / 2 - 1,
        avatarY - avatarSize / 2 - 1,
        avatarSize + 2,
        avatarSize + 2,
        4
      );
      frameGfx.lineStyle(1.2, strokeHex, 1);
      frameGfx.strokeRoundedRect(
        avatarX - avatarSize / 2 - 1,
        avatarY - avatarSize / 2 - 1,
        avatarSize + 2,
        avatarSize + 2,
        4
      );

      const portrait = this.scene.add
        .image(avatarX, avatarY, portraitKey)
        .setDisplaySize(avatarSize - 1, avatarSize - 1)
        .setFlipX(isMe);

      container.add([frameGfx, portrait]);
    }

    return {
      container,
      height: bubbleH,
      targetY: 0
    };
  }

  private reflowEntries(newest: ChatEntry): void {
    const viewportTop = this.headerHeight + 4;
    const viewportBottom = this.panelHeight - 5;

    let cursorY = viewportBottom;
    const keep: ChatEntry[] = [];
    const evict: ChatEntry[] = [];

    for (let i = this.entries.length - 1; i >= 0; i--) {
      const entry = this.entries[i];
      const topY = cursorY - entry.height;
      if (keep.length === 0 || topY >= viewportTop) {
        entry.targetY = topY;
        keep.unshift(entry);
        cursorY = topY - this.rowGap;
      } else {
        evict.push(entry);
      }
    }

    this.entries = keep;

    // Fade out & destroy messages pushed above the top of the viewport
    for (const old of evict) {
      this.scene.tweens.killTweensOf(old.container);
      this.scene.tweens.add({
        targets: old.container,
        y: old.container.y - 10,
        alpha: 0,
        duration: 150,
        onComplete: () => old.container.destroy()
      });
    }

    // Animate surviving & new entries cleanly
    for (const entry of this.entries) {
      this.scene.tweens.killTweensOf(entry.container);
      if (entry === newest) {
        entry.container.setPosition(0, entry.targetY + 10).setAlpha(0);
        this.scene.tweens.add({
          targets: entry.container,
          y: entry.targetY,
          alpha: 1,
          duration: 180,
          ease: 'Cubic.Out'
        });
      } else {
        this.scene.tweens.add({
          targets: entry.container,
          y: entry.targetY,
          duration: 170,
          ease: 'Quad.Out'
        });
      }
    }
  }

  public destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    if (this.drainTimer) {
      this.drainTimer.remove(false);
      this.drainTimer = undefined;
    }
    if (this.liveTween) {
      this.liveTween.stop();
      this.liveTween = undefined;
    }
    for (const entry of this.entries) {
      entry.container.destroy();
    }
    this.entries = [];
    this.queue = [];
    this.root.destroy();
  }
}
