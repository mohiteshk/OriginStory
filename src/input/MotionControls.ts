import Phaser from 'phaser';
import { SaveManager } from '../state/SaveManager';
import { SoundFX } from '../audio/SoundFX';

interface DeviceOrientationEventWithPerm {
  requestPermission?: () => Promise<'granted' | 'denied'>;
}

/**
 * Mobile Gyroscope / Tilt controller with landscape axis mapping,
 * auto-calibration, iOS permission gesture support, and HUD toggle.
 * Gyro is ON by default (per SaveManager.isGyroEnabled()) and never blocks touch/keyboard.
 */
export class MotionControls {
  private scene: Phaser.Scene;
  private listenerAttached = false;
  private permissionNeeded = false;
  private permissionGranted = true;
  private hasData = false;

  private rawX = 0; // normalized before calibration
  private rawY = 0;
  private zeroX: number | null = null;
  private zeroY: number | null = null;
  private smoothX = 0;
  private smoothY = 0;

  private badgeText?: Phaser.GameObjects.Text;
  private onOrientationBound: (e: DeviceOrientationEvent) => void;
  private onFirstGestureBound: () => void;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.onOrientationBound = (e) => this.handleOrientation(e);
    this.onFirstGestureBound = () => {
      if (this.permissionNeeded && SaveManager.isGyroEnabled()) {
        void this.requestPermission();
      }
    };

    if (typeof window !== 'undefined' && 'DeviceOrientationEvent' in window) {
      const doe = window.DeviceOrientationEvent as unknown as DeviceOrientationEventWithPerm;
      if (typeof doe.requestPermission === 'function') {
        this.permissionNeeded = true;
        this.permissionGranted = false;
        window.addEventListener('pointerdown', this.onFirstGestureBound, { once: true });
      } else {
        this.attachListener();
      }
    }

    this.scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.destroy();
    });
  }

  private attachListener(): void {
    if (this.listenerAttached || typeof window === 'undefined') return;
    window.addEventListener('deviceorientation', this.onOrientationBound, true);
    this.listenerAttached = true;
  }

  public async requestPermission(): Promise<boolean> {
    if (typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) return false;
    const doe = window.DeviceOrientationEvent as unknown as DeviceOrientationEventWithPerm;
    if (typeof doe.requestPermission === 'function') {
      try {
        const res = await doe.requestPermission();
        this.permissionGranted = res === 'granted';
        this.permissionNeeded = false;
        if (this.permissionGranted) {
          this.attachListener();
          this.calibrate();
        }
        this.refreshBadge();
        return this.permissionGranted;
      } catch {
        this.permissionGranted = false;
        this.refreshBadge();
        return false;
      }
    }
    this.permissionGranted = true;
    this.attachListener();
    this.refreshBadge();
    return true;
  }

  private getScreenAngle(): number {
    if (typeof window === 'undefined') return 90;
    const scrAngle = window.screen?.orientation?.angle;
    if (typeof scrAngle === 'number') return scrAngle;
    const legacy = (window as Window & { orientation?: number }).orientation;
    return typeof legacy === 'number' ? legacy : 90;
  }

  private handleOrientation(e: DeviceOrientationEvent): void {
    if (e.beta === null || e.gamma === null) return;
    this.hasData = true;

    // Map portrait sensor axes into landscape gameplay axes:
    // In landscape (90°), tilting left/right maps to beta, tilting up/down maps to gamma.
    const angle = this.getScreenAngle();
    let tiltX = 0;
    let tiltY = 0;

    if (angle === 90) {
      tiltX = e.beta;
      tiltY = -e.gamma;
    } else if (angle === 270 || angle === -90) {
      tiltX = -e.beta;
      tiltY = e.gamma;
    } else if (angle === 180) {
      tiltX = -e.gamma;
      tiltY = -e.beta;
    } else {
      // Portrait / desktop fallback
      tiltX = e.gamma;
      tiltY = e.beta;
    }

    this.rawX = tiltX;
    this.rawY = tiltY;

    if (this.zeroX === null || this.zeroY === null) {
      this.zeroX = tiltX;
      this.zeroY = tiltY;
    }

    const dx = tiltX - this.zeroX;
    const dy = tiltY - this.zeroY;
    const deadzoneDeg = 4.0;
    const maxRangeDeg = 24.0;

    const applyDeadzone = (deg: number): number => {
      if (Math.abs(deg) <= deadzoneDeg) return 0;
      const sign = deg > 0 ? 1 : -1;
      return Phaser.Math.Clamp((deg - sign * deadzoneDeg) / (maxRangeDeg - deadzoneDeg), -1, 1);
    };

    const targetX = applyDeadzone(dx);
    const targetY = applyDeadzone(dy);

    this.smoothX = Phaser.Math.Linear(this.smoothX, targetX, 0.28);
    this.smoothY = Phaser.Math.Linear(this.smoothY, targetY, 0.28);
  }

  public calibrate(): void {
    if (this.hasData) {
      this.zeroX = this.rawX;
      this.zeroY = this.rawY;
    } else {
      this.zeroX = null;
      this.zeroY = null;
    }
    this.smoothX = 0;
    this.smoothY = 0;
  }

  public isActive(): boolean {
    return SaveManager.isGyroEnabled() && this.permissionGranted && this.hasData;
  }

  public getTiltVector(): { x: number; y: number } {
    if (!SaveManager.isGyroEnabled() || !this.permissionGranted || !this.hasData) {
      return { x: 0, y: 0 };
    }
    return { x: this.smoothX, y: this.smoothY };
  }

  /**
   * Compact HUD toggle pill (`GYRO: ON` / `GYRO: OFF`).
   * Tapping toggles gyro and calibrates neutral angle when turned ON.
   */
  public createToggleBadge(x = 582, y = 36): Phaser.GameObjects.Text {
    this.badgeText = this.scene.add
      .text(x, y, '', {
        fontFamily: 'Courier New, monospace',
        fontSize: '9px',
        fontStyle: 'bold',
        color: '#a7f3d0',
        backgroundColor: '#1a1a2edd',
        padding: { x: 5, y: 3 }
      })
      .setOrigin(0.5)
      .setDepth(865)
      .setScrollFactor(0)
      .setInteractive({ useHandCursor: true });

    this.badgeText.on('pointerdown', () => {
      SoundFX.tap();
      const next = SaveManager.toggleGyroEnabled();
      if (next) {
        void this.requestPermission();
        this.calibrate();
      }
      this.refreshBadge();
    });

    this.refreshBadge();
    return this.badgeText;
  }

  private refreshBadge(): void {
    if (!this.badgeText || !this.badgeText.scene) return;
    const on = SaveManager.isGyroEnabled();
    if (!on) {
      this.badgeText.setText('GYRO: OFF').setColor('#94a3b8');
    } else if (this.permissionNeeded) {
      this.badgeText.setText('GYRO: TAP').setColor('#fde047');
    } else {
      this.badgeText.setText('GYRO: ON').setColor('#a7f3d0');
    }
  }

  public destroy(): void {
    if (typeof window !== 'undefined') {
      window.removeEventListener('deviceorientation', this.onOrientationBound, true);
      window.removeEventListener('pointerdown', this.onFirstGestureBound);
    }
    this.listenerAttached = false;
  }
}
