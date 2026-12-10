def bench_fib(n)
  n < 2 ? n : bench_fib(n - 1) + bench_fib(n - 2)
end

def bench_sieve(n)
  composite = Array.new(n + 1, false)
  count = 0
  i = 2
  while i <= n
    unless composite[i]
      count += 1
      j = i * i
      while j <= n
        composite[j] = true
        j += i
      end
    end
    i += 1
  end
  count
end

Body = Struct.new(:x, :y, :z, :vx, :vy, :vz, :mass)

def bench_nbody(steps)
  solar_mass = 4 * Math::PI * Math::PI
  days_per_year = 365.24
  bodies = [
    Body.new(0.0, 0.0, 0.0, 0.0, 0.0, 0.0, solar_mass),
    Body.new(4.84143144246472090e+00, -1.16032004402742839e+00, -1.03622044471123109e-01,
      1.66007664274403694e-03 * days_per_year, 7.69901118419740425e-03 * days_per_year,
      -6.90460016972063023e-05 * days_per_year, 9.54791938424326609e-04 * solar_mass),
    Body.new(8.34336671824457987e+00, 4.12479856412430479e+00, -4.03523417114321381e-01,
      -2.76742510726862411e-03 * days_per_year, 4.99852801234917238e-03 * days_per_year,
      2.30417297573763929e-05 * days_per_year, 2.85885980666130812e-04 * solar_mass),
    Body.new(1.28943695621391310e+01, -1.51111514016986312e+01, -2.23307578892655734e-01,
      2.96460137564761618e-03 * days_per_year, 2.37847173959480950e-03 * days_per_year,
      -2.96589568540237556e-05 * days_per_year, 4.36624404335156298e-05 * solar_mass),
    Body.new(1.53796971148509165e+01, -2.59193146099879641e+01, 1.79258772950371181e-01,
      2.68067772490389322e-03 * days_per_year, 1.62824170038242295e-03 * days_per_year,
      -9.51592254519715870e-05 * days_per_year, 5.15138902046611451e-05 * solar_mass),
  ]

  px = py = pz = 0.0
  bodies.each do |b|
    px += b.vx * b.mass
    py += b.vy * b.mass
    pz += b.vz * b.mass
  end
  bodies[0].vx = -px / solar_mass
  bodies[0].vy = -py / solar_mass
  bodies[0].vz = -pz / solar_mass

  count = bodies.size
  dt = 0.01
  steps.times do
    i = 0
    while i < count
      a = bodies[i]
      j = i + 1
      while j < count
        b = bodies[j]
        dx = a.x - b.x
        dy = a.y - b.y
        dz = a.z - b.z
        distance_squared = dx * dx + dy * dy + dz * dz
        magnitude = dt / (distance_squared * Math.sqrt(distance_squared))
        a.vx -= dx * b.mass * magnitude
        a.vy -= dy * b.mass * magnitude
        a.vz -= dz * b.mass * magnitude
        b.vx += dx * a.mass * magnitude
        b.vy += dy * a.mass * magnitude
        b.vz += dz * a.mass * magnitude
        j += 1
      end
      i += 1
    end
    bodies.each do |b|
      b.x += dt * b.vx
      b.y += dt * b.vy
      b.z += dt * b.vz
    end
  end

  energy = 0.0
  bodies.each_with_index do |a, i|
    energy += 0.5 * a.mass * (a.vx * a.vx + a.vy * a.vy + a.vz * a.vz)
    ((i + 1)...count).each do |j|
      b = bodies[j]
      dx = a.x - b.x
      dy = a.y - b.y
      dz = a.z - b.z
      energy -= (a.mass * b.mass) / Math.sqrt(dx * dx + dy * dy + dz * dz)
    end
  end
  energy
end

def bench_hashmap(n)
  x = 42
  counts = Hash.new(0)
  n.times do
    x = (x * 48271) % 2147483647
    counts[x % 50000] += 1
  end
  hits = 0
  n.times do
    x = (x * 48271) % 2147483647
    hits += counts.fetch(x % 100000, 0)
  end
  counts.size + hits
end

# Returns the pixels as hex, so no byte is reinterpreted as UTF-8 on its way to JS.
# A pixel is one byte, with 255 for points inside the set, so longer escapes are clamped to 254.
def bench_mandelbrot(first_row, row_count, max_iterations)
  pixels = []
  y = first_row
  while y < first_row + row_count
    cy = -1.0 + y * 0.00625
    x = 0
    while x < 480
      cx = -2.25 + x * 0.00625
      zr = 0.0
      zi = 0.0
      i = 0
      while i < max_iterations
        zr2 = zr * zr
        zi2 = zi * zi
        break if zr2 + zi2 > 4.0
        zi = 2.0 * zr * zi + cy
        zr = zr2 - zi2 + cx
        i += 1
      end
      pixels << (i == max_iterations ? 255 : [i, 254].min)
      x += 1
    end
    y += 1
  end
  pixels.pack('C*').unpack1('H*')
end
