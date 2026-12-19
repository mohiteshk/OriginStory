import type { DialogueLine } from '../ui/DialogueSystem';

/**
 * Prevents timed minigames from auto-completing when the player does nothing,
 * and surfaces non-repeating humorous quips while waiting for participation.
 */
export class ActivityGuard {
  private actions = 0;
  private lastActionMs = 0;
  private lastQuipMs = 0;
  private quipIndex = 0;
  private readonly idleThresholdMs: number;
  private readonly quipCooldownMs: number;
  private readonly quips: DialogueLine[];

  constructor(
    quips: DialogueLine[],
    idleThresholdMs = 4500,
    quipCooldownMs = 4800
  ) {
    this.quips = quips;
    this.idleThresholdMs = idleThresholdMs;
    this.quipCooldownMs = quipCooldownMs;
  }

  public reset(nowMs: number): void {
    this.actions = 0;
    this.lastActionMs = nowMs;
    this.lastQuipMs = nowMs;
  }

  public markAction(nowMs: number, weight = 1): void {
    this.actions += weight;
    this.lastActionMs = nowMs;
  }

  public getActionCount(): number {
    return this.actions;
  }

  public hasEngaged(minActions = 1): boolean {
    return this.actions >= minActions;
  }

  public isIdle(nowMs: number): boolean {
    return nowMs - this.lastActionMs >= this.idleThresholdMs;
  }

  public pollIdleQuip(nowMs: number): DialogueLine | undefined {
    if (!this.isIdle(nowMs)) return undefined;
    if (nowMs - this.lastQuipMs < this.quipCooldownMs) return undefined;
    if (this.quips.length === 0) return undefined;

    this.lastQuipMs = nowMs;
    const line = this.quips[this.quipIndex % this.quips.length];
    this.quipIndex++;
    return line;
  }
}
