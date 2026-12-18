import Phaser from 'phaser';

export interface TouchControlsOptions {
  aLabel?: string;
  bLabel?: string;
  showB?: boolean;
  visible?: boolean;
}

export class TouchControls {
  private scene: Phaser.Scene;
  private container: Phaser.GameObjects.Container;
  private dpadContainer: Phaser.GameObjects.Container;

  // D-Pad visual elements
  private dpadCenter = { x: 76, y: 286 };
  private dpadRadius = 44;
  private dpadKnob: Phaser.GameObjects.Arc;
  private dpadHighlightUp: Phaser.GameObjects.Triangle;
  private dpadHighlightDown: Phaser.GameObjects.Triangle;
  private dpadHighlightLeft: Phaser.GameObjects.Triangle;
  private dpadHighlightRight: Phaser.GameObjects.Triangle;

  // Action buttons
  private btnAContainer: Phaser.GameObjects.Container;
  private btnABg: Phaser.GameObjects.Arc;
  private btnASubLabel: Phaser.GameObjects.Text;
  private btnACenter = { x: 582, y: 280 };

  private btnBContainer: Phaser.GameObjects.Container;
  private btnBBg: Phaser.GameObjects.Arc;
  private btnBSubLabel: Phaser.GameObjects.Text;
  private btnBCenter = { x: 516, y: 308 };

  private buttonRadius = 26;

  // Pointer tracking for true multi-touch
  private dpadPointerId: number | null = null;
  private aPointerId: number | null = null;
  private bPointerId: number | null = null;

  private touchVec = { x: 0, y: 0 };
  private aTouchDown = false;
  private bTouchDown = false;
  private aPrevDown = false;
  private bPrevDown = false;
  private aQueuedPress = false;
  private bQueuedPress = false;

  // Keyboard bindings
  private cursors?: Phaser.Types.Input.Keyboard.CursorKeys;
  private keyW?: Phaser.Input.Keyboard.Key;
  private keyA?: Phaser.Input.Keyboard.Key;
  private keyS?: Phaser.Input.Keyboard.Key;
  private keyD?: Phaser.Input.Keyboard.Key;
  private keyZ?: Phaser.Input.Keyboard.Key;
  private keySpace?: Phaser.Input.Keyboard.Key;
  private keyEnter?: Phaser.Input.Keyboard.Key;
  private keyX?: Phaser.Input.Keyboard.Key;
  private keyShift?: Phaser.Input.Keyboard.Key;

  private enabled = true;
  private visible = true;
  private shownAt = 0;

