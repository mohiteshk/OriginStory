export interface TossBallState {
  x: number;
  y: number;
  z: number; // 0 = foreground counter, 1 = shelf plane
  vx: number;
  vy: number;
  vz: number;
  active: boolean;
  hitChecked: boolean;
}

export interface DollBodyState {
  id: number;
  tier: number; // 0 = bottom row, 1 = mid row, 2 = top peak
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  angularVel: number;
  radius: number;
  isGold: boolean;
  knocked: boolean;
}

export interface BallTossStepResult {
  newlyKnocked: DollBodyState[];
  missed: boolean;
}

const GRAVITY_Y = 390;

export function stepBallTossPhysics(
  ball: TossBallState,
  dolls: DollBodyState[],
  shelfDriftVx: number,
  dtSec: number
): BallTossStepResult {
  const dt = Math.min(dtSec, 0.05);
  const newlyKnocked: DollBodyState[] = [];
  let missed = false;

  // Drift standing dolls if shelf is moving in higher waves
  for (const d of dolls) {
    if (!d.knocked) {
      d.x += shelfDriftVx * dt;
    } else {
      d.vy += 420 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.angle += d.angularVel * dt;
    }
  }

  if (!ball.active) {
    return { newlyKnocked, missed };
  }

  ball.vy += GRAVITY_Y * dt;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;

  // Check impact as the 3D ball crosses the doll shelf depth plane (z ~ 0.88..1.14)
  if (!ball.hitChecked && ball.z >= 0.88) {
    ball.hitChecked = true;
    const hitRadius = 24;
    let directHits = 0;

    for (const d of dolls) {
      if (d.knocked) continue;
      const dist = Math.hypot(ball.x - d.x, ball.y - d.y);
      if (dist <= hitRadius + d.radius) {
        directHits++;
        d.knocked = true;
        const pushX = d.x - ball.x;
        d.vx = pushX * 4.5 + ball.vx * 0.35;
        d.vy = -85 - Math.random() * 55;
        d.angularVel = (pushX >= 0 ? 1 : -1) * (8 + Math.random() * 6);
        newlyKnocked.push(d);
      }
    }

    // Pyramid structural collapse: knocking a lower-tier doll destabilizes unsupported dolls directly above!
    if (directHits > 0) {
      for (const upper of dolls) {
        if (upper.knocked || upper.tier === 0) continue;
        const supportBelow = dolls.filter(
          (lower) => !lower.knocked && lower.tier === upper.tier - 1 && Math.abs(lower.x - upper.x) <= 24
        );
        if (supportBelow.length === 0) {
          upper.knocked = true;
          upper.vx = (Math.random() - 0.5) * 90;
          upper.vy = -40;
          upper.angularVel = (Math.random() - 0.5) * 12;
          newlyKnocked.push(upper);
        }
      }
      // Bounce ball back slightly on impact
      ball.vz *= -0.25;
      ball.vy = -110;
      ball.vx *= 0.4;
    }
  }

  if (ball.z > 1.32 || ball.y > 350 || ball.x < 80 || ball.x > 560) {
    ball.active = false;
    missed = !ball.hitChecked || newlyKnocked.length === 0;
  }

  return { newlyKnocked, missed };
}
