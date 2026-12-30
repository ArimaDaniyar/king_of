const TAU = Math.PI * 2
const mix = (a, b, t) => a + (b - a) * t
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }
const rnd = (a, b) => a + Math.random() * (b - a)
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const HT = new Float32Array(65536)
for (let i = 0; i < 65536; i++) { const s = Math.sin((i % 256) * 127.1 + (i >> 8) * 311.7) * 43758.5453; HT[i] = s - Math.floor(s) }
const hash2 = (x, y) => HT[(x & 255) | ((y & 255) << 8)]
function vnoise(x, y, wrap = 0) {
  let ix = Math.floor(x), iy = Math.floor(y)
  const fx = x - ix, fy = y - iy, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy)
  let jx = ix + 1, jy = iy + 1
  if (wrap) { ix = ((ix % wrap) + wrap) % wrap; iy = ((iy % wrap) + wrap) % wrap; jx = ((jx % wrap) + wrap) % wrap; jy = ((jy % wrap) + wrap) % wrap }
  return mix(mix(hash2(ix, iy), hash2(jx, iy), u), mix(hash2(ix, jy), hash2(jx, jy), u), v)
}
function fbm(x, y, oct = 4, wrap = 0) {
  let s = 0, a = 0.5, n = 0
  for (let i = 0; i < oct; i++) { s += vnoise(x, y, wrap) * a; n += a; a *= 0.5; x *= 2; y *= 2; wrap *= 2 }
  return s / n
}
function seeded(s) {
  return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}

const LAND = 186
const CASTLE_R = 10.4
const WALL_R = 37, WALL_N = 12, GATE_W = 2.3
const HILLS = [{ x: 0, z: 118, r: 40, h: 6 }, { x: -102, z: -59, r: 40, h: 9 }, { x: 102, z: -59, r: 40, h: 7 }]
HILLS.forEach(h => { h.face = Math.atan2(-h.x, -h.z) })
const LAKE = { x: 72, z: 44, r: 20 }
const WATER_Y = -1.5
const RIFT = { x: 0, z: 0, r: 15 }
const CAVE_IN = { x: 40, z: 33, r: 3.2 }
const CAVE = { x: 1000, z: 0 }
const HALL = i => ({ x: 1800 + i * 200, z: 0 })
const VAL = { x: 3000, z: 0, r: 15.5 }
const zoneOf = p => p.x < 500 ? 0 : p.x < 1500 ? 1 : p.x < 2600 ? 2 : 3
const hallOf = x => clamp(Math.round((x - 1800) / 200), 0, 2)
const HALL_BOX = { w: 12.4, back: -16.2, front: 16.6, top: 12 }
const HALL_SPOT = { exit: [0, 15.6, 2.6], throne: [0, -13.2, 2.2], forge: [-10.2, 3, 1.9], chest: [-10.2, -6, 1.5], army: [10, 3, 1.9], portal: [10.4, -6.5, 1.6], feast: [-9.8, 10.4, 2] }
const HALL_SOLID = [...[-11, -4, 3, 10].flatMap(z => [[-6.6, z, 0.85], [6.6, z, 0.85]]), [0, -13.6, 1.5], [-10.4, 3, 1.5], [-10.9, -6, 1], [10.2, 3, 1.5], [11.4, -6.5, 1], [-10.6, 9.4, 1.2], [-10.6, 11.4, 1.2], [11, 10.4, 1.5]]
const ROADS = [[0, 118, 0, 0], [-102, -59, 0, 0], [102, -59, 0, 0], [0, 0, 40, 33]]
const front = (i, d, side = 0) => { const h = HILLS[i], s = Math.sin(h.face), c = Math.cos(h.face); return { x: h.x + s * d + c * side, z: h.z + c * d - s * side } }
const PLOTS = 22, OUTER = [0, -1, 1, -2, 2, -3, 3, -4, 4, -5, 5, -6]
const plotAt = (i, k) => { const h = HILLS[i], far = k > 9, a = h.face + (far ? (OUTER[k - 10] + 0.5) / 12 : (k + 0.5) / 10) * TAU, d = far ? 29.5 : 20; return { x: h.x + Math.sin(a) * d, z: h.z + Math.cos(a) * d } }

