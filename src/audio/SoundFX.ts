import { SaveManager } from '../state/SaveManager';

type OscType = OscillatorType;

class SoundFXImpl {
  private ctx: AudioContext | null = null;

  private ensureContext(): AudioContext | null {
    if (SaveManager.isMuted()) return null;
    if (typeof window === 'undefined') return null;

    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(freq: number, duration: number, type: OscType = 'square', volume = 0.06, slideTo?: number, delay = 0): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), now + duration);
    }

    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  public blip(pitch = 480): void {
    this.tone(pitch + (Math.random() * 60 - 30), 0.045, 'square', 0.03);
  }

  public tap(): void {
    this.tone(520, 0.06, 'triangle', 0.06, 660);
  }

  public splash(): void {
    this.tone(240, 0.14, 'triangle', 0.08, 680);
    this.tone(420, 0.12, 'sine', 0.05, 860, 0.04);
  }

  public bump(): void {
    this.tone(150, 0.13, 'sawtooth', 0.07, 70);
  }

  public clack(): void {
    this.tone(920, 0.05, 'triangle', 0.08, 320);
  }

  public pocket(): void {
    this.tone(330, 0.09, 'sine', 0.08, 190);
    this.tone(523, 0.08, 'triangle', 0.05, 659, 0.05);
  }

  public sip(): void {
    this.tone(280, 0.08, 'sine', 0.06, 440);
    this.tone(350, 0.09, 'sine', 0.06, 520, 0.07);
  }

  public cameraShutter(): void {
    this.tone(1200, 0.03, 'square', 0.06, 300);
    this.tone(780, 0.05, 'triangle', 0.05, 220, 0.045);
  }

  public chime(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.tone(n, 0.16, 'triangle', 0.065, undefined, idx * 0.075);
    });
  }

  public alert(): void {
    this.tone(660, 0.08, 'square', 0.055);
    this.tone(880, 0.12, 'square', 0.055, undefined, 0.09);
  }

  public hurt(): void {
    this.tone(220, 0.14, 'sawtooth', 0.07, 110);
  }
}

export const SoundFX = new SoundFXImpl();
