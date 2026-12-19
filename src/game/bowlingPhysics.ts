export interface BowlingBallState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  spin: number;
  radius: number;
  inGutter: boolean;
  finished: boolean;
}

export interface BowlingPinState {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  angularVel: number;
  radius: number;
  knocked: boolean;
  standing: boolean;
}

export interface BowlingLaneBounds {
  centerX: number;
  deckTopY: number;
  pitTopY: number;
  deckBottomY: number;
}

export function getLaneHalfWidthAtY(y: number): number {
  return 28 + Math.max(0, y - 150) * 0.62;
}

export interface BowlingStepEvents {
  pinHits: number;
  enteredGutter: boolean;
}

const SUBSTEPS = 6;
const BALL_MASS = 4.2;
const PIN_MASS = 1.0;

export function stepBowlingPhysics(
  ball: BowlingBallState,
  pins: BowlingPinState[],
  bounds: BowlingLaneBounds,
  steerAccelX: number,
  dtSec: number
): BowlingStepEvents {
  const dt = Math.min(dtSec, 0.05) / SUBSTEPS;
  let pinHits = 0;
  let enteredGutter = false;

  for (let s = 0; s < SUBSTEPS; s++) {
    // 1. Move ball
    if (!ball.finished) {
      if (!ball.inGutter) {
        ball.vx += (ball.spin * 65 + steerAccelX) * dt;
        ball.vx = Math.max(-240, Math.min(240, ball.vx));
      }
      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;

      // Perspective gutter check along the wooden lane trapezoid
      const laneHalf = getLaneHalfWidthAtY(ball.y);
      const laneLeft = bounds.centerX - laneHalf;
      const laneRight = bounds.centerX + laneHalf;

      if (!ball.inGutter && ball.y > bounds.pitTopY + 6) {
        if (ball.x - ball.radius * 0.4 < laneLeft) {
          ball.inGutter = true;
          ball.x = laneLeft - 6;
          ball.vx = 0;
          ball.spin = 0;
          enteredGutter = true;
        } else if (ball.x + ball.radius * 0.4 > laneRight) {
          ball.inGutter = true;
          ball.x = laneRight + 6;
          ball.vx = 0;
          ball.spin = 0;
          enteredGutter = true;
        }
      } else if (ball.inGutter) {
        // Keep ball riding cleanly inside perspective gutter channel
        const side = ball.x < bounds.centerX ? -1 : 1;
        ball.x = bounds.centerX + side * (laneHalf + 6);
      }

      if (ball.y <= bounds.pitTopY) {
        ball.finished = true;
        ball.vx = 0;
        ball.vy = 0;
      }
    }

    // 2. Move pins + friction
    for (const p of pins) {
      if (!p.standing && !p.knocked) continue;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.angle += p.angularVel * dt;

      const damp = p.knocked ? 2.4 : 4.2;
      p.vx *= Math.max(0, 1 - damp * dt);
      p.vy *= Math.max(0, 1 - damp * dt);
      p.angularVel *= Math.max(0, 1 - 2.1 * dt);
      if (Math.hypot(p.vx, p.vy) < 4) {
        p.vx = 0;
        p.vy = 0;
      }

      // Pin deck side bounce
      const pinDeckHalf = getLaneHalfWidthAtY(p.y) + 8;
      const gLeft = bounds.centerX - pinDeckHalf;
      const gRight = bounds.centerX + pinDeckHalf;
      if (p.x < gLeft + p.radius) {
        p.x = gLeft + p.radius;
        p.vx = Math.abs(p.vx) * 0.55;
      } else if (p.x > gRight - p.radius) {
        p.x = gRight - p.radius;
        p.vx = -Math.abs(p.vx) * 0.55;
      }
      if (p.y < bounds.pitTopY - 4) {
        p.y = bounds.pitTopY - 4;
        p.vy = Math.abs(p.vy) * 0.35;
      }
    }

    // 3. Ball <-> Pin elastic collision (if ball is still active on lane)
    if (!ball.finished && !ball.inGutter) {
      for (const p of pins) {
        if (!p.standing) continue;
        const dx = p.x - ball.x;
        const dy = p.y - ball.y;
        const minDist = ball.radius + p.radius;
        const distSq = dx * dx + dy * dy;
        if (distSq >= minDist * minDist) continue;

        const dist = Math.sqrt(distSq) || 1;
        const nx = dx / dist;
        const ny = dy / dist;
        const overlap = minDist - dist;
        p.x += nx * overlap * 0.85;
        p.y += ny * overlap * 0.85;
        ball.x -= nx * overlap * 0.15;
        ball.y -= ny * overlap * 0.15;

        const rvx = p.vx - ball.vx;
        const rvy = p.vy - ball.vy;
        const vn = rvx * nx + rvy * ny;
        if (vn < 0) {
          const invSum = 1 / BALL_MASS + 1 / PIN_MASS;
          const j = (-(1 + 0.86) * vn) / invSum;
          ball.vx -= (j / BALL_MASS) * nx;
          ball.vy -= (j / BALL_MASS) * ny;
          p.vx += (j / PIN_MASS) * nx;
          p.vy += (j / PIN_MASS) * ny;
          p.angularVel += (nx * 14 - ny * 5) * (Math.random() * 0.5 + 0.75);
          p.knocked = true;
          p.standing = false;
          pinHits++;
        }
      }
    }

    // 4. Pin <-> Pin domino collisions!
    for (let i = 0; i < pins.length; i++) {
      const a = pins[i];
      if (!a.standing && !a.knocked) continue;
      for (let j = i + 1; j < pins.length; j++) {
        const b = pins[j];
        if (!b.standing && !b.knocked) continue;
        const aMoving = a.vx !== 0 || a.vy !== 0;
        const bMoving = b.vx !== 0 || b.vy !== 0;
        if (!aMoving && !bMoving) continue;

        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const minDist = a.radius + b.radius + 1;
        const distSq = dx * dx + dy * dy;
        if (distSq >= minDist * minDist) continue;

        const dist = Math.sqrt(distSq) || 1;
        const nx = dx / dist;
        const ny = dy / dist;
        const overlap = minDist - dist;
        a.x -= nx * overlap * 0.5;
        a.y -= ny * overlap * 0.5;
        b.x += nx * overlap * 0.5;
        b.y += ny * overlap * 0.5;

        const rvx = b.vx - a.vx;
        const rvy = b.vy - a.vy;
        const vn = rvx * nx + rvy * ny;
        if (vn < 0) {
          const impulse = -(1 + 0.78) * vn * 0.5;
          a.vx -= impulse * nx;
          a.vy -= impulse * ny;
          b.vx += impulse * nx;
          b.vy += impulse * ny;

          if (Math.hypot(a.vx, a.vy) > 36 && a.standing) {
            a.standing = false;
            a.knocked = true;
            a.angularVel += (Math.random() - 0.5) * 14;
            pinHits++;
          }
          if (Math.hypot(b.vx, b.vy) > 36 && b.standing) {
            b.standing = false;
            b.knocked = true;
            b.angularVel += (Math.random() - 0.5) * 14;
            pinHits++;
          }
        }
      }
    }
  }

  return { pinHits, enteredGutter };
}

export function isBowlingSettled(ball: BowlingBallState, pins: BowlingPinState[]): boolean {
  if (!ball.finished) return false;
  return pins.every((p) => Math.abs(p.vx) < 5 && Math.abs(p.vy) < 5);
}
