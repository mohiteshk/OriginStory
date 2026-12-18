export type PieceKind = 'striker' | 'white' | 'black' | 'queen';

export interface CarromBody {
  id: string;
  kind: PieceKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  mass: number;
  pocketed: boolean;
  pocketing: boolean;
  pocketX?: number;
  pocketY?: number;
  pocketProgress?: number;
}

export interface CarromBoardBounds {
  cx: number;
  cy: number;
  innerHalf: number;
  pockets: Array<{ x: number; y: number }>;
  pocketRadius: number;
}

export interface PhysicsStepEvents {
  collisions: number;
  wallHits: number;
  pocketedBodies: CarromBody[];
}

const SUBSTEPS = 8;
const RESTITUTION_PIECE = 0.88;
const RESTITUTION_WALL = 0.78;
const COULOMB_DECEL = 265; // px/s^2 sliding board friction
const VISCOUS_DAMP = 0.65; // 1/s subtle powder drag
const REST_SPEED_EPS = 6; // strictly zero below 6 px/s -> zero phantom drift

export function stepCarromPhysics(
  bodies: CarromBody[],
  board: CarromBoardBounds,
  dtSec: number
): PhysicsStepEvents {
  const clampedDt = Math.min(dtSec, 0.05);
  const subDt = clampedDt / SUBSTEPS;

  let collisions = 0;
  let wallHits = 0;
  const pocketedBodies: CarromBody[] = [];

  for (let step = 0; step < SUBSTEPS; step++) {
    // 1. Advance active moving bodies & apply friction
    for (const b of bodies) {
      if (b.pocketed) continue;

      if (b.pocketing) {
        b.pocketProgress = Math.min(1, (b.pocketProgress ?? 0) + subDt * 4.8);
        if (b.pocketX !== undefined && b.pocketY !== undefined) {
          b.x = b.x + (b.pocketX - b.x) * Math.min(1, subDt * 18);
          b.y = b.y + (b.pocketY - b.y) * Math.min(1, subDt * 18);
        }
        if ((b.pocketProgress ?? 0) >= 1) {
          b.pocketed = true;
          b.pocketing = false;
          b.vx = 0;
          b.vy = 0;
        }
        continue;
      }

      const speed = Math.hypot(b.vx, b.vy);
      if (speed === 0) continue;

      b.x += b.vx * subDt;
      b.y += b.vy * subDt;

      // Apply Coulomb + viscous board friction
      const drop = COULOMB_DECEL * subDt + speed * VISCOUS_DAMP * subDt;
      const nextSpeed = speed - drop;
      if (nextSpeed <= REST_SPEED_EPS) {
        b.vx = 0;
        b.vy = 0;
      } else {
        const ratio = nextSpeed / speed;
        b.vx *= ratio;
        b.vy *= ratio;
      }
    }

    // 2. Circle-circle elastic collisions (only when at least one body is moving or overlapping)
    for (let i = 0; i < bodies.length; i++) {
      const a = bodies[i];
      if (a.pocketed || a.pocketing) continue;

      for (let j = i + 1; j < bodies.length; j++) {
        const b = bodies[j];
        if (b.pocketed || b.pocketing) continue;

        // Resting bodies never collide unless one is moving
        const aMoving = a.vx !== 0 || a.vy !== 0;
        const bMoving = b.vx !== 0 || b.vy !== 0;
        if (!aMoving && !bMoving) continue;

        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const minDist = a.radius + b.radius;
        const distSq = dx * dx + dy * dy;

        if (distSq >= minDist * minDist) continue;

        const dist = Math.sqrt(distSq);
        const nx = dist > 1e-6 ? dx / dist : 1;
        const ny = dist > 1e-6 ? dy / dist : 0;
        const overlap = minDist - dist;

        const invMassA = 1 / a.mass;
        const invMassB = 1 / b.mass;
        const invMassSum = invMassA + invMassB;

        // Push apart strictly along contact normal by inverse mass fraction
        a.x -= nx * overlap * (invMassA / invMassSum);
        a.y -= ny * overlap * (invMassA / invMassSum);
        b.x += nx * overlap * (invMassB / invMassSum);
        b.y += ny * overlap * (invMassB / invMassSum);

        // Relative velocity along contact normal
        const rvx = b.vx - a.vx;
        const rvy = b.vy - a.vy;
        const velAlongNormal = rvx * nx + rvy * ny;

        if (velAlongNormal < 0) {
          const impulse = (-(1 + RESTITUTION_PIECE) * velAlongNormal) / invMassSum;
          a.vx -= impulse * invMassA * nx;
          a.vy -= impulse * invMassA * ny;
          b.vx += impulse * invMassB * nx;
          b.vy += impulse * invMassB * ny;

          if (-velAlongNormal > 22) {
            collisions++;
          }
        }
      }
    }

    // 3. Pocket capture check before wall bounce so corner shots drop cleanly into holes
    for (const b of bodies) {
      if (b.pocketed || b.pocketing) continue;
      if (b.vx === 0 && b.vy === 0) continue;

      for (const p of board.pockets) {
        const d = Math.hypot(b.x - p.x, b.y - p.y);
        if (d < board.pocketRadius) {
          b.pocketing = true;
          b.pocketX = p.x;
          b.pocketY = p.y;
          b.pocketProgress = 0;
          b.vx = 0;
          b.vy = 0;
          pocketedBodies.push(b);
          break;
        }
      }
    }

    // 4. Wooden frame cushion walls
    for (const b of bodies) {
      if (b.pocketed || b.pocketing) continue;
      if (b.vx === 0 && b.vy === 0) continue;

      const minX = board.cx - board.innerHalf + b.radius;
      const maxX = board.cx + board.innerHalf - b.radius;
      const minY = board.cy - board.innerHalf + b.radius;
      const maxY = board.cy + board.innerHalf - b.radius;

      if (b.x < minX) {
        b.x = minX;
        if (Math.abs(b.vx) > 28) wallHits++;
        b.vx = Math.abs(b.vx) * RESTITUTION_WALL;
      } else if (b.x > maxX) {
        b.x = maxX;
        if (Math.abs(b.vx) > 28) wallHits++;
        b.vx = -Math.abs(b.vx) * RESTITUTION_WALL;
      }

      if (b.y < minY) {
        b.y = minY;
        if (Math.abs(b.vy) > 28) wallHits++;
        b.vy = Math.abs(b.vy) * RESTITUTION_WALL;
      } else if (b.y > maxY) {
        b.y = maxY;
        if (Math.abs(b.vy) > 28) wallHits++;
        b.vy = -Math.abs(b.vy) * RESTITUTION_WALL;
      }
    }
  }

  return { collisions, wallHits, pocketedBodies };
}

export function areAnyBodiesMoving(bodies: CarromBody[]): boolean {
  return bodies.some((b) => !b.pocketed && (b.pocketing || b.vx !== 0 || b.vy !== 0));
}

export function isStrikerOverlappingCoin(
  x: number,
  y: number,
  strikerRadius: number,
  coins: CarromBody[]
): boolean {
  for (const c of coins) {
    if (c.pocketed || c.pocketing) continue;
    if (Math.hypot(x - c.x, y - c.y) < strikerRadius + c.radius + 0.5) {
      return true;
    }
  }
  return false;
}
