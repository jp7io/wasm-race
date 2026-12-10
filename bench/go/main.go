package main

import (
	"math"
	"unsafe"
)

func main() {}

//go:wasmexport fib
func fib(n int32) int32 {
	if n < 2 {
		return n
	}
	return fib(n-1) + fib(n-2)
}

//go:wasmexport sieve
func sieve(n int32) int32 {
	composite := make([]bool, n+1)
	var count int32
	for i := int32(2); i <= n; i++ {
		if composite[i] {
			continue
		}
		count++
		if i <= n/i {
			for j := i * i; j <= n; j += i {
				composite[j] = true
			}
		}
	}
	return count
}

type body struct {
	x, y, z, vx, vy, vz, mass float64
}

const solarMass = 4 * math.Pi * math.Pi
const daysPerYear = 365.24

func createBodies() []body {
	return []body{
		{0, 0, 0, 0, 0, 0, solarMass},
		{4.84143144246472090e+00, -1.16032004402742839e+00, -1.03622044471123109e-01,
			1.66007664274403694e-03 * daysPerYear, 7.69901118419740425e-03 * daysPerYear,
			-6.90460016972063023e-05 * daysPerYear, 9.54791938424326609e-04 * solarMass},
		{8.34336671824457987e+00, 4.12479856412430479e+00, -4.03523417114321381e-01,
			-2.76742510726862411e-03 * daysPerYear, 4.99852801234917238e-03 * daysPerYear,
			2.30417297573763929e-05 * daysPerYear, 2.85885980666130812e-04 * solarMass},
		{1.28943695621391310e+01, -1.51111514016986312e+01, -2.23307578892655734e-01,
			2.96460137564761618e-03 * daysPerYear, 2.37847173959480950e-03 * daysPerYear,
			-2.96589568540237556e-05 * daysPerYear, 4.36624404335156298e-05 * solarMass},
		{1.53796971148509165e+01, -2.59193146099879641e+01, 1.79258772950371181e-01,
			2.68067772490389322e-03 * daysPerYear, 1.62824170038242295e-03 * daysPerYear,
			-9.51592254519715870e-05 * daysPerYear, 5.15138902046611451e-05 * solarMass},
	}
}

//go:wasmexport nbody
func nbody(steps int32) float64 {
	bodies := createBodies()
	var px, py, pz float64
	for i := range bodies {
		px += bodies[i].vx * bodies[i].mass
		py += bodies[i].vy * bodies[i].mass
		pz += bodies[i].vz * bodies[i].mass
	}
	bodies[0].vx = -px / solarMass
	bodies[0].vy = -py / solarMass
	bodies[0].vz = -pz / solarMass

	count := len(bodies)
	const dt = 0.01
	for s := int32(0); s < steps; s++ {
		for i := 0; i < count; i++ {
			a := &bodies[i]
			for j := i + 1; j < count; j++ {
				b := &bodies[j]
				dx := a.x - b.x
				dy := a.y - b.y
				dz := a.z - b.z
				distanceSquared := dx*dx + dy*dy + dz*dz
				magnitude := dt / (distanceSquared * math.Sqrt(distanceSquared))
				a.vx -= dx * b.mass * magnitude
				a.vy -= dy * b.mass * magnitude
				a.vz -= dz * b.mass * magnitude
				b.vx += dx * a.mass * magnitude
				b.vy += dy * a.mass * magnitude
				b.vz += dz * a.mass * magnitude
			}
		}
		for i := range bodies {
			b := &bodies[i]
			b.x += dt * b.vx
			b.y += dt * b.vy
			b.z += dt * b.vz
		}
	}

	energy := 0.0
	for i := 0; i < count; i++ {
		a := &bodies[i]
		energy += 0.5 * a.mass * (a.vx*a.vx + a.vy*a.vy + a.vz*a.vz)
		for j := i + 1; j < count; j++ {
			b := &bodies[j]
			dx := a.x - b.x
			dy := a.y - b.y
			dz := a.z - b.z
			energy -= (a.mass * b.mass) / math.Sqrt(dx*dx+dy*dy+dz*dz)
		}
	}
	return energy
}

//go:wasmexport hashmap
func hashmap(n int32) int32 {
	x := int64(42)
	counts := make(map[int64]int32)
	for i := int32(0); i < n; i++ {
		x = (x * 48271) % 2147483647
		counts[x%50000]++
	}
	var hits int32
	for i := int32(0); i < n; i++ {
		x = (x * 48271) % 2147483647
		hits += counts[x%100000]
	}
	return int32(len(counts)) + hits
}

const (
	width  = 480
	height = 320
)

var pixels [width * height]byte

// mandelbrot writes rows into a buffer that holds the whole image, and returns its address.
// A pixel is one byte, with 255 for points inside the set, so longer escapes are clamped to 254.
//
//go:wasmexport mandelbrot
func mandelbrot(firstRow, rowCount, maxIterations int32) int32 {
	for y := int(firstRow); y < int(firstRow+rowCount); y++ {
		cy := -1.0 + float64(y)*0.00625
		for x := 0; x < width; x++ {
			cx := -2.25 + float64(x)*0.00625
			zr, zi, i := 0.0, 0.0, int32(0)
			for i < maxIterations {
				zr2 := zr * zr
				zi2 := zi * zi
				if zr2+zi2 > 4.0 {
					break
				}
				zi = 2.0*zr*zi + cy
				zr = zr2 - zi2 + cx
				i++
			}
			if i == maxIterations {
				pixels[y*width+x] = 255
			} else {
				pixels[y*width+x] = byte(min(i, 254))
			}
		}
	}
	return int32(uintptr(unsafe.Pointer(&pixels[0])))
}
