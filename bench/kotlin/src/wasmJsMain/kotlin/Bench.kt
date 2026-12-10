@file:OptIn(ExperimentalJsExport::class)

import kotlin.math.PI
import kotlin.math.sqrt

fun main() {}

@JsExport
fun fib(n: Int): Int = if (n < 2) n else fib(n - 1) + fib(n - 2)

@JsExport
fun sieve(n: Int): Int {
    val composite = BooleanArray(n + 1)
    var count = 0
    for (i in 2..n) {
        if (composite[i]) continue
        count++
        if (i <= n / i) {
            var j = i * i
            while (j <= n) {
                composite[j] = true
                j += i
            }
        }
    }
    return count
}

class Body(
    var x: Double, var y: Double, var z: Double,
    var vx: Double, var vy: Double, var vz: Double,
    val mass: Double,
)

const val SOLAR_MASS = 4 * PI * PI
const val DAYS_PER_YEAR = 365.24

fun createBodies() = arrayOf(
    Body(0.0, 0.0, 0.0, 0.0, 0.0, 0.0, SOLAR_MASS),
    Body(4.84143144246472090e+00, -1.16032004402742839e+00, -1.03622044471123109e-01,
        1.66007664274403694e-03 * DAYS_PER_YEAR, 7.69901118419740425e-03 * DAYS_PER_YEAR,
        -6.90460016972063023e-05 * DAYS_PER_YEAR, 9.54791938424326609e-04 * SOLAR_MASS),
    Body(8.34336671824457987e+00, 4.12479856412430479e+00, -4.03523417114321381e-01,
        -2.76742510726862411e-03 * DAYS_PER_YEAR, 4.99852801234917238e-03 * DAYS_PER_YEAR,
        2.30417297573763929e-05 * DAYS_PER_YEAR, 2.85885980666130812e-04 * SOLAR_MASS),
    Body(1.28943695621391310e+01, -1.51111514016986312e+01, -2.23307578892655734e-01,
        2.96460137564761618e-03 * DAYS_PER_YEAR, 2.37847173959480950e-03 * DAYS_PER_YEAR,
        -2.96589568540237556e-05 * DAYS_PER_YEAR, 4.36624404335156298e-05 * SOLAR_MASS),
    Body(1.53796971148509165e+01, -2.59193146099879641e+01, 1.79258772950371181e-01,
        2.68067772490389322e-03 * DAYS_PER_YEAR, 1.62824170038242295e-03 * DAYS_PER_YEAR,
        -9.51592254519715870e-05 * DAYS_PER_YEAR, 5.15138902046611451e-05 * SOLAR_MASS),
)

@JsExport
fun nbody(steps: Int): Double {
    val bodies = createBodies()
    var px = 0.0
    var py = 0.0
    var pz = 0.0
    for (b in bodies) {
        px += b.vx * b.mass
        py += b.vy * b.mass
        pz += b.vz * b.mass
    }
    bodies[0].vx = -px / SOLAR_MASS
    bodies[0].vy = -py / SOLAR_MASS
    bodies[0].vz = -pz / SOLAR_MASS

    val count = bodies.size
    val dt = 0.01
    repeat(steps) {
        for (i in 0 until count) {
            val a = bodies[i]
            for (j in i + 1 until count) {
                val b = bodies[j]
                val dx = a.x - b.x
                val dy = a.y - b.y
                val dz = a.z - b.z
                val distanceSquared = dx * dx + dy * dy + dz * dz
                val magnitude = dt / (distanceSquared * sqrt(distanceSquared))
                a.vx -= dx * b.mass * magnitude
                a.vy -= dy * b.mass * magnitude
                a.vz -= dz * b.mass * magnitude
                b.vx += dx * a.mass * magnitude
                b.vy += dy * a.mass * magnitude
                b.vz += dz * a.mass * magnitude
            }
        }
        for (b in bodies) {
            b.x += dt * b.vx
            b.y += dt * b.vy
            b.z += dt * b.vz
        }
    }

    var energy = 0.0
    for (i in 0 until count) {
        val a = bodies[i]
        energy += 0.5 * a.mass * (a.vx * a.vx + a.vy * a.vy + a.vz * a.vz)
        for (j in i + 1 until count) {
            val b = bodies[j]
            val dx = a.x - b.x
            val dy = a.y - b.y
            val dz = a.z - b.z
            energy -= (a.mass * b.mass) / sqrt(dx * dx + dy * dy + dz * dz)
        }
    }
    return energy
}

@JsExport
fun hashmap(n: Int): Int {
    var x = 42L
    val counts = HashMap<Long, Int>()
    repeat(n) {
        x = (x * 48271) % 2147483647
        val key = x % 50000
        counts[key] = (counts[key] ?: 0) + 1
    }
    var hits = 0
    repeat(n) {
        x = (x * 48271) % 2147483647
        hits += counts[x % 100000] ?: 0
    }
    return counts.size + hits
}

private const val WIDTH = 480

/**
 * Returns one char per pixel, since a String is what Kotlin/Wasm hands to JS without copying by hand.
 * A pixel is one byte, with 255 for points inside the set, so longer escapes are clamped to 254.
 */
@JsExport
fun mandelbrot(firstRow: Int, rowCount: Int, maxIterations: Int): String {
    val pixels = CharArray(rowCount * WIDTH)
    for (y in firstRow until firstRow + rowCount) {
        val cy = -1.0 + y * 0.00625
        for (x in 0 until WIDTH) {
            val cx = -2.25 + x * 0.00625
            var zr = 0.0
            var zi = 0.0
            var i = 0
            while (i < maxIterations) {
                val zr2 = zr * zr
                val zi2 = zi * zi
                if (zr2 + zi2 > 4.0) break
                zi = 2.0 * zr * zi + cy
                zr = zr2 - zi2 + cx
                i++
            }
            pixels[(y - firstRow) * WIDTH + x] = Char(if (i == maxIterations) 255 else minOf(i, 254))
        }
    }
    return pixels.concatToString()
}