const ROOMS = [[0, 0, 9], [34, 6, 14], [30, 46, 13], [70, -12, 12], [80, 38, 18], [42, -34, 10], [106, 6, 9]]
const HALLS = [[0, 1], [1, 2], [1, 3], [3, 4], [2, 4], [1, 5], [3, 5], [3, 6], [4, 6]]
const CHESTS = [[1, 2.2, 0], [1, 5.4, 0], [2, 1.2, 0], [2, 3.4, 1], [3, 5.2, 1], [5, 2.6, 1], [5, 3.7, 2], [6, 1.6, 1], [6, 2.7, 2], [4, 0.9, 2]]
function caveEdge(x, z) {
  x -= CAVE.x; z -= CAVE.z
  let d = 99
  for (const [a, b, r] of ROOMS) d = Math.min(d, Math.hypot(x - a, z - b) - r)
  for (const [i, j] of HALLS) {
    const [ax, az] = ROOMS[i], [bx, bz] = ROOMS[j], vx = bx - ax, vz = bz - az, t = clamp(((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz), 0, 1)
    d = Math.min(d, Math.hypot(x - ax - vx * t, z - az - vz * t) - 3.6)
  }
  return d + (fbm(x * 0.22 + 60, z * 0.22 + 60, 2) - 0.5) * 2.4
}
const caveFloor = (x, z) => (fbm(x * 0.16, z * 0.16 + 30, 3) - 0.5) * 0.9 + smooth(-0.9, 2.6, caveEdge(x, z)) * 7
const caveCeil = (x, z) => 8.2 + (fbm(x * 0.2 + 9, z * 0.2, 2) - 0.5) * 2.6 - smooth(-3.5, 2.6, caveEdge(x, z)) * 3.6
const inCave = p => zoneOf(p) === 1, away = p => p.x > 500

function rawHeight(x, z) {
  let h = 1.6 + (fbm(x * 0.019 + 7, z * 0.019 + 3) - 0.5) * 15 + (fbm(x * 0.09 + 40, z * 0.09 + 40) - 0.5) * 1.5
  if (h < -0.7) h = -0.7 + (h + 0.7) * 0.12
  const r = Math.hypot(x, z), m = smooth(182, 268, r)
  if (m > 0) h += m * (16 + Math.pow(1 - Math.abs(fbm(x * 0.012 + 90, z * 0.012 + 90, 5) * 2 - 1), 1.6) * 88)
  h = mix(h, -5, 1 - smooth(11, 27, Math.hypot(x - LAKE.x, z - LAKE.z)))
  h = mix(h, 2.2, 1 - smooth(RIFT.r, RIFT.r + 16, r))
  h = mix(h, 1.6, 1 - smooth(5, 11, Math.hypot(x - CAVE_IN.x, z - CAVE_IN.z)))
  for (const c of HILLS) h = mix(h, c.h, 1 - smooth(c.r, c.r + 20, Math.hypot(x - c.x, z - c.z)))
  return h
}
function rawRoad(x, z) {
  let d = 99
  for (const [ax, az, bx, bz] of ROADS) {
    const vx = bx - ax, vz = bz - az, t = clamp(((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz), 0, 1)
    const wob = Math.sin((x - z) * 0.09) * 1.3 * Math.min(1, t * 6)
    d = Math.min(d, Math.hypot(x - ax - vx * t + wob, z - az - vz * t + wob))
  }
  let m = 1 - smooth(1.4, 3.1, d)
  m = Math.max(m, 0.75 * (1 - smooth(8, 14, Math.hypot(x, z))), 1 - smooth(3, 5.5, Math.hypot(x - CAVE_IN.x, z - CAVE_IN.z)))
  HILLS.forEach((c, i) => {
    const q = Math.hypot(x - c.x, z - c.z)
    if (q > 41) return
    m = Math.max(m, 1 - smooth(11, 14.2, q), 0.9 * (1 - smooth(1.1, 2.6, Math.abs(q - WALL_R))))
    for (let k = 0; k < PLOTS; k++) { const p = plotAt(i, k); m = Math.max(m, (k > 9 ? 0.42 : 1) * (1 - smooth(3.2, 4.4, Math.hypot(x - p.x, z - p.z)))) }
  })
  return m
}
const GN = 640, GS = 512
const grid = new Float32Array(GN * GN * 4)
function buildGrid() {
  for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) {
    const x = (i + 0.5) / GN * GS - GS / 2, z = (j + 0.5) / GN * GS - GS / 2, k = (j * GN + i) * 4, w = (fbm(x * 0.03, z * 0.03 + 9, 2) - 0.5) * 40
    grid[k] = rawHeight(x, z)
    grid[k + 1] = Math.hypot(x, z) < 195 ? rawRoad(x, z) : 0
    grid[k + 2] = 1 - smooth(48, 92, Math.hypot(x - HILLS[1].x, z - HILLS[1].z) + w)
    grid[k + 3] = 1 - smooth(48, 92, Math.hypot(x - HILLS[2].x, z - HILLS[2].z) + w)
  }
}
function gridAt(x, z, c) {
  const u = (x + GS / 2) / GS * GN - 0.5, v = (z + GS / 2) / GS * GN - 0.5, i = Math.floor(u), j = Math.floor(v)
  if (i < 0 || j < 0 || i > GN - 2 || j > GN - 2) return c ? 0 : rawHeight(x, z)
  const fu = u - i, fv = v - j, k = (j * GN + i) * 4 + c
  return mix(mix(grid[k], grid[k + 4], fu), mix(grid[k + GN * 4], grid[k + GN * 4 + 4], fu), fv)
}
const hallFloor = (x, z) => 0.9 * (1 - smooth(-10.6, -9, z)) * (1 - smooth(4.4, 5.4, Math.abs(x - HALL(hallOf(x)).x)))
const hAt = (x, z) => x < 500 ? gridAt(x, z, 0) : x < 1500 ? caveFloor(x, z) : x < 2600 ? hallFloor(x, z) : 0
