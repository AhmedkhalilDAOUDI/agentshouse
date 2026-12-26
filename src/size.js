// One pixel of a resident's grid, in metres. Nobody is wider than 16 of these, arms included.
export const PIXEL = 0.0465;

// The raised sleeping nook in the studio: floor height, extent, and the steps that lead up to
// it from the front. `z` is where the top step meets the nook, `tread` how deep each step is.
export const NOOK = { height: 0.72, x: 3.1, z: 2.6 };
export const STAIRS = { x0: 3.1, x1: 4.0, z: 1.0, tread: 0.34, count: 5 };
export const WALL = 0.16;
export const CUT = 0.42;   // inner walls are cut off here so every room can be seen into
const RISE = NOOK.height / STAIRS.count;
const smooth = (n) => { const t = Math.min(1, Math.max(0, n)); return t * t * (3 - 2 * t); };

// Height of its feet at a point of the floor. On the stairs this is a hop per step: up
// before the edge, then across, so neither the feet nor the body meets the step ahead.
export function ground(x, z) {
  if (x > STAIRS.x1 || z > STAIRS.z + STAIRS.tread * STAIRS.count) return 0;
  if (x < STAIRS.x0) return z < NOOK.z ? NOOK.height : 0;
  let height = 0;
  for (let i = 0; i < STAIRS.count; i++) {
    const t = (0.225 - (z - STAIRS.z - i * STAIRS.tread)) / 0.115;
    height += RISE * smooth(t) + (t > 0 && t < 1.6 ? 0.035 * Math.sin(Math.PI * t / 1.6) : 0);
  }
  return height;
}