  constructor(scene: Phaser.Scene, options: TouchControlsOptions = {}) {
    this.scene = scene;
    // Ensure enough pointers for simultaneous D-Pad + A/B multi-touch
    this.scene.input.addPointer(2);

    this.container = scene.add.container(0, 0).setDepth(900).setScrollFactor(0);

    // D-Pad outer ring & cross
    const dpadBase = scene.add.circle(this.dpadCenter.x, this.dpadCenter.y, this.dpadRadius, 0x1a1a2e, 0.55);
    dpadBase.setStrokeStyle(3, 0xf4d58d, 0.7);

    const dpadCrossH = scene.add.rectangle(this.dpadCenter.x, this.dpadCenter.y, 64, 24, 0x2b213a, 0.85);
    dpadCrossH.setStrokeStyle(2, 0x8b6f47, 0.8);
    const dpadCrossV = scene.add.rectangle(this.dpadCenter.x, this.dpadCenter.y, 24, 64, 0x2b213a, 0.85);
    dpadCrossV.setStrokeStyle(2, 0x8b6f47, 0.8);

    this.dpadHighlightUp = scene.add.triangle(this.dpadCenter.x, this.dpadCenter.y - 22, 0, 10, 6, 0, 12, 10, 0xf4d58d, 0.8);
    this.dpadHighlightDown = scene.add.triangle(this.dpadCenter.x, this.dpadCenter.y + 22, 0, 0, 12, 0, 6, 10, 0xf4d58d, 0.8);
    this.dpadHighlightLeft = scene.add.triangle(this.dpadCenter.x - 22, this.dpadCenter.y, 10, 0, 0, 6, 10, 12, 0xf4d58d, 0.8);
    this.dpadHighlightRight = scene.add.triangle(this.dpadCenter.x + 22, this.dpadCenter.y, 0, 0, 10, 6, 0, 12, 0xf4d58d, 0.8);

    this.dpadKnob = scene.add.circle(this.dpadCenter.x, this.dpadCenter.y, 14, 0xf4d58d, 0.85);
    this.dpadKnob.setStrokeStyle(2, 0x5c3d2e, 1);

    this.dpadContainer = scene.add.container(0, 0, [
      dpadBase,
      dpadCrossH,
      dpadCrossV,
      this.dpadHighlightUp,
      this.dpadHighlightDown,
      this.dpadHighlightLeft,
      this.dpadHighlightRight,
      this.dpadKnob
    ]);
    this.container.add(this.dpadContainer);

    // Button A (bottom-right primary)
    this.btnAContainer = scene.add.container(this.btnACenter.x, this.btnACenter.y);
    const btnAShadow = scene.add.circle(0, 3, this.buttonRadius, 0x3b1219, 0.85);
    this.btnABg = scene.add.circle(0, 0, this.buttonRadius, 0xe84a5f, 0.9);
    this.btnABg.setStrokeStyle(3, 0xfff6e5, 0.95);
    const btnAText = scene.add
      .text(0, -1, 'A', {
        fontFamily: 'Courier New, monospace',
        fontSize: '18px',
        fontStyle: 'bold',
        color: '#fff6e5'
      })
      .setOrigin(0.5);
    this.btnASubLabel = scene.add
      .text(0, 34, options.aLabel ?? 'ACT', {
        fontFamily: 'Courier New, monospace',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#fff6e5',
        backgroundColor: '#1a1a2ecc',
        padding: { x: 4, y: 1 }
      })
      .setOrigin(0.5);
    this.btnAContainer.add([btnAShadow, this.btnABg, btnAText, this.btnASubLabel]);

    // Button B (secondary)
    this.btnBContainer = scene.add.container(this.btnBCenter.x, this.btnBCenter.y);
    const btnBShadow = scene.add.circle(0, 3, this.buttonRadius - 3, 0x102a43, 0.85);
    this.btnBBg = scene.add.circle(0, 0, this.buttonRadius - 3, 0x3b82f6, 0.9);
    this.btnBBg.setStrokeStyle(3, 0xfff6e5, 0.95);
    const btnBText = scene.add
      .text(0, -1, 'B', {
        fontFamily: 'Courier New, monospace',
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#fff6e5'
      })
      .setOrigin(0.5);
    this.btnBSubLabel = scene.add
      .text(0, 31, options.bLabel ?? 'SPEC', {
        fontFamily: 'Courier New, monospace',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#fff6e5',
        backgroundColor: '#1a1a2ecc',
        padding: { x: 4, y: 1 }
      })
      .setOrigin(0.5);
    this.btnBContainer.add([btnBShadow, this.btnBBg, btnBText, this.btnBSubLabel]);

    if (options.showB === false) {
      this.btnBContainer.setVisible(false);
    }

    this.container.add([this.btnAContainer, this.btnBContainer]);

    this.setupKeyboard();
    this.setupPointerEvents();

    if (options.visible === false) {
      this.hide();
    }
  }

  private setupKeyboard(): void {
    const kb = this.scene.input.keyboard;
    if (!kb) return;
    this.cursors = kb.createCursorKeys();
    this.keyW = kb.addKey(Phaser.Input.Keyboard.KeyCodes.W, false);
    this.keyA = kb.addKey(Phaser.Input.Keyboard.KeyCodes.A, false);
    this.keyS = kb.addKey(Phaser.Input.Keyboard.KeyCodes.S, false);
    this.keyD = kb.addKey(Phaser.Input.Keyboard.KeyCodes.D, false);
    this.keyZ = kb.addKey(Phaser.Input.Keyboard.KeyCodes.Z, false);
    this.keySpace = kb.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE, false);
    this.keyEnter = kb.addKey(Phaser.Input.Keyboard.KeyCodes.ENTER, false);
    this.keyX = kb.addKey(Phaser.Input.Keyboard.KeyCodes.X, false);
    this.keyShift = kb.addKey(Phaser.Input.Keyboard.KeyCodes.SHIFT, false);

