<?php
function bench_fib(int $n): int
{
    return $n < 2 ? $n : bench_fib($n - 1) + bench_fib($n - 2);
}

function bench_sieve(int $n): int
{
    $composite = array_fill(0, $n + 1, false);
    $count = 0;
    for ($i = 2; $i <= $n; $i++) {
        if ($composite[$i]) continue;
        $count++;
        for ($j = $i * $i; $j <= $n; $j += $i) $composite[$j] = true;
    }
    return $count;
}

final class Body
{
    public function __construct(
        public float $x, public float $y, public float $z,
        public float $vx, public float $vy, public float $vz,
        public float $mass,
    ) {}
}

function bench_nbody(int $steps): float
{
    $solarMass = 4 * M_PI * M_PI;
    $daysPerYear = 365.24;
    $bodies = [
        new Body(0, 0, 0, 0, 0, 0, $solarMass),
        new Body(4.84143144246472090e+00, -1.16032004402742839e+00, -1.03622044471123109e-01,
            1.66007664274403694e-03 * $daysPerYear, 7.69901118419740425e-03 * $daysPerYear,
            -6.90460016972063023e-05 * $daysPerYear, 9.54791938424326609e-04 * $solarMass),
        new Body(8.34336671824457987e+00, 4.12479856412430479e+00, -4.03523417114321381e-01,
            -2.76742510726862411e-03 * $daysPerYear, 4.99852801234917238e-03 * $daysPerYear,
            2.30417297573763929e-05 * $daysPerYear, 2.85885980666130812e-04 * $solarMass),
        new Body(1.28943695621391310e+01, -1.51111514016986312e+01, -2.23307578892655734e-01,
            2.96460137564761618e-03 * $daysPerYear, 2.37847173959480950e-03 * $daysPerYear,
            -2.96589568540237556e-05 * $daysPerYear, 4.36624404335156298e-05 * $solarMass),
        new Body(1.53796971148509165e+01, -2.59193146099879641e+01, 1.79258772950371181e-01,
            2.68067772490389322e-03 * $daysPerYear, 1.62824170038242295e-03 * $daysPerYear,
            -9.51592254519715870e-05 * $daysPerYear, 5.15138902046611451e-05 * $solarMass),
    ];

    $px = $py = $pz = 0.0;
    foreach ($bodies as $b) {
        $px += $b->vx * $b->mass;
        $py += $b->vy * $b->mass;
        $pz += $b->vz * $b->mass;
    }
    $bodies[0]->vx = -$px / $solarMass;
    $bodies[0]->vy = -$py / $solarMass;
    $bodies[0]->vz = -$pz / $solarMass;

    $count = count($bodies);
    $dt = 0.01;
    for ($s = 0; $s < $steps; $s++) {
        for ($i = 0; $i < $count; $i++) {
            $a = $bodies[$i];
            for ($j = $i + 1; $j < $count; $j++) {
                $b = $bodies[$j];
                $dx = $a->x - $b->x;
                $dy = $a->y - $b->y;
                $dz = $a->z - $b->z;
                $distanceSquared = $dx * $dx + $dy * $dy + $dz * $dz;
                $magnitude = $dt / ($distanceSquared * sqrt($distanceSquared));
                $a->vx -= $dx * $b->mass * $magnitude;
                $a->vy -= $dy * $b->mass * $magnitude;
                $a->vz -= $dz * $b->mass * $magnitude;
                $b->vx += $dx * $a->mass * $magnitude;
                $b->vy += $dy * $a->mass * $magnitude;
                $b->vz += $dz * $a->mass * $magnitude;
            }
        }
        foreach ($bodies as $b) {
            $b->x += $dt * $b->vx;
            $b->y += $dt * $b->vy;
            $b->z += $dt * $b->vz;
        }
    }

    $energy = 0.0;
    for ($i = 0; $i < $count; $i++) {
        $a = $bodies[$i];
        $energy += 0.5 * $a->mass * ($a->vx * $a->vx + $a->vy * $a->vy + $a->vz * $a->vz);
        for ($j = $i + 1; $j < $count; $j++) {
            $b = $bodies[$j];
            $dx = $a->x - $b->x;
            $dy = $a->y - $b->y;
            $dz = $a->z - $b->z;
            $energy -= ($a->mass * $b->mass) / sqrt($dx * $dx + $dy * $dy + $dz * $dz);
        }
    }
    return $energy;
}

// php-wasm is a 32-bit build, where $x * 48271 overflows an int; a float holds
// the product exactly, so fmod gives the same sequence on 32-bit and 64-bit PHP.
function bench_hashmap(int $n): int
{
    $x = 42;
    $counts = [];
    for ($i = 0; $i < $n; $i++) {
        $x = (int) fmod($x * 48271, 2147483647);
        $key = $x % 50000;
        $counts[$key] = ($counts[$key] ?? 0) + 1;
    }
    $hits = 0;
    for ($i = 0; $i < $n; $i++) {
        $x = (int) fmod($x * 48271, 2147483647);
        $hits += $counts[$x % 100000] ?? 0;
    }
    return count($counts) + $hits;
}

/**
 * Returns the pixels as hex, because php-wasm decodes its output as UTF-8 text.
 * A pixel is one byte, with 255 for points inside the set, so longer escapes are clamped to 254.
 */
function bench_mandelbrot($firstRow, $rowCount, $maxIterations)
{
    $pixels = '';
    for ($y = $firstRow; $y < $firstRow + $rowCount; $y++) {
        $cy = -1.0 + $y * 0.00625;
        for ($x = 0; $x < 480; $x++) {
            $cx = -2.25 + $x * 0.00625;
            $zr = 0.0;
            $zi = 0.0;
            $i = 0;
            while ($i < $maxIterations) {
                $zr2 = $zr * $zr;
                $zi2 = $zi * $zi;
                if ($zr2 + $zi2 > 4.0) {
                    break;
                }
                $zi = 2.0 * $zr * $zi + $cy;
                $zr = $zr2 - $zi2 + $cx;
                $i++;
            }
            $pixels .= chr($i === $maxIterations ? 255 : min($i, 254));
        }
    }
    return bin2hex($pixels);
}
