import Phaser from 'phaser';
import { SoundFX } from '../audio/SoundFX';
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
  private history: DialogueLine[] = [];
  private lastEnqueuedKey: string | null = null;
  private lastDisplayedAt = -99999;
  private drainTimer?: Phaser.Time.TimerEvent;
  private reviewOverlay?: Phaser.GameObjects.Container;
  private reviewCleanup?: () => void;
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
    this.history = [];
    this.lastEnqueuedKey = null;
    this.lastDisplayedAt = -99999;
    this.closeReviewOverlay();

    for (const entry of this.entries) {
      entry.container.destroy();
    }
    this.entries = [];
    this.emptyHint.setVisible(true);
  }

  public getHistory(): DialogueLine[] {
    return this.history.map((line) => ({ ...line }));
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
    const cleanLine = { ...line, text: normalizedText };
    this.history.push(cleanLine);
    this.queue.push(cleanLine);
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
    this.closeReviewOverlay();
    if (this.liveTween) {
      this.liveTween.stop();
      this.liveTween = undefined;
    }
    for (const entry of this.entries) {
      entry.container.destroy();
    }
    this.entries = [];
    this.queue = [];
    this.history = [];
    this.root.destroy();
  }

  /**
   * Opens a centered, scrollable recap of the full chat history so the player
   * can read every message at their own pace before continuing.
   */
  public openReviewOverlay(
    onContinue: () => void,
    options: { title?: string; buttonLabel?: string } = {}
  ): void {
    if (this.destroyed) {
      onContinue();
      return;
    }
    this.closeReviewOverlay();
    this.hide();

    // Stop pending live queue drains now that we're showing the full log
    if (this.drainTimer) {
      this.drainTimer.remove(false);
      this.drainTimer = undefined;
    }
    this.queue = [];

    const messages = this.getHistory();
    const cardW = 392;
    const cardH = 278;
    const cardX = 320 - cardW / 2;
    const cardY = 48;
    const headerH = 28;
    const footerH = 38;
    const viewTop = headerH + 8;
    const viewBottom = cardH - footerH - 8;
    const viewH = viewBottom - viewTop;
    const rowGap = 6;
    const padX = 12;
    const avatarSize = 24;

    const overlay = this.scene.add.container(0, 0).setDepth(1050).setScrollFactor(0);
    this.reviewOverlay = overlay;

    // Dim below the chapter header bar (y > 28) so Menu / Pause / SFX stay usable
    const dimmer = this.scene.add
      .rectangle(320, 194, 640, 332, 0x0f172a, 0.7)
      .setInteractive();

    const card = this.scene.add.container(cardX, cardY);

    const cardBg = this.scene.add.graphics();
    cardBg.fillStyle(0x000000, 0.42);
    cardBg.fillRoundedRect(3, 3, cardW, cardH, 10);
    cardBg.fillStyle(0x0f172a, 0.96);
    cardBg.fillRoundedRect(0, 0, cardW, cardH, 10);
    cardBg.fillStyle(0x1e293b, 1);
    cardBg.fillRoundedRect(0, 0, cardW, headerH, { tl: 10, tr: 10, bl: 0, br: 0 });
    cardBg.lineStyle(2, 0xf4d58d, 0.9);
    cardBg.strokeRoundedRect(0, 0, cardW, cardH, 10);
    cardBg.lineStyle(1, 0x334155, 1);
    cardBg.lineBetween(2, headerH, cardW - 2, headerH);
    cardBg.lineBetween(2, cardH - footerH, cardW - 2, cardH - footerH);

    const headerTitle = this.scene.add
      .text(14, headerH / 2, options.title ?? 'RAFT CHAT LOG', {
        fontFamily: 'Courier New, monospace',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#fff6e5'
      })
      .setOrigin(0, 0.5);

    const countText = this.scene.add
      .text(
        cardW - 14,
        headerH / 2,
        `${messages.length} ${messages.length === 1 ? 'MSG' : 'MSGS'}`,
        {
          fontFamily: 'Courier New, monospace',
          fontSize: '9px',
          fontStyle: 'bold',
          color: '#93c5fd'
        }
      )
      .setOrigin(1, 0.5);

    const listLayer = this.scene.add.container(0, 0);
    card.add([cardBg, headerTitle, countText, listLayer]);

    // Build message entries sized for the wide recap card
    const built: Array<{ container: Phaser.GameObjects.Container; height: number }> = [];
    const usableW = cardW - padX * 2 - 22; // leave room for scrollbar/arrows on right

    if (messages.length === 0) {
      const empty = this.scene.add
        .text(cardW / 2, viewTop + viewH / 2, 'No messages this run!\nMake more splashes next time!', {
          fontFamily: 'Arial, Helvetica, sans-serif',
          fontSize: '10px',
          fontStyle: 'bold',
          color: '#94a3b8',
          align: 'center',
          lineSpacing: 4
        })
        .setOrigin(0.5);
      listLayer.add(empty);
    } else {
      for (const line of messages) {
        const builtRow = this.buildReviewRow(line, padX, usableW, avatarSize);
        listLayer.add(builtRow.container);
        built.push(builtRow);
      }
    }

    // Track row-snapped top index so messages are never half-clipped at any HD_SCALE
    let firstIdx = 0;

    const computeMaxStartIdx = (): number => {
      if (built.length === 0) return 0;
      let acc = 0;
      let idx = built.length - 1;
      while (idx >= 0) {
        const needed = acc === 0 ? built[idx].height : built[idx].height + rowGap;
        if (acc + needed > viewH) {
          return Math.min(built.length - 1, idx + 1);
        }
        acc += needed;
        idx--;
      }
      return 0;
    };

    const maxStartIdx = computeMaxStartIdx();

    const upBtn = this.scene.add
      .text(cardW - 14, viewTop + 10, '▲', {
        fontFamily: 'Courier New, monospace',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#f4d58d',
        backgroundColor: '#1e293b',
        padding: { x: 4, y: 2 }
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });

    const downBtn = this.scene.add
      .text(cardW - 14, viewBottom - 10, '▼', {
        fontFamily: 'Courier New, monospace',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#f4d58d',
        backgroundColor: '#1e293b',
        padding: { x: 4, y: 2 }
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });

    const trackTop = viewTop + 26;
    const trackBottom = viewBottom - 26;
    const trackHeight = Math.max(16, trackBottom - trackTop);
    const scrollTrack = this.scene.add.rectangle(cardW - 14, (trackTop + trackBottom) / 2, 4, trackHeight, 0x334155);
    const scrollThumb = this.scene.add.rectangle(cardW - 14, trackTop, 6, Math.max(14, trackHeight / Math.max(1, maxStartIdx + 1)), 0xf4d58d);

    const hasScroll = maxStartIdx > 0;
    upBtn.setVisible(hasScroll);
    downBtn.setVisible(hasScroll);
    scrollTrack.setVisible(hasScroll);
    scrollThumb.setVisible(hasScroll);

    const hintText = this.scene.add
      .text(
        14,
        cardH - footerH / 2,
        hasScroll ? 'Scroll to read all messages' : 'Take a moment to read!',
        {
          fontFamily: 'Arial, Helvetica, sans-serif',
          fontSize: '8.5px',
          color: '#cbd5e1'
        }
      )
      .setOrigin(0, 0.5);

    const renderList = () => {
      firstIdx = Phaser.Math.Clamp(firstIdx, 0, maxStartIdx);
      let cursorY = viewTop;
      let started = false;

      for (let i = 0; i < built.length; i++) {
        const item = built[i];
        if (i < firstIdx) {
          item.container.setVisible(false);
          continue;
        }
        const y = started ? cursorY + rowGap : cursorY;
        if (started && y + item.height > viewBottom) {
          item.container.setVisible(false);
        } else {
          item.container.setVisible(true).setPosition(0, y);
          cursorY = y + item.height;
          started = true;
        }
      }

      if (hasScroll) {
        const ratio = maxStartIdx === 0 ? 0 : firstIdx / maxStartIdx;
        const thumbH = Math.max(16, trackHeight * Math.min(1, (built.length - maxStartIdx) / Math.max(1, built.length)));
        scrollThumb.setSize(6, thumbH);
        const travel = Math.max(0, trackHeight - thumbH);
        scrollThumb.setY(trackTop + thumbH / 2 + ratio * travel);
        upBtn.setAlpha(firstIdx > 0 ? 1 : 0.35);
        downBtn.setAlpha(firstIdx < maxStartIdx ? 1 : 0.35);
      }
    };

    const stepScroll = (delta: number) => {
      if (!hasScroll) return;
      const next = Phaser.Math.Clamp(firstIdx + delta, 0, maxStartIdx);
      if (next !== firstIdx) {
        firstIdx = next;
        renderList();
      }
    };

    upBtn.on('pointerdown', () => {
      SoundFX.tap();
      stepScroll(-1);
    });
    downBtn.on('pointerdown', () => {
      SoundFX.tap();
      stepScroll(1);
    });

    // Continue button
    const continueBtnBg = this.scene.add
      .rectangle(cardW - 76, cardH - footerH / 2, 128, 24, 0x166534)
      .setStrokeStyle(2, 0x4ade80)
      .setInteractive({ useHandCursor: true });
    const continueBtnTxt = this.scene.add
      .text(cardW - 76, cardH - footerH / 2, options.buttonLabel ?? 'CONTINUE >>', {
        fontFamily: 'Courier New, monospace',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#ecfdf5'
      })
      .setOrigin(0.5);

    const armAt = this.scene.time.now + 350;
    let dismissed = false;
    const finish = () => {
      if (dismissed) return;
      if (this.scene.time.now < armAt) return;
      dismissed = true;
      SoundFX.tap();
      this.closeReviewOverlay();
      onContinue();
    };

    continueBtnBg.on('pointerover', () => {
      continueBtnBg.setScale(1.03);
      continueBtnTxt.setScale(1.03);
    });
    continueBtnBg.on('pointerout', () => {
      continueBtnBg.setScale(1);
      continueBtnTxt.setScale(1);
    });
    continueBtnBg.on('pointerdown', () => {
      finish();
    });

    card.add([upBtn, downBtn, scrollTrack, scrollThumb, hintText, continueBtnBg, continueBtnTxt]);
    overlay.add([dimmer, card]);

    // Default scroll position: start at the top so player reads the whole conversation once in order
    firstIdx = 0;
    renderList();

    // Mouse wheel & touch drag scrolling + keyboard shortcuts
    const onWheel = (
      _pointer: Phaser.Input.Pointer,
      _gos: Phaser.GameObjects.GameObject[],
      _dx: number,
      dy: number
    ) => {
      if (Math.abs(dy) < 4) return;
      stepScroll(dy > 0 ? 1 : -1);
    };

    let dragStartY: number | null = null;
    const onPointerDown = (pointer: Phaser.Input.Pointer) => {
      const wp = this.scene.cameras.main.getWorldPoint(pointer.x, pointer.y);
      if (wp.x >= cardX && wp.x <= cardX + cardW && wp.y >= cardY + viewTop && wp.y <= cardY + viewBottom) {
        dragStartY = wp.y;
      }
    };
    const onPointerMove = (pointer: Phaser.Input.Pointer) => {
      if (dragStartY === null || !pointer.isDown) return;
      const wp = this.scene.cameras.main.getWorldPoint(pointer.x, pointer.y);
      const dy = dragStartY - wp.y;
      if (Math.abs(dy) >= 24) {
        stepScroll(dy > 0 ? 1 : -1);
        dragStartY = wp.y;
      }
    };
    const onPointerUp = () => {
      dragStartY = null;
    };

    const kb = this.scene.input.keyboard;
    const onKeyDown = (event: KeyboardEvent) => {
      if (!this.scene.scene.isActive(this.scene.scene.key)) return;
      if (event.code === 'ArrowUp' || event.code === 'KeyW') {
        event.preventDefault();
        stepScroll(-1);
      } else if (event.code === 'ArrowDown' || event.code === 'KeyS') {
        event.preventDefault();
        stepScroll(1);
      } else if (!event.repeat && (event.code === 'Space' || event.code === 'Enter' || event.code === 'KeyZ')) {
        event.preventDefault();
        finish();
      }
    };

    this.scene.input.on('wheel', onWheel);
    this.scene.input.on('pointerdown', onPointerDown);
    this.scene.input.on('pointermove', onPointerMove);
    this.scene.input.on('pointerup', onPointerUp);
    this.scene.input.on('pointerupoutside', onPointerUp);
    kb?.on('keydown', onKeyDown);

    this.reviewCleanup = () => {
      this.scene.input.off('wheel', onWheel);
      this.scene.input.off('pointerdown', onPointerDown);
      this.scene.input.off('pointermove', onPointerMove);
      this.scene.input.off('pointerup', onPointerUp);
      this.scene.input.off('pointerupoutside', onPointerUp);
      kb?.off('keydown', onKeyDown);
    };

    // Subtle pop-in animation
    card.setScale(0.96).setAlpha(0);
    this.scene.tweens.add({
      targets: card,
      scale: 1,
      alpha: 1,
      duration: 200,
      ease: 'Back.Out'
    });
  }

  private buildReviewRow(
    line: DialogueLine,
    leftPad: number,
    usableW: number,
    avatarSize: number
  ): { container: Phaser.GameObjects.Container; height: number } {
    const isMe = line.speaker === 'me';
    const isNarrator = line.speaker === 'narrator';
    const gap = 6;
    const bubblePadX = 8;
    const bubblePadY = 5;

    const portraitKey =
      !isNarrator && line.portrait && this.scene.textures.exists(line.portrait)
        ? line.portrait
        : resolvePortraitKey(line.speaker, line.expr);
    const hasPortrait = Boolean(portraitKey && this.scene.textures.exists(portraitKey));

    const maxBubbleW = hasPortrait ? usableW - avatarSize - gap - 22 : usableW - 12;
    const wrapW = Math.max(80, maxBubbleW - bubblePadX * 2);

    const container = this.scene.add.container(0, 0);
    const bodyText = this.scene.add.text(0, 0, line.text, {
      fontFamily: 'Arial, Helvetica, sans-serif',
      fontSize: '9px',
      fontStyle: 'bold',
      color: isNarrator ? '#f8fafc' : isMe ? '#0f172a' : '#2b1810',
      wordWrap: { width: wrapW, useAdvancedWrap: true },
      lineSpacing: 2
    });

    const bubbleW = Math.min(maxBubbleW, Math.max(44, Math.ceil(bodyText.width) + bubblePadX * 2));
    const bubbleH = Math.max(avatarSize, Math.ceil(bodyText.height) + bubblePadY * 2);

    const fillHex = isNarrator ? 0x334155 : isMe ? 0xdcfce7 : 0xfff1f2;
    const strokeHex = isNarrator ? 0x64748b : isMe ? 0x4ade80 : 0xfda4af;

    let bubbleX: number;
    let avatarX: number | null = null;
    if (!hasPortrait) {
      bubbleX = leftPad + (usableW - bubbleW) / 2;
    } else if (isMe) {
      avatarX = leftPad + usableW - avatarSize / 2;
      bubbleX = leftPad + usableW - avatarSize - gap - bubbleW;
    } else {
      avatarX = leftPad + avatarSize / 2;
      bubbleX = leftPad + avatarSize + gap;
    }

    const bubbleGfx = this.scene.add.graphics();
    bubbleGfx.fillStyle(fillHex, 0.98);
    bubbleGfx.fillRoundedRect(bubbleX, 0, bubbleW, bubbleH, 6);
    bubbleGfx.lineStyle(1.2, strokeHex, 1);
    bubbleGfx.strokeRoundedRect(bubbleX, 0, bubbleW, bubbleH, 6);

    bodyText.setPosition(bubbleX + bubblePadX, Math.max(bubblePadY, (bubbleH - bodyText.height) / 2));
    container.add([bubbleGfx, bodyText]);

    if (hasPortrait && portraitKey && avatarX !== null) {
      const avatarY = bubbleH - avatarSize / 2;
      const frameGfx = this.scene.add.graphics();
      frameGfx.fillStyle(0x1e293b, 1);
      frameGfx.fillRoundedRect(
        avatarX - avatarSize / 2 - 1.5,
        avatarY - avatarSize / 2 - 1.5,
        avatarSize + 3,
        avatarSize + 3,
        5
      );
      frameGfx.lineStyle(1.4, strokeHex, 1);
      frameGfx.strokeRoundedRect(
        avatarX - avatarSize / 2 - 1.5,
        avatarY - avatarSize / 2 - 1.5,
        avatarSize + 3,
        avatarSize + 3,
        5
      );
      const portrait = this.scene.add
        .image(avatarX, avatarY, portraitKey)
        .setDisplaySize(avatarSize - 1, avatarSize - 1)
        .setFlipX(isMe);
      container.add([frameGfx, portrait]);
    }

    return { container, height: bubbleH };
  }

  private closeReviewOverlay(): void {
    if (this.reviewCleanup) {
      this.reviewCleanup();
      this.reviewCleanup = undefined;
    }
    if (this.reviewOverlay) {
      this.reviewOverlay.destroy();
      this.reviewOverlay = undefined;
    }
  }
}
