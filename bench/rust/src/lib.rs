use std::collections::HashMap;
use std::f64::consts::PI;

#[unsafe(no_mangle)]
pub extern "C" fn fib(n: i32) -> i32 {
    if n < 2 { n } else { fib(n - 1) + fib(n - 2) }
}

#[unsafe(no_mangle)]
pub extern "C" fn sieve(n: i32) -> i32 {
    let n = n as usize;
    let mut composite = vec![false; n + 1];
    let mut count = 0;
    for i in 2..=n {
        if composite[i] {
            continue;
        }
        count += 1;
        if i <= n / i {
            let mut j = i * i;
            while j <= n {
                composite[j] = true;
                j += i;
            }
        }
    }
    count
}

struct Body {
    x: f64,
    y: f64,
    z: f64,
    vx: f64,
    vy: f64,
    vz: f64,
    mass: f64,
}

const SOLAR_MASS: f64 = 4.0 * PI * PI;
const DAYS_PER_YEAR: f64 = 365.24;

fn create_bodies() -> [Body; 5] {
    [
        Body { x: 0.0, y: 0.0, z: 0.0, vx: 0.0, vy: 0.0, vz: 0.0, mass: SOLAR_MASS },
        Body {
            x: 4.84143144246472090e+00, y: -1.16032004402742839e+00, z: -1.03622044471123109e-01,
            vx: 1.66007664274403694e-03 * DAYS_PER_YEAR, vy: 7.69901118419740425e-03 * DAYS_PER_YEAR,
            vz: -6.90460016972063023e-05 * DAYS_PER_YEAR, mass: 9.54791938424326609e-04 * SOLAR_MASS,
        },
        Body {
            x: 8.34336671824457987e+00, y: 4.12479856412430479e+00, z: -4.03523417114321381e-01,
            vx: -2.76742510726862411e-03 * DAYS_PER_YEAR, vy: 4.99852801234917238e-03 * DAYS_PER_YEAR,
            vz: 2.30417297573763929e-05 * DAYS_PER_YEAR, mass: 2.85885980666130812e-04 * SOLAR_MASS,
        },
        Body {
            x: 1.28943695621391310e+01, y: -1.51111514016986312e+01, z: -2.23307578892655734e-01,
            vx: 2.96460137564761618e-03 * DAYS_PER_YEAR, vy: 2.37847173959480950e-03 * DAYS_PER_YEAR,
            vz: -2.96589568540237556e-05 * DAYS_PER_YEAR, mass: 4.36624404335156298e-05 * SOLAR_MASS,
        },
        Body {
            x: 1.53796971148509165e+01, y: -2.59193146099879641e+01, z: 1.79258772950371181e-01,
            vx: 2.68067772490389322e-03 * DAYS_PER_YEAR, vy: 1.62824170038242295e-03 * DAYS_PER_YEAR,
            vz: -9.51592254519715870e-05 * DAYS_PER_YEAR, mass: 5.15138902046611451e-05 * SOLAR_MASS,
        },
    ]
}

#[unsafe(no_mangle)]
pub extern "C" fn nbody(steps: i32) -> f64 {
    let mut bodies = create_bodies();
    let (mut px, mut py, mut pz) = (0.0, 0.0, 0.0);
    for b in &bodies {
        px += b.vx * b.mass;
        py += b.vy * b.mass;
        pz += b.vz * b.mass;
    }
    bodies[0].vx = -px / SOLAR_MASS;
    bodies[0].vy = -py / SOLAR_MASS;
    bodies[0].vz = -pz / SOLAR_MASS;

    let count = bodies.len();
    let dt = 0.01;
    for _ in 0..steps {
        for i in 0..count {
            let (left, right) = bodies.split_at_mut(i + 1);
            let a = &mut left[i];
            for b in right.iter_mut() {
                let dx = a.x - b.x;
                let dy = a.y - b.y;
                let dz = a.z - b.z;
                let distance_squared = dx * dx + dy * dy + dz * dz;
                let magnitude = dt / (distance_squared * distance_squared.sqrt());
                a.vx -= dx * b.mass * magnitude;
                a.vy -= dy * b.mass * magnitude;
                a.vz -= dz * b.mass * magnitude;
                b.vx += dx * a.mass * magnitude;
                b.vy += dy * a.mass * magnitude;
                b.vz += dz * a.mass * magnitude;
            }
        }
        for b in bodies.iter_mut() {
            b.x += dt * b.vx;
            b.y += dt * b.vy;
            b.z += dt * b.vz;
        }
    }

    let mut energy = 0.0;
    for i in 0..count {
        let a = &bodies[i];
        energy += 0.5 * a.mass * (a.vx * a.vx + a.vy * a.vy + a.vz * a.vz);
        for b in &bodies[i + 1..] {
            let dx = a.x - b.x;
            let dy = a.y - b.y;
            let dz = a.z - b.z;
            energy -= (a.mass * b.mass) / (dx * dx + dy * dy + dz * dz).sqrt();
        }
    }
    energy
}

#[unsafe(no_mangle)]
pub extern "C" fn hashmap(n: i32) -> i32 {
    let mut x: i64 = 42;
    let mut counts: HashMap<i64, i32> = HashMap::new();
    for _ in 0..n {
        x = (x * 48271) % 2147483647;
        *counts.entry(x % 50000).or_insert(0) += 1;
    }
    let mut hits = 0;
    for _ in 0..n {
        x = (x * 48271) % 2147483647;
        if let Some(found) = counts.get(&(x % 100000)) {
            hits += found;
        }
    }
    counts.len() as i32 + hits
}

const WIDTH: usize = 480;
const HEIGHT: usize = 320;

static mut PIXELS: [u8; WIDTH * HEIGHT] = [0; WIDTH * HEIGHT];

/// Writes rows into a buffer that holds the whole image, and returns its address.
/// A pixel is one byte, with 255 for points inside the set, so longer escapes are clamped to 254.
#[unsafe(no_mangle)]
pub extern "C" fn mandelbrot(first_row: i32, row_count: i32, max_iterations: i32) -> *const u8 {
    let pixels = unsafe { &mut *(&raw mut PIXELS) };
    for y in first_row as usize..(first_row + row_count) as usize {
        let cy = -1.0 + y as f64 * 0.00625;
        for x in 0..WIDTH {
            let cx = -2.25 + x as f64 * 0.00625;
            let (mut zr, mut zi, mut i) = (0.0f64, 0.0f64, 0i32);
            while i < max_iterations {
                let zr2 = zr * zr;
                let zi2 = zi * zi;
                if zr2 + zi2 > 4.0 {
                    break;
                }
                zi = 2.0 * zr * zi + cy;
                zr = zr2 - zi2 + cx;
                i += 1;
            }
            pixels[y * WIDTH + x] = if i == max_iterations { 255 } else { i.min(254) as u8 };
        }
    }
    pixels.as_ptr()
}
