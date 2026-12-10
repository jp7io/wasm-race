export function fib(n: i32): i32 {
  return n < 2 ? n : fib(n - 1) + fib(n - 2);
}

export function sieve(n: i32): i32 {
  const composite = new StaticArray<bool>(n + 1);
  let count = 0;
  for (let i = 2; i <= n; i++) {
    if (composite[i]) continue;
    count++;
    if (i <= n / i) {
      for (let j = i * i; j <= n; j += i) composite[j] = true;
    }
  }
  return count;
}

class Body {
  constructor(
    public x: f64, public y: f64, public z: f64,
    public vx: f64, public vy: f64, public vz: f64,
    public mass: f64,
  ) {}
}

const SOLAR_MASS: f64 = 4 * Math.PI * Math.PI;
const DAYS_PER_YEAR: f64 = 365.24;

function createBodies(): Body[] {
  return [
    new Body(0, 0, 0, 0, 0, 0, SOLAR_MASS),
    new Body(4.84143144246472090e+00, -1.16032004402742839e+00, -1.03622044471123109e-01,
      1.66007664274403694e-03 * DAYS_PER_YEAR, 7.69901118419740425e-03 * DAYS_PER_YEAR,
      -6.90460016972063023e-05 * DAYS_PER_YEAR, 9.54791938424326609e-04 * SOLAR_MASS),
    new Body(8.34336671824457987e+00, 4.12479856412430479e+00, -4.03523417114321381e-01,
      -2.76742510726862411e-03 * DAYS_PER_YEAR, 4.99852801234917238e-03 * DAYS_PER_YEAR,
      2.30417297573763929e-05 * DAYS_PER_YEAR, 2.85885980666130812e-04 * SOLAR_MASS),
    new Body(1.28943695621391310e+01, -1.51111514016986312e+01, -2.23307578892655734e-01,
      2.96460137564761618e-03 * DAYS_PER_YEAR, 2.37847173959480950e-03 * DAYS_PER_YEAR,
      -2.96589568540237556e-05 * DAYS_PER_YEAR, 4.36624404335156298e-05 * SOLAR_MASS),
    new Body(1.53796971148509165e+01, -2.59193146099879641e+01, 1.79258772950371181e-01,
      2.68067772490389322e-03 * DAYS_PER_YEAR, 1.62824170038242295e-03 * DAYS_PER_YEAR,
      -9.51592254519715870e-05 * DAYS_PER_YEAR, 5.15138902046611451e-05 * SOLAR_MASS),
  ];
}

export function nbody(steps: i32): f64 {
  const bodies = createBodies();
  const count = bodies.length;
  let px: f64 = 0, py: f64 = 0, pz: f64 = 0;
  for (let i = 0; i < count; i++) {
    const b = bodies[i];
    px += b.vx * b.mass;
    py += b.vy * b.mass;
    pz += b.vz * b.mass;
  }
  bodies[0].vx = -px / SOLAR_MASS;
  bodies[0].vy = -py / SOLAR_MASS;
  bodies[0].vz = -pz / SOLAR_MASS;

  const dt: f64 = 0.01;
  for (let s = 0; s < steps; s++) {
    for (let i = 0; i < count; i++) {
      const a = bodies[i];
      for (let j = i + 1; j < count; j++) {
        const b = bodies[j];
        const dx = a.x - b.x, dy = a.y - b.y, dz = a.z - b.z;
        const distanceSquared = dx * dx + dy * dy + dz * dz;
        const magnitude = dt / (distanceSquared * Math.sqrt(distanceSquared));
        a.vx -= dx * b.mass * magnitude;
        a.vy -= dy * b.mass * magnitude;
        a.vz -= dz * b.mass * magnitude;
        b.vx += dx * a.mass * magnitude;
        b.vy += dy * a.mass * magnitude;
        b.vz += dz * a.mass * magnitude;
      }
    }
    for (let i = 0; i < count; i++) {
      const b = bodies[i];
      b.x += dt * b.vx;
      b.y += dt * b.vy;
      b.z += dt * b.vz;
    }
  }

  let energy: f64 = 0;
  for (let i = 0; i < count; i++) {
    const a = bodies[i];
    energy += 0.5 * a.mass * (a.vx * a.vx + a.vy * a.vy + a.vz * a.vz);
    for (let j = i + 1; j < count; j++) {
      const b = bodies[j];
      const dx = a.x - b.x, dy = a.y - b.y, dz = a.z - b.z;
      energy -= (a.mass * b.mass) / Math.sqrt(dx * dx + dy * dy + dz * dz);
    }
  }
  return energy;
}

export function hashmap(n: i32): i32 {
  let x: i64 = 42;
  const counts = new Map<i64, i32>();
  for (let i = 0; i < n; i++) {
    x = (x * 48271) % 2147483647;
    const key = x % 50000;
    counts.set(key, counts.has(key) ? counts.get(key) + 1 : 1);
  }
  let hits = 0;
  for (let i = 0; i < n; i++) {
    x = (x * 48271) % 2147483647;
    const key = x % 100000;
    if (counts.has(key)) hits += counts.get(key);
  }
  return counts.size + hits;
}

const WIDTH = 480;
const HEIGHT = 320;

const pixels = new StaticArray<u8>(WIDTH * HEIGHT);

/**
 * Writes rows into a buffer that holds the whole image, and returns its address.
 * A pixel is one byte, with 255 for points inside the set, so longer escapes are clamped to 254.
 */
export function mandelbrot(firstRow: i32, rowCount: i32, maxIterations: i32): usize {
  for (let y = firstRow; y < firstRow + rowCount; y++) {
    const cy: f64 = -1.0 + <f64>y * 0.00625;
    for (let x = 0; x < WIDTH; x++) {
      const cx: f64 = -2.25 + <f64>x * 0.00625;
      let zr: f64 = 0.0;
      let zi: f64 = 0.0;
      let i = 0;
      while (i < maxIterations) {
        const zr2 = zr * zr;
        const zi2 = zi * zi;
        if (zr2 + zi2 > 4.0) break;
        zi = 2.0 * zr * zi + cy;
        zr = zr2 - zi2 + cx;
        i++;
      }
      pixels[y * WIDTH + x] = i == maxIterations ? 255 : <u8>min(i, 254);
    }
  }
  return changetype<usize>(pixels);
}