    // Queue fast keyboard taps so quick presses between frames are never missed
    const onKeyDown = (event: KeyboardEvent) => {
      if (!this.visible || !this.enabled || event.repeat) return;
      if (performance.now() - this.shownAt < 60) return;
      if (event.code === 'Space' || event.code === 'KeyZ' || event.code === 'Enter') {
        this.aQueuedPress = true;
      } else if (event.code === 'KeyX' || event.code === 'ShiftLeft' || event.code === 'ShiftRight') {
        this.bQueuedPress = true;
      }
    };
    kb.on('keydown', onKeyDown);
    this.scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      kb.off('keydown', onKeyDown);
    });
  }

  private setupPointerEvents(): void {
    this.scene.input.on('pointerdown', this.onPointerDown, this);
    this.scene.input.on('pointermove', this.onPointerMove, this);
    this.scene.input.on('pointerup', this.onPointerUp, this);
    this.scene.input.on('pointerupoutside', this.onPointerUp, this);
    this.scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.destroy();
    });
  }

  private toHudCoords(pointer: Phaser.Input.Pointer): { x: number; y: number } {
    const cam = this.scene.cameras.main;
    return {
      x: pointer.x / cam.zoomX,
      y: pointer.y / cam.zoomY
    };
  }

  private onPointerDown(pointer: Phaser.Input.Pointer): void {
    if (!this.visible || !this.enabled) return;
    const { x, y } = this.toHudCoords(pointer);

    const distA = Phaser.Math.Distance.Between(x, y, this.btnACenter.x, this.btnACenter.y);
    if (distA <= this.buttonRadius + 10) {
      this.aPointerId = pointer.id;
      this.aTouchDown = true;
      this.aQueuedPress = true;
      this.btnAContainer.setScale(0.92);
      this.btnABg.setFillStyle(0xff758f, 1);
      return;
    }

    if (this.btnBContainer.visible) {
      const distB = Phaser.Math.Distance.Between(x, y, this.btnBCenter.x, this.btnBCenter.y);
      if (distB <= this.buttonRadius + 8) {
        this.bPointerId = pointer.id;
        this.bTouchDown = true;
        this.bQueuedPress = true;
        this.btnBContainer.setScale(0.92);
        this.btnBBg.setFillStyle(0x60a5fa, 1);
        return;
      }
    }

    const distD = Phaser.Math.Distance.Between(x, y, this.dpadCenter.x, this.dpadCenter.y);
    if (distD <= this.dpadRadius + 22) {
      this.dpadPointerId = pointer.id;
      this.updateDpadFromPointer(pointer);
    }
  }

  private onPointerMove(pointer: Phaser.Input.Pointer): void {
    if (!this.visible || !this.enabled) return;
    if (pointer.id === this.dpadPointerId && pointer.isDown) {
      this.updateDpadFromPointer(pointer);
    }
  }

  private onPointerUp(pointer: Phaser.Input.Pointer): void {
    if (pointer.id === this.dpadPointerId) {
      this.dpadPointerId = null;
      this.touchVec.x = 0;
      this.touchVec.y = 0;
      this.updateDpadVisuals();
    }
    if (pointer.id === this.aPointerId) {
      this.aPointerId = null;
      this.aTouchDown = false;
      this.btnAContainer.setScale(1);
      this.btnABg.setFillStyle(0xe84a5f, 0.9);
    }
    if (pointer.id === this.bPointerId) {
      this.bPointerId = null;
      this.bTouchDown = false;
      this.btnBContainer.setScale(1);
      this.btnBBg.setFillStyle(0x3b82f6, 0.9);
    }
  }

  private updateDpadFromPointer(pointer: Phaser.Input.Pointer): void {
    const { x, y } = this.toHudCoords(pointer);
    const dx = x - this.dpadCenter.x;
    const dy = y - this.dpadCenter.y;
    const dist = Math.hypot(dx, dy);

    if (dist < 6) {
      this.touchVec.x = 0;
      this.touchVec.y = 0;
    } else {
      const clamped = Math.min(dist, this.dpadRadius);
      const scale = clamped / this.dpadRadius;
      this.touchVec.x = (dx / dist) * scale;
      this.touchVec.y = (dy / dist) * scale;
    }
    this.updateDpadVisuals();
  }

  private updateDpadVisuals(): void {
    const maxOffset = 22;
    this.dpadKnob.setPosition(
      this.dpadCenter.x + this.touchVec.x * maxOffset,
      this.dpadCenter.y + this.touchVec.y * maxOffset
    );
    this.dpadHighlightUp.setAlpha(this.touchVec.y < -0.25 ? 1 : 0.4);
    this.dpadHighlightDown.setAlpha(this.touchVec.y > 0.25 ? 1 : 0.4);
    this.dpadHighlightLeft.setAlpha(this.touchVec.x < -0.25 ? 1 : 0.4);
    this.dpadHighlightRight.setAlpha(this.touchVec.x > 0.25 ? 1 : 0.4);
  }

  public isPointOverControls(x: number, y: number): boolean {
    if (!this.visible) return false;
    const distD = Phaser.Math.Distance.Between(x, y, this.dpadCenter.x, this.dpadCenter.y);
    if (distD <= this.dpadRadius + 20) return true;
    const distA = Phaser.Math.Distance.Between(x, y, this.btnACenter.x, this.btnACenter.y);
    if (distA <= this.buttonRadius + 10) return true;
    if (this.btnBContainer.visible) {
      const distB = Phaser.Math.Distance.Between(x, y, this.btnBCenter.x, this.btnBCenter.y);
      if (distB <= this.buttonRadius + 8) return true;
    }
    return false;
  }

  public getVector(): { x: number; y: number } {
    if (!this.enabled) return { x: 0, y: 0 };

    let kx = 0;
    let ky = 0;

    if (this.cursors?.left.isDown || this.keyA?.isDown) kx -= 1;
    if (this.cursors?.right.isDown || this.keyD?.isDown) kx += 1;
    if (this.cursors?.up.isDown || this.keyW?.isDown) ky -= 1;
    if (this.cursors?.down.isDown || this.keyS?.isDown) ky += 1;

    if (kx !== 0 && ky !== 0) {
      const inv = 1 / Math.SQRT2;
      kx *= inv;
      ky *= inv;
    }

    if (kx !== 0 || ky !== 0) {
      return { x: kx, y: ky };
    }
    return { x: this.touchVec.x, y: this.touchVec.y };
  }

  public isADown(): boolean {
    if (!this.enabled) return false;
    return Boolean(
      this.aTouchDown || this.keyZ?.isDown || this.keySpace?.isDown || this.keyEnter?.isDown
    );
  }

  public isBDown(): boolean {
    if (!this.enabled) return false;
    return Boolean(this.bTouchDown || this.keyX?.isDown || this.keyShift?.isDown);
  }

  /**
   * Call once per frame in scene.update() if polling edge triggers, or read directly.
   */
  public consumeJustPressedA(): boolean {
    if (!this.enabled) {
      this.aQueuedPress = false;
      return false;
    }
    const down = this.isADown();
    const edge = this.aQueuedPress || (down && !this.aPrevDown);
    this.aPrevDown = down;
    this.aQueuedPress = false;
    return edge;
  }

  public consumeJustPressedB(): boolean {
    if (!this.enabled) {
      this.bQueuedPress = false;
      return false;
    }
    const down = this.isBDown();
    const edge = this.bQueuedPress || (down && !this.bPrevDown);
    this.bPrevDown = down;
    this.bQueuedPress = false;
    return edge;
  }

  public setButtonLabels(aLabel: string, bLabel?: string): void {
    this.btnASubLabel.setText(aLabel);
    if (bLabel !== undefined) {
      this.btnBSubLabel.setText(bLabel);
      this.btnBContainer.setVisible(true);
    }
  }

  public setShowB(showB: boolean): void {
    this.btnBContainer.setVisible(showB);
  }

  public setShowDpad(showDpad: boolean): void {
    this.dpadContainer.setVisible(showDpad);
  }

  public show(): void {
    this.visible = true;
    this.shownAt = performance.now();
    this.aQueuedPress = false;
    this.bQueuedPress = false;
    this.container.setVisible(true);
  }

  public hide(): void {
    this.visible = false;
    this.container.setVisible(false);
    this.dpadPointerId = null;
    this.aPointerId = null;
    this.bPointerId = null;
    this.touchVec.x = 0;
    this.touchVec.y = 0;
    this.aTouchDown = false;
    this.bTouchDown = false;
    this.updateDpadVisuals();
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.touchVec.x = 0;
      this.touchVec.y = 0;
      this.aTouchDown = false;
      this.bTouchDown = false;
      this.aQueuedPress = false;
      this.bQueuedPress = false;
      this.updateDpadVisuals();
    }
  }

  public destroy(): void {
    this.scene.input.off('pointerdown', this.onPointerDown, this);
    this.scene.input.off('pointermove', this.onPointerMove, this);
    this.scene.input.off('pointerup', this.onPointerUp, this);
    this.scene.input.off('pointerupoutside', this.onPointerUp, this);
    this.container.destroy();
  }
}
