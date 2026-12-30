const TEAM = ['#b3182f', '#6a3fd0', '#b8561a', '#2a2440', '#7a5a30']
const geoCache = {}
const cached = (key, make) => geoCache[key] ||= make()
const V = (x, y, z) => new THREE.Vector3(x, y, z)

function rbox(w, h, d, r = 0.08, uv = 0.5) {
  r = Math.min(r, w / 2, h / 2, d / 2)
  const seg = r > 0.16 ? 5 : 3, g = new THREE.BoxGeometry(1, 1, 1, seg, seg, seg), p = g.attributes.position, n = g.attributes.normal, t = g.attributes.uv, hs = 0.5 / seg
  const face = [], v = V()
  for (let i = 0; i < p.count; i++) {
    face[0] = Math.abs(n.getX(i)); face[1] = Math.abs(n.getY(i))
    v.set(p.getX(i), p.getY(i), p.getZ(i))
    const sx = Math.sign(v.x), sy = Math.sign(v.y), sz = Math.sign(v.z)
    v.x -= sx * hs; v.y -= sy * hs; v.z -= sz * hs
    v.normalize()
    const x = sx * (w / 2 - r) + v.x * r, y = sy * (h / 2 - r) + v.y * r, z = sz * (d / 2 - r) + v.z * r
    p.setXYZ(i, x, y, z); n.setXYZ(i, v.x, v.y, v.z)
    t.setXY(i, (face[0] > 0.5 ? z : x) * uv, (face[1] > 0.5 ? z : y) * uv)
  }
  return g
}
function scaleUv(g, u, v) { const t = g.attributes.uv; for (let i = 0; i < t.count; i++) t.setXY(i, t.getX(i) * u, t.getY(i) * v); return g }
const cyl = (rt, rb, h, seg = 28, uv = 0.5) => scaleUv(new THREE.CylinderGeometry(rt, rb, h, seg), Math.max(1, Math.round(rb * TAU * uv)), h * uv)
const lathe = (pts, seg = 28) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(Math.max(x, 0.0001), y)), seg)
const ball = (x, y = x, z = x, s = 18) => new THREE.SphereGeometry(1, s, Math.round(s * 0.7)).scale(x, y, z)
const torus = (r, t, a = TAU, s = 24) => new THREE.TorusGeometry(r, t, 8, s, a)
function spire(r, h) {
  const p = []
  for (let i = 0; i <= 10; i++) { const t = i / 10; p.push([r * (Math.pow(1 - t, 1.25) * 0.86 + Math.pow(1 - t, 6) * 0.16), h * t]) }
  return scaleUv(lathe([[0, -0.02], [r * 0.95, -0.06], ...p]), Math.max(2, Math.round(r * 2)), Math.max(1, h * 0.45))
}
function rod(a, b, r1, r2, seg = 10) {
  const d = b.clone().sub(a), l = d.length(), p = []
  for (let i = 0; i <= 4; i++) { const t = i / 4 * Math.PI / 2; p.push([Math.sin(t) * r1, -Math.cos(t) * r1]) }
  for (let i = 0; i <= 4; i++) { const t = i / 4 * Math.PI / 2; p.push([Math.cos(t) * r2, l + Math.sin(t) * r2]) }
  return lathe(p, seg).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())).translate(a.x, a.y, a.z)
}
function gable(w, h, d, over = 0.3) {
  const a = Math.atan2(h, w / 2), l = Math.hypot(h, w / 2) + over
  const side = s => scaleUv(rbox(l, 0.16, d + over * 2, 0.05, 1), 0.55, 0.55).rotateZ(-s * a).translate(s * (w / 2 - Math.cos(a) * (l / 2 - over)), Math.sin(a) * (l / 2 - over) + 0.04, 0)
  return [side(1), side(-1)]
}
function prism(w, h, d) {
  const s = new THREE.Shape()
  s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.closePath()
  return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2)
}
function arch(w, h, d) {
  const s = new THREE.Shape()
  s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h - w / 2); s.absarc(0, h - w / 2, w / 2, 0, Math.PI); s.closePath()
  return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 14 })
}

function join(list, extra) {
  const gs = list.map(([g, color]) => [g, C(color)])
  const n = gs.reduce((s, [g]) => s + g.attributes.position.count, 0), t = gs.reduce((s, [g]) => s + (g.index ? g.index.count : g.attributes.position.count), 0)
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), col = new Float32Array(n * 3), idx = n > 65535 ? new Uint32Array(t) : new Uint16Array(t)
  let o = 0, f = 0
  gs.forEach(([g, c], k) => {
    const m = g.attributes.position.count
    pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3)
    if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2)
    for (let i = 0; i < m; i++) { col[(o + i) * 3] = c.r; col[(o + i) * 3 + 1] = c.g; col[(o + i) * 3 + 2] = c.b }
    if (g.index) { const a = g.index.array; for (let i = 0; i < a.length; i++) idx[f++] = a[i] + o } else for (let i = 0; i < m; i++) idx[f++] = o + i
    extra?.(k, o, m, pos)
    o += m
  })
  const out = new THREE.BufferGeometry()
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3))
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); out.setAttribute('color', new THREE.BufferAttribute(col, 3))
  out.setIndex(new THREE.BufferAttribute(idx, 1))
  return out
}
function thin(g, cell, from = g) {
  const p = g.attributes.position.array, q = g.attributes.normal.array, c = g.attributes.color.array, s = g.attributes.skinIndex?.array, src = from.index.array, n = p.length / 3, home = new Float64Array(n).fill(-1), rep = new Uint32Array(n), seen = new Map(), out = []
  const at = i => {
    if (home[i] >= 0) return
    const x = Math.round(p[i * 3] / cell) + 2048, y = Math.round(p[i * 3 + 1] / cell) + 2048, z = Math.round(p[i * 3 + 2] / cell) + 2048, a = q[i * 3], b = q[i * 3 + 1], d = q[i * 3 + 2], u = Math.abs(a), v = Math.abs(b), w = Math.abs(d)
    home[i] = ((x * 4096 + y) * 4096 + z) * 32 + (s ? s[i * 4] : 0)
    const face = u > v && u > w ? (a > 0 ? 0 : 1) : v > w ? (b > 0 ? 2 : 3) : d > 0 ? 4 : 5, tone = Math.round(c[i * 3] * 5) * 36 + Math.round(c[i * 3 + 1] * 5) * 6 + Math.round(c[i * 3 + 2] * 5), key = home[i] * 2048 + tone * 8 + face, was = seen.get(key)
    if (was === undefined) { seen.set(key, i); rep[i] = i } else rep[i] = was
  }
  for (let i = 0; i < src.length; i += 3) {
    const [a, b, d] = [src[i], src[i + 1], src[i + 2]]
    at(a); at(b); at(d)
    if (home[a] !== home[b] && home[b] !== home[d] && home[a] !== home[d]) out.push(rep[a], rep[b], rep[d])
  }
  const low = new THREE.BufferGeometry()
  for (const k in g.attributes) low.setAttribute(k, g.attributes[k])
  low.setIndex(out)
  if (g.boundingSphere) low.boundingSphere = g.boundingSphere
  return low
}
function kit() {
  const by = {}
  const add = (mat, geo, color, x = 0, y = 0, z = 0, ry = 0) => { if (ry) geo.rotateY(ry); (by[mat] ||= []).push([geo.translate(x, y, z), color]) }
  return { add, done: () => Object.entries(by).map(([m, l]) => [m, join(l)]) }
}
function assemble(parts) {
  const g = new THREE.Group()
  for (const [m, geo] of parts) {
    const o = new THREE.Mesh(geo, MATS[m])
    o.fine = geo; o.low = m === 'glow' ? geo : geo.low ||= thin(geo, 0.34)
    o.castShadow = m !== 'glow'
    o.receiveShadow = m !== 'glow'
    g.add(o)
  }
  return g
}

let ST, ST2, WD, WD2, WALL, TH, RM, TM
const PALETTES = [
  { a: '#cfc4b0', b: '#a99d8b', c: '#8a5a34', d: '#5e3b20', wall: '#f0dfc0', th: '#c98f45', rm: 'thatch' },
  { a: '#d3d6ea', b: '#a3a5c8', c: '#6f5a8a', d: '#463a66', wall: '#e9e6f6', th: '#5e3bb0', rm: 'roof' },
  { a: '#a39a86', b: '#7d7463', c: '#7a4f2c', d: '#4a2f1a', wall: '#a98258', th: '#7c6a3c', rm: 'hide' }
]
function dye(i) { const p = PALETTES[i]; ST = p.a; ST2 = p.b; WD = p.c; WD2 = p.d; WALL = p.wall; TH = p.th; RM = p.rm; TM = TEAM[i] }
function castleKit(color, lvl) {
  const { add, done } = kit(), W = 7.2, wh = 4 + lvl * 0.7
  add('stone', cyl(10.2, 10.6, 0.9, 48, 0.35), ST2, 0, 0.1, 0)
  const crown = (x, y, z, r, n) => {
    add('stone', cyl(r + 0.32, r, 0.8, 28), ST2, x, y, z)
    add('stone', cyl(r + 0.32, r + 0.32, 0.35, 28), ST, x, y + 0.55, z)
    for (let i = 0; i < n; i++) { const a = i / n * TAU; add('stone', rbox(0.5, 0.65, 0.34, 0.07), ST, x + Math.sin(a) * (r + 0.16), y + 1, z + Math.cos(a) * (r + 0.16), a) }
  }
  const slit = (x, y, z, a, w = 0.4, h = 1.1) => {
    add('stone', arch(w + 0.26, h + 0.26, 0.14), ST2, x, y - 0.12, z, a)
    add('glow', arch(w, h, 0.2), '#fff', x, y, z, a)
  }
  const wall = (x1, z1, x2, z2) => {
    const l = Math.hypot(x2 - x1, z2 - z1), a = Math.atan2(x2 - x1, z2 - z1) - Math.PI / 2, mx = (x1 + x2) / 2, mz = (z1 + z2) / 2, n = Math.floor(l / 1.05)
    add('stone', rbox(l, wh, 1.1, 0.06), ST, mx, 0.5 + wh / 2, mz, a)
    add('stone', rbox(l, 0.3, 1.45, 0.1), ST2, mx, 0.5 + wh, mz, a)
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; add('stone', rbox(0.6, 0.75, 0.4, 0.08), ST, mix(x1, x2, t) + mx / W * 0.45, wh + 1, mix(z1, z2, t) + mz / W * 0.45, a) }
  }
  wall(-W, -W, W, -W); wall(-W, -W, -W, W); wall(W, -W, W, W); wall(-W, W, -1.7, W); wall(1.7, W, W, W)
  for (const x of [-W, W]) for (const z of [-W, W]) {
    const th = wh + 2.6 + lvl * 0.7
    add('stone', cyl(1.65, 1.95, th, 32), ST, x, 0.4 + th / 2, z)
    add('stone', lathe([[1.98, 0], [2.15, 0.1], [2.05, 0.7], [1.9, 0.9]], 32), ST2, x, 0.4, z)
    crown(x, th + 0.3, z, 1.68, 10)
    add('stone', cyl(1.35, 1.35, 1.4, 24), ST, x, th + 1.3, z)
    add('roof', spire(1.95, 3.9 + lvl * 0.4), color, x, th + 1.95, z)
    add('gold', ball(0.13), '#ffcf4a', x, th + 5.95 + lvl * 0.4, z)
    const a = Math.atan2(x, z)
    slit(x + Math.sin(a) * 1.68, th * 0.62, z + Math.cos(a) * 1.68, a, 0.3)
    slit(x + (x > 0 ? 0 : 0), th * 0.62, z + (z > 0 ? 1.68 : -1.68), z > 0 ? 0 : Math.PI, 0.3)
  }
  for (const x of [-2.15, 2.15]) {
    add('stone', cyl(1.05, 1.2, wh + 2.4, 28), ST, x, 0.5 + wh / 2 + 1.2, W + 0.35)
    crown(x, wh + 2.8, W + 0.35, 1.08, 8)
    add('roof', spire(1.3, 2.6), color, x, wh + 3.7, W + 0.35)
    slit(x, wh * 0.75, W + 1.5, 0, 0.26, 0.9)
    add('plain', new THREE.PlaneGeometry(0.9, 2.4), color, x, wh * 0.45, W + 1.62)
    add('gold', rod(V(-0.6, 0, 0), V(0.6, 0, 0), 0.05, 0.05), '#ffcf4a', x, wh * 0.45 + 1.25, W + 1.6)
  }
  add('stone', rbox(3.4, wh * 0.55, 1.5, 0.06), ST, 0, 0.5 + wh * 0.93, W + 0.1)
  for (let i = -1; i <= 1; i++) add('stone', rbox(0.6, 0.7, 0.4, 0.08), ST, i * 1, wh * 1.2 + 1, W + 0.65)
  add('stone', torus(1.25, 0.22, Math.PI, 18), ST2, 0, wh * 0.66 - 0.35, W + 0.85)
  add('wood', arch(2.4, wh * 0.66 + 0.4, 0.2), WD2, 0, 0.4, W + 0.3)
  for (let i = -2; i <= 2; i++) add('gold', rod(V(i * 0.42, 0.6, W + 0.58), V(i * 0.42, wh * 0.6 - Math.abs(i) * 0.25 + 0.6, W + 0.58), 0.035, 0.035, 6), '#5b5a60')
  const kh = 7 + lvl * 2.2
  add('stone', rbox(7, kh, 6.4, 0.35), '#d8cfbd', 0, kh / 2 + 0.4, -1.6)
  add('stone', rbox(7.4, 0.5, 6.8, 0.15), ST2, 0, kh * 0.55, -1.6)
  add('stone', rbox(7.7, 0.6, 7.1, 0.18), ST2, 0, kh + 0.4, -1.6)
  for (const x of [-3.4, 3.4]) for (const z of [-4.7, 1.5]) {
    add('stone', cyl(0.85, 0.95, kh + 2, 24), ST, x, kh / 2 + 1.4, z)
    add('stone', cyl(1.1, 0.85, 0.6, 24), ST2, x, kh + 2.2, z)
    add('roof', spire(1.2, 3), color, x, kh + 2.5, z)
    add('gold', ball(0.1), '#ffcf4a', x, kh + 5.5, z)
  }
  const hip = new THREE.ConeGeometry(4.9, 4.2, 4, 6).toNonIndexed()
  hip.computeVertexNormals()
  add('roof', scaleUv(hip, 10, 2.4).rotateY(Math.PI / 4).scale(1, 1, 0.92), color, 0, kh + 2.7, -1.6)
  add('stone', cyl(1.35, 1.5, 5 + lvl, 28), '#d8cfbd', 0, kh + 2.5 + lvl / 2, -1.6)
  crown(0, kh + 5 + lvl, -1.6, 1.4, 9)
  add('roof', spire(1.75, 4.4), lvl > 2 ? '#d8a52c' : color, 0, kh + 6 + lvl, -1.6)
  add('wood', cyl(0.06, 0.08, 3, 8), WD2, 0, kh + 11.4 + lvl, -1.6)
  add('gold', ball(0.16), '#ffcf4a', 0, kh + 12.95 + lvl, -1.6)
  for (const x of [-1.9, 0, 1.9]) for (let y = wh + 1.2; y < kh - 0.8; y += 2.3) slit(x, y, 1.6, 0, 0.55, 1.25)
  for (const s of [-1, 1]) for (const z of [-3, -0.6]) slit(s * 3.5, kh * 0.66, z, s * Math.PI / 2, 0.5, 1.2)
  slit(0, kh + 3 + lvl * 0.6, -0.2, 0, 0.45, 1.1)
  if (lvl > 1) for (const s of [-1, 1]) {
    add('stone', cyl(1.2, 1.35, kh * 0.8, 24), ST, s * 5, kh * 0.4 + 0.4, -4.6)
    crown(s * 5, kh * 0.8, -4.6, 1.22, 8)
    add('roof', spire(1.5, 3.6), color, s * 5, kh * 0.8 + 0.9, -4.6)
  }
  return { parts: done(), flag: [0, kh + 12.2 + lvl, -1.6] }
}
function crystalGeo(r, h) {
  const g = lathe([[0, -h * 0.1], [r * 0.7, 0], [r, h * 0.55], [0, h]], 6).toNonIndexed()
  g.computeVertexNormals()
  return g
}
function mageKit(color, lvl) {
  const { add, done } = kit(), sky = kit(), ring = kit(), gold = '#ffcf4a', glowC = '#6fd8ff', roof = '#5a30b0'
  const win = (k, x, y, z, a, w = 0.45, h = 1.3) => { k.add('gold', arch(w + 0.2, h + 0.2, 0.12), gold, x, y - 0.1, z, a); k.add('glow', arch(w, h, 0.18), '#fff', x, y, z, a) }
  const tower = (k, x, y, z, r, h, rh) => {
    k.add('stone', lathe([[r * 1.25, 0], [r * 1.05, h * 0.08], [r * 0.9, h * 0.5], [r, h * 0.88], [r * 1.35, h]], 30), ST, x, y, z)
    k.add('gold', torus(r * 1.36, 0.08, TAU, 30).rotateX(Math.PI / 2), gold, x, y + h, z)
    k.add('gold', torus(r * 0.95, 0.05, TAU, 30).rotateX(Math.PI / 2), gold, x, y + h * 0.45, z)
    k.add('roof', spire(r * 1.55, rh), roof, x, y + h, z)
    k.add('crystal', crystalGeo(r * 0.16, r * 0.8), glowC, x, y + h + rh * 0.97, z)
    for (let i = 0; i < 4; i++) { const a = i * TAU / 4; win(k, x + Math.sin(a) * r * 0.93, y + h * 0.6, z + Math.cos(a) * r * 0.93, a, r * 0.32, h * 0.16 + 0.4) }
  }
  add('stone', cyl(10.2, 10.6, 0.7, 56, 0.35), ST2, 0, 0.1, 0); add('stone', cyl(9.2, 9.6, 0.7, 56, 0.35), ST, 0, 0.65, 0)
  add('gold', torus(9.3, 0.07, TAU, 64).rotateX(Math.PI / 2), gold, 0, 1.02, 0)
  const n = 18
  for (let i = 0; i < n; i++) {
    const a = (i + 0.5) / n * TAU, x = Math.sin(a) * 8.7, z = Math.cos(a) * 8.7
    add('stone', cyl(0.24, 0.3, 4.4, 16), ST, x, 3.2, z); add('stone', cyl(0.42, 0.26, 0.4, 16), ST2, x, 5.5, z); add('stone', cyl(0.32, 0.45, 0.4, 16), ST2, x, 1.2, z)
    const b = i / n * TAU
    if (i) add('stone', torus(1.35, 0.17, Math.PI, 12), ST, Math.sin(b) * 8.7, 5.4, Math.cos(b) * 8.7, b)
  }
  add('stone', torus(8.7, 0.32, TAU, 64).rotateX(Math.PI / 2), ST2, 0, 7, 0); add('gold', torus(8.95, 0.06, TAU, 64).rotateX(Math.PI / 2), gold, 0, 7.2, 0)
  const h = 13 + lvl * 2.4
  tower(kitView(add), 0, 0.9, 0, 3.6, h, 7.5)
  add('stone', lathe([[5.6, 0], [5, 0.5], [4.3, 2.4], [3.9, 4.6]], 40), ST2, 0, 1, 0)
  add('wood', arch(2, 3.4, 0.25), '#3a2a66', 0, 1, 4.75); add('gold', torus(1.1, 0.14, Math.PI, 20), gold, 0, 3.4, 4.95)
  add('crystal', ball(0.3, 0.3, 0.12), glowC, 0, 4.9, 4.9)
  for (let i = 0; i < 4 + lvl; i++) { const a = i / (4 + lvl) * TAU + 0.6; add('crystal', crystalGeo(0.4, 1.8 + hash2(i, 3)), i % 2 ? glowC : '#b58aff', Math.sin(a) * 6.9, 0.9, Math.cos(a) * 6.9) }
  for (let i = 0; i < 3 + lvl; i++) {
    const a = i / (3 + lvl) * TAU + 0.9, x = Math.sin(a) * 7.6, z = Math.cos(a) * 7.6, y = 9.5 + (i % 3) * 2.6
    sky.add('rock', boulder(i + 30).scale(2, 1.9, 2), '#9a93b8', x, y - 1.2, z)
    sky.add('rock', lathe([[0, -2.6], [0.6, -1.6], [1.5, -0.4], [1.8, 0]], 14), '#847ca6', x, y - 1.2, z)
    tower(sky, x, y, z, 1.05, 3.4 + lvl * 0.5, 2.9)
    for (let j = 0; j < 3; j++) sky.add('crystal', crystalGeo(0.13, 0.7).rotateX(Math.PI), glowC, x + (j - 1) * 0.5, y - 2.6 + Math.abs(j - 1) * 0.6, z)
  }
  ring.add('gold', torus(5.6, 0.12, TAU, 80), gold); ring.add('gold', torus(5.1, 0.06, TAU, 80), gold)
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; ring.add('crystal', ball(0.2, 0.34, 0.12, 10).rotateZ(-a), glowC, Math.sin(a) * 5.35, Math.cos(a) * 5.35, 0) }
  ring.add('crystal', crystalGeo(0.9, 3.4), '#8fe4ff', 0, -1.6, 0)
  return { parts: done(), sky: sky.done(), ring: ring.done(), ringY: h + 12.4, flag: null }
}
const kitView = add => ({ add })
function ogreKit(color, lvl) {
  const { add, done } = kit(), bone = '#e6dcc2', rk = ['#8d8474', '#776e60', '#9c927f']
  add('rock', cyl(10.3, 10.7, 0.8, 40, 0.3), '#6b6252', 0, 0.05, 0)
  const stoneAt = (i, x, y, z, s, sy = s) => add('rock', boulder(i % 14 + 40).scale(s, sy, s), rk[i % 3], x, y, z, i * 1.7)
  let k = 0
  for (let ringN = 0; ringN < 4 + lvl; ringN++) {
    const y = 0.8 + ringN * 2, r = 7 - ringN * 1.12, n = Math.round(13 - ringN * 1.6)
    if (r < 1.5) break
    for (let i = 0; i < n; i++) { const a = i / n * TAU + ringN * 0.4; if (ringN < 2 && Math.cos(a) > 0.86) continue; stoneAt(k++, Math.sin(a) * r, y, Math.cos(a) * r, 2 - ringN * 0.1, 1.7) }
  }
  add('rock', boulder(50).scale(6.4, 8 + lvl * 1.6, 6.2), '#6f6657', 0, 2, -0.6)
  const top = 9.6 + lvl * 2
  add('hide', lathe([[4.7, -0.4], [4.2, 0.3], [2.7, 2], [1.2, 3.7], [0.5, 4.6]], 26), '#8a6238', 0, top - 1, -0.6)
  for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; add('wood', rod(V(Math.sin(a) * 4.6, -0.6, Math.cos(a) * 4.6), V(-Math.sin(a) * 0.9, 5.6, -Math.cos(a) * 0.9), 0.15, 0.09), WD2, 0, top - 1, -0.6) }
  add('stone', cyl(0.8, 1.05, 3, 16), '#6b6252', 3, top + 0.4, -3)
  const mz = 6.6
  add('plain', ball(2.5, 2.7, 0.7, 24), '#120c0a', 0, 2.5, mz - 0.7)
  add('glow', ball(1.7, 1.5, 0.3, 20), '#fff', 0, 1.7, mz - 0.25)
  add('plain', torus(2.75, 0.5, Math.PI * 1.15, 26).rotateZ(-0.24), bone, 0, 2.5, mz)
  add('plain', ball(2.6, 1.7, 1.7, 26), bone, 0, 6.1, mz - 0.5); add('plain', ball(1.1, 0.75, 1.1, 20), bone, 0, 5, mz + 0.7)
  for (const s of [-1, 1]) {
    add('plain', ball(0.68, 0.6, 0.4, 16), '#1a1210', s * 1.05, 6.1, mz + 0.95); add('glow', ball(0.24, 0.24, 0.16, 12), '#fff', s * 1.05, 6.05, mz + 1.25); add('plain', ball(0.17, 0.3, 0.2, 10), '#1a1210', s * 0.3, 5.15, mz + 1.65)
    for (let i = 0; i < 4; i++) add('plain', lathe([[0, -1.2 + i * 0.13], [0.2, -0.3], [0.26, 0.1], [0, 0.2]], 10), '#f5eed8', s * (0.42 + i * 0.55), 4.6 - i * 0.28, mz + 0.55 - i * 0.12)
    const horn = []
    for (let i = 0; i < 8; i++) { const t = i / 7; horn.push([V(s * (2.2 + Math.sin(t * 2.2) * 2.6), 6.6 + t * t * 4.4, mz - 0.6 + t * 0.8), 0.62 * (1 - t * 0.86)]) }
    for (let i = 0; i < 7; i++) add('plain', rod(horn[i][0], horn[i + 1][0], horn[i][1], horn[i + 1][1], 14), i % 2 ? '#cdbf9c' : '#b9a981')
    add('wood', rod(V(s * 4.2, 0, 8.2), V(s * 4.3, 3.6, 8.3), 0.16, 0.13), WD2); add('gold', lathe([[0.15, 0], [0.5, 0.25], [0.6, 0.6]], 16), '#5b5450', s * 4.3, 3.6, 8.3); add('glow', lathe([[0.42, 0], [0.32, 0.5], [0, 1.2]], 10), '#fff', s * 4.3, 4.1, 8.3)
  }
  for (let i = 0; i < 40; i++) { const a = i / 40 * TAU; if (Math.cos(a) > 0.87) continue; const hh = 3.3 + hash2(i, 8) * 1.1; add('wood', lathe([[0.32, 0], [0.31, hh - 0.8], [0, hh]], 9), i % 3 ? WD : WD2, Math.sin(a) * 9.4, 0.2, Math.cos(a) * 9.4) }
  add('wood', torus(9.1, 0.09, TAU * 0.83, 60).rotateX(Math.PI / 2).rotateY(-Math.PI * 1.17 + Math.PI / 2 + Math.PI / 2 - 0.52), WD2, 0, 2.2, 0)
  for (let i = 0; i < 3 + lvl; i++) for (const s of [-1, 1]) { const z = -1.5 - i * 1.6, p = [V(s * 6.6, 3.4, z), V(s * 7.3, 6.6, z), V(s * 5.2, 9.4, z), V(s * 2, 10.8 + lvl * 0.6, z)]; for (let q = 0; q < 3; q++) add('plain', rod(p[q], p[q + 1], 0.34 - q * 0.07, 0.28 - q * 0.07, 10), bone) }
  add('gold', lathe([[0, 0], [0.8, 0.1], [1.1, 0.6], [0.95, 1.1], [1.1, 1.2]], 22), '#4b4642', -3.6, 0.9, 7.6); add('crystal', ball(0.92, 0.1, 0.92, 20), '#7fd13a', -3.6, 1.95, 7.6)
  for (let i = 0; i < 3; i++) { add('wood', cyl(0.36, 0.42, 5 + i, 12), WD, 7.7 - i * 0.3, 2.8, -4 + i * 4); add('plain', ball(0.52, 0.6, 0.52, 16), bone, 7.7 - i * 0.3, 5.6 + i * 0.5, -4 + i * 4) }
  return { parts: done(), flag: [0, top + 4.8, -0.6] }
}
function makeCastle(team, lvl, look = team) {
  const src = cached(`castle${look}${lvl}`, () => { dye(look); return [castleKit, mageKit, ogreKit][look](TEAM[look], lvl) })
  const g = assemble(src.parts)
  if (src.sky) { const a = assemble(src.sky), b = assemble(src.ring); a.name = 'sky'; b.name = 'ring'; b.position.y = src.ringY; g.add(a, b) }
  if (src.flag) {
    const f = assemble(cached('flag' + team, () => [['cloth', join([[new THREE.PlaneGeometry(2.8, 1.3, 14, 2).translate(1.4, 0, 0), TEAM[team] || '#2a2440']])]]))
    f.position.set(...src.flag); f.name = 'flag'
    g.add(f)
  }
  return g
}

const BUILD_KIT = {
  house(l) {
    const { add, done } = kit(), spots = l === 1 ? [[0, 0, 0]] : [[-1.5, -1, 0.15], [1.7, 0.3, -0.35], [-0.7, 2.1, 0.5]]
    for (const [x, z, a] of spots.slice(0, l)) {
      const at = (m, g, c, px, py, pz) => { g.translate(px, py, pz).rotateY(a); add(m, g, c, x, 0, z) }
      at('stone', rbox(2.9, 0.7, 2.5, 0.08), ST2, 0, 0.35, 0)
      at('plaster', rbox(2.7, 1.9, 2.3, 0.05), WALL, 0, 1.5, 0)
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) at('wood', rbox(0.2, 1.9, 0.2, 0.04), WD2, sx * 1.32, 1.5, sz * 1.12)
      for (const sz of [-1, 1]) {
        at('wood', rbox(2.8, 0.18, 0.18, 0.04), WD2, 0, 2.42, sz * 1.14)
        at('plaster', prism(2.7, 1.6, 0.14), WALL, 0, 2.4, sz * 1.05)
        at('wood', rbox(0.15, 1.5, 0.15, 0.04), WD2, 0, 3, sz * 1.13)
      }
      for (const r of gable(2.9, 1.75, 2.4, 0.35)) at(RM, r, TH, 0, 2.42, 0)
      at('wood', arch(0.7, 1.45, 0.1), WD, 0.55, 0.3, 1.14)
      at('glow', arch(0.5, 0.75, 0.08), '#fff', -0.65, 1.25, 1.13)
      at('glow', ball(0.18, 0.18, 0.05, 12), '#fff', 0.35, 3, 1.14)
      at('stone', rbox(0.55, 2.4, 0.55, 0.07), ST2, 0.8, 3.2, -0.4)
    }
    return done()
  },
  farm(l) {
    const { add, done } = kit()
    add('plain', cyl(3.5, 3.6, 0.14, 40), '#4a2f1a', 0, 0.05, 0)
    for (let r = 0; r < 3 + l; r++) for (let i = 0; i < 12; i++) {
      const x = -2.6 + i * 0.47 + hash2(i, r) * 0.15, z = 2.6 - r * 0.72, h = 0.85 + l * 0.08 + hash2(r, i) * 0.25
      if (Math.hypot(x, z) > 3.3 || (x < -0.2 && z < 0)) continue
      for (let k = 0; k < 3; k++) {
        const a = k * 2.1 + i, tx = x + Math.cos(a) * 0.12, tz = z + Math.sin(a) * 0.12
        add('plain', rod(V(x, 0.1, z), V(tx, h, tz), 0.014, 0.012, 3), '#a8902f')
        add('plain', ball(0.05, 0.16, 0.05, 4), '#e8b83a', tx, h + 0.1, tz)
      }
    }
    add('wood', rbox(2.3, 1.7, 1.9, 0.05), '#a4452c', -1.6, 0.95, -1.5)
    for (const z of [-2.45, -0.55]) add('wood', prism(2.3, 1.2, 0.1), '#a4452c', -1.6, 1.8, z)
    for (const r of gable(2.4, 1.3, 1.9, 0.28)) add(RM, r, TH, -1.6, 1.8, -1.5)
    add('wood', arch(0.95, 1.4, 0.08), '#e9dcc0', -1.6, 0.15, -0.54)
    for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; if (i !== 4) add('wood', rod(V(Math.cos(a) * 3.4, 0, Math.sin(a) * 3.4), V(Math.cos(a) * 3.4, 0.75, Math.sin(a) * 3.4), 0.06, 0.05, 7), WD) }
    add('wood', torus(3.4, 0.035, TAU, 40).rotateX(Math.PI / 2), WD, 0, 0.55, 0)
    add('thatch', cyl(0.42, 0.42, 0.8, 18).rotateX(Math.PI / 2), '#d8aa4c', 1.6, 0.5, -2)
    if (l > 1) add('thatch', cyl(0.42, 0.42, 0.8, 18).rotateX(Math.PI / 2), '#d8aa4c', 2.4, 0.5, -1.3)
    return done()
  },
  lumber(l) {
    const { add, done } = kit()
    for (const x of [-2.6, 0.4]) for (const z of [-2, 0.3]) add('wood', cyl(0.13, 0.16, 2.3, 10), WD2, x, 1.15, z)
    for (const r of gable(3.4, 1.2, 2.7, 0.3)) add(RM, r, TH, -1.1, 2.25, -0.85)
    add('wood', rbox(1.6, 0.14, 0.7, 0.04), WD, -1.1, 0.85, -0.8)
    add('gold', cyl(0.5, 0.5, 0.04, 32).rotateX(Math.PI / 2), '#b9c0c8', -1.1, 1, -0.8)
    const log = (x, y, z) => { add('wood', cyl(0.24, 0.26, 2.7, 14).rotateX(Math.PI / 2), WD2, x, y, z); add('plain', cyl(0.2, 0.2, 2.74, 14).rotateX(Math.PI / 2), '#d8a868', x, y, z) }
    for (let r = 0; r < 1 + l; r++) for (let i = 0; i < 4 - r; i++) log(1.1 + i * 0.52 + r * 0.26, 0.3 + r * 0.44, 1)
    add('wood', cyl(0.4, 0.46, 0.6, 14), WD, -1.4, 0.3, 1.9)
    return done()
  },
  quarry(l) {
    const { add, done } = kit()
    add('rock', cyl(3.3, 3.5, 0.2, 32), '#8a857e', 0, 0.06, 0)
    for (let i = 0; i < 5 + l * 2; i++) { const a = i * 1.35, s = 0.6 + hash2(i, 2) * 0.55; add('rock', boulder(i).scale(s, s, s), i % 2 ? '#c2bbb0' : '#a39c92', Math.cos(a) * (1.6 + i * 0.08), s * 0.45, Math.sin(a) * (1.6 + i * 0.08), i) }
    add('wood', rod(V(-0.8, 0, 0), V(0, 3.4, 0), 0.1, 0.08), WD); add('wood', rod(V(0.8, 0, 0), V(0, 3.4, 0), 0.1, 0.08), WD); add('wood', rod(V(0, 0, -1), V(0, 3.4, 0), 0.1, 0.08), WD)
    add('wood', rod(V(0, 3.3, -0.6), V(0, 3.1, 2.1), 0.08, 0.06), WD2)
    add('plain', rod(V(0, 3.1, 1.9), V(0, 1.4, 1.9), 0.025, 0.025, 6), '#cbb68a')
    add('stone', rbox(0.75, 0.6, 0.6, 0.06), ST, 0, 1.1, 1.9)
    return done()
  },
  market(l) {
    const { add, done } = kit(), cols = ['#d69a1c', '#b8322c', '#2c8577'], goods = ['#c8362c', '#e8a52a', '#6a9a34']
    add('stone', cyl(3.4, 3.5, 0.16, 36, 0.4), ST2, 0, 0.05, 0)
    for (let i = 0; i < l; i++) {
      const a = l === 1 ? 0 : (i / l) * TAU + 0.5, r = l === 1 ? 0 : 1.75
      const at = (m, g, c, x, y, z) => { g.translate(x, y, z).rotateY(a); add(m, g, c, Math.sin(a) * r, 0, Math.cos(a) * r) }
      at('wood', rbox(2, 0.85, 0.9, 0.05), WD, 0, 0.5, 0.2)
      for (const x of [-1, 1]) for (const z of [-0.8, 0.8]) at('wood', cyl(0.05, 0.06, z > 0 ? 2.1 : 2.6, 8), WD2, x, z > 0 ? 1.05 : 1.3, z)
      for (let k = 0; k < 6; k++) at('plain', new THREE.PlaneGeometry(0.4, 2.1).rotateX(-1.25), k % 2 ? '#f2e6cf' : cols[i], -1 + k * 0.4, 2.35, 0)
      for (let k = 0; k < 14; k++) at('plain', ball(0.12, 0.12, 0.12, 8), goods[(k + i) % 3], -0.75 + (k % 7) * 0.25, 1.02, 0.05 + (k > 6 ? 0.28 : 0))
      at('wood', cyl(0.3, 0.27, 0.6, 14), WD2, 1.4, 0.36, 0.7)
    }
    return done()
  },
  barracks(l) {
    const { add, done } = kit()
    add('stone', rbox(5, 2.5, 2.9, 0.1), ST, 0, 1.25, -0.8)
    for (const x of [-2.5, 2.5]) add('stone', prism(2.9, 1.7, 0.16).rotateY(Math.PI / 2), ST, x * 0.97, 2.5, -0.8)
    for (const r of gable(3.1, 1.8, 5, 0.3)) add('roof', r.rotateY(Math.PI / 2), TM, 0, 2.5, -0.8)
    add('wood', arch(1.2, 1.9, 0.12), WD2, 0, 0.1, 0.62)
    add('stone', torus(0.68, 0.13, Math.PI, 14), ST2, 0, 1.4, 0.68)
    for (const x of [-1.6, 1.6]) add('glow', arch(0.4, 0.85, 0.08), '#fff', x, 1.15, 0.62)
    for (let i = 0; i < l; i++) {
      const x = -1.8 + i * 1.8
      add('wood', cyl(0.08, 0.1, 1.9, 9), WD2, x, 0.95, 2)
      add('thatch', cyl(0.28, 0.24, 0.85, 14), '#cfa255', x, 1.25, 2)
      add('thatch', ball(0.19), '#cfa255', x, 1.95, 2)
      add('wood', rod(V(x - 0.6, 1.5, 2), V(x + 0.6, 1.5, 2), 0.05, 0.05), WD)
    }
    add('wood', cyl(0.05, 0.06, 5.4, 8), WD2, 2.7, 2.7, 0.9)
    add('plain', new THREE.PlaneGeometry(1.3, 0.8, 8, 1), TM, 3.35, 4.9, 0.9)
    return done()
  },
  tower(l) {
    const { add, done } = kit(), h = 5 + l * 1.2
    add('stone', cyl(1.45, 1.8, h, 30), ST, 0, h / 2, 0)
    add('stone', lathe([[1.82, 0], [2, 0.08], [1.9, 0.6], [1.72, 0.8]], 30), ST2, 0, 0, 0)
    add('stone', cyl(1.85, 1.45, 0.8, 30), ST2, 0, h + 0.2, 0)
    for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; add('stone', rbox(0.6, 0.75, 0.35, 0.08), ST, Math.sin(a) * 1.68, h + 0.95, Math.cos(a) * 1.68, a) }
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; add('wood', cyl(0.08, 0.08, 1.7, 8), WD2, Math.sin(a) * 1.25, h + 1.3, Math.cos(a) * 1.25) }
    add('roof', spire(2.1, 2.7), TM, 0, h + 2.05, 0)
    add('gold', ball(0.12), '#ffcf4a', 0, h + 4.75, 0)
    add('wood', arch(0.8, 1.5, 0.12), WD2, 0, 0.1, 1.72)
    for (const [a, y] of [[0, 0.62], [2.1, 0.5], [4.2, 0.7]]) add('glow', arch(0.28, 0.85, 0.16), '#fff', Math.sin(a) * 1.5, h * y, Math.cos(a) * 1.5, a)
    return done()
  }
}
const makeBuilding = (type, lvl, realm) => assemble(cached(type + lvl + realm, () => { dye(realm); return BUILD_KIT[type](lvl) }))
function makePlot() {
  return assemble(cached('plot', () => {
    dye(0)
    const { add, done } = kit()
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + 0.2, s = 0.24 + hash2(i, 1) * 0.12; add('rock', boulder(i + 3).scale(s, s * 0.8, s), '#b9b1a5', Math.cos(a) * 3, 0.08, Math.sin(a) * 3, i) }
    add('wood', cyl(0.08, 0.1, 1.9, 9), WD2, 0, 0.95, -0.9)
    add('wood', rbox(1.5, 0.75, 0.12, 0.05), '#c08a50', 0, 1.55, -0.78)
    add('wood', rod(V(-0.35, 1.38, -0.68), V(0.3, 1.72, -0.68), 0.05, 0.05), WD2)
    add('rock', rbox(0.34, 0.2, 0.14, 0.03).rotateZ(0.48), '#8d8a88', 0.32, 1.74, -0.66)
    return done()
  }))
}

function boulder(seed, detail = 3) { return cached(`boulder${seed}:${detail}`, () => shapeBoulder(seed, detail)).clone() }
function shapeBoulder(seed, detail) {
  const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position, v = V(), nn = [], s = seed * 7.3
  const f = u => 0.78 + fbm(u.x * 1.1 + s, u.y * 1.1 + u.z * 0.9 + s, 3) * 0.5 + Math.abs(fbm(u.z * 2.4 + s, u.x * 2.2 - u.y * 2, 2) - 0.5) * 0.35
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize()
    const a = f(v), t1 = (Math.abs(v.y) > 0.9 ? V(0, v.z, -v.y) : V(-v.z, 0, v.x)).normalize(), t2 = v.clone().cross(t1), e = 0.06
    const p0 = v.clone().multiplyScalar(a), q1 = v.clone().addScaledVector(t1, e).normalize(), q2 = v.clone().addScaledVector(t2, e).normalize()
    q1.multiplyScalar(f(q1)); q2.multiplyScalar(f(q2))
    const n = q1.sub(p0).cross(q2.sub(p0)).normalize()
    if (n.dot(v) < 0) n.negate()
    nn.push(n.x, n.y, n.z)
    p.setXYZ(i, p0.x, p0.y * 0.8, p0.z)
  }
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3))
  return scaleUv(g, 3, 2)
}

const berry = (r, x, y, z) => { const g = new THREE.OctahedronGeometry(r); g.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from(g.attributes.position.array, v => v / r), 3)); return g.translate(x, y, z) }
function cards(list) {
  const n = list.length, pos = new Float32Array(n * 18), nor = new Float32Array(n * 18), uv = new Float32Array(n * 12), col = new Float32Array(n * 18)
  const q = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]
  list.forEach(({ c, a, b, n: nn, s, e = s }, i) => q.forEach(([x, y], k) => {
    const o = (i * 6 + k) * 3, sh = y > 0 ? e : s
    pos.set([c.x + a.x * x + b.x * y, c.y + a.y * x + b.y * y, c.z + a.z * x + b.z * y], o)
    nor.set([nn.x, nn.y, nn.z], o)
    col.set([sh, sh, sh], o)
    uv.set([x + 0.5, y + 0.5], (i * 6 + k) * 2)
  }))
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3))
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 3))
  return g
}
function crownGeo(blobs, count, size, floor) {
  const list = [], mid = V(0, blobs.reduce((s, b) => s + b[1], 0) / blobs.length, 0)
  for (let i = 0; i < count; i++) {
    const [x, y, z, r] = blobs[i % blobs.length], d = V(Math.random() - 0.5, Math.random() - 0.42, Math.random() - 0.5).normalize(), k = 0.62 + Math.random() * 0.38
    const c = V(x, y, z).addScaledVector(d, r * k), nn = c.clone().sub(mid).normalize().add(V(0, 0.35, 0)).normalize()
    const a = V(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).cross(d).normalize(), b = a.clone().cross(d).normalize(), sz = size * (0.8 + Math.random() * 0.5)
    list.push({ c, a: a.multiplyScalar(sz), b: b.multiplyScalar(sz), n: nn, s: (0.62 + 0.4 * k * k) * (0.82 + 0.36 * smooth(floor, floor + 3.4, c.y)) })
  }
  return cards(list)
}
function pineGeo() {
  const list = []
  for (let l = 0; l < 11; l++) {
    const t = l / 11, y = 1.1 + t * 5.6, r = 2.1 * Math.pow(1 - t, 0.85) + 0.3, n = Math.round(9 - t * 4)
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU + l * 0.9, dir = V(Math.cos(a), -0.36 + t * 0.2, Math.sin(a)).normalize(), side = V(-Math.sin(a), 0, Math.cos(a))
      list.push({ c: V(0, y, 0).addScaledVector(dir, r / 2), a: side.multiplyScalar(r * 0.85), b: dir.clone().multiplyScalar(-r), n: V(Math.cos(a) * 0.75, 0.75, Math.sin(a) * 0.75).normalize(), s: 1.25, e: 0.6 })
    }
  }
  for (let i = 0; i < 3; i++) { const a = i * 1.05; list.push({ c: V(0, 7.1, 0), a: V(Math.cos(a) * 0.6, 0, Math.sin(a) * 0.6), b: V(0, 1.3, 0), n: V(0, 1, 0), s: 0.8, e: 1.1 }) }
  return cards(list)
}
function trunkGeo(h, r, color, branches) {
  const l = [[scaleUv(lathe(branches ? [[r * 1.7, -0.6], [r * 1.35, 0.05], [r, 0.5], [r * 0.82, h * 0.6], [r * 0.4, h]] : [[r * 1.4, -0.3], [r, 0.5], [r * 0.4, h]], branches ? 9 : 5), 2, 2), color]]
  for (const [y, a, len, up] of branches || []) { const d = V(Math.cos(a) * len, up, Math.sin(a) * len), n = d.length(); l.push([new THREE.CylinderGeometry(r * 0.14, r * 0.42, n, 5, 1, true).translate(0, n / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())).translate(0, y, 0), color]) }
  return join(l)
}


function boneGeo(a, b, r) { return [rod(a, b, r, r, 8), ball(r * 1.6).translate(a.x, a.y, a.z), ball(r * 1.6).translate(b.x, b.y, b.z)] }
const PROPS = {
  flax() { const { add, done } = kit(); for (let i = 0; i < 13; i++) { const a = i * 2.4, r = Math.sqrt(i) * 0.14, h = 0.75 + hash2(i, 2) * 0.35, x = Math.cos(a) * r, z = Math.sin(a) * r; add('plain', rod(V(x * 0.6, 0, z * 0.6), V(x * 1.4, h, z * 1.4), 0.014, 0.01, 4), '#7d9a3a'); add('plain', ball(0.075, 0.04, 0.075, 8), '#4f86f0', x * 1.4, h, z * 1.4); add('plain', ball(0.025), '#ffe27a', x * 1.4, h + 0.03, z * 1.4) } return done() },
  herb() { const { add, done } = kit(); for (let i = 0; i < 10; i++) { const a = i * 2.4, r = Math.sqrt(i) * 0.13, h = 0.42 + hash2(i, 5) * 0.25, x = Math.cos(a) * r, z = Math.sin(a) * r; add('plain', rod(V(x, 0, z), V(x * 1.3, h, z * 1.3), 0.02, 0.014, 5), '#4f7a2c'); for (let j = 0; j < 3; j++) add('plain', ball(0.06, 0.05, 0.06, 7), '#ffc21a', x * 1.3 + Math.cos(j * 2.1) * 0.06, h + j * 0.03, z * 1.3 + Math.sin(j * 2.1) * 0.06) } return done() },
  iron() { const { add, done } = kit(); add('rock', boulder(3).scale(0.85, 0.75, 0.8), '#7d7772', 0, 0.35, 0); for (let i = 0; i < 9; i++) { const a = i * 2.2, y = 0.25 + (i % 3) * 0.28; add('gold', boulder(i % 3 + 11).scale(0.17, 0.15, 0.17), i % 2 ? '#c9835a' : '#b9c0c8', Math.cos(a) * (0.78 - y * 0.25), y, Math.sin(a) * (0.74 - y * 0.25)) } return done() },
  crystal() { const { add, done } = kit(); add('rock', boulder(6).scale(0.6, 0.35, 0.6), '#5d5a70', 0, 0.1, 0); for (let i = 0; i < 7; i++) { const a = i * 0.95, l = i ? 0.35 : 0, g = crystalGeo(0.13 + hash2(i, 1) * 0.07, i ? 0.7 + hash2(i, 4) * 0.5 : 1.5).rotateX(l * 1.3); add('crystal', g, i % 3 ? '#62d5ff' : '#b07dff', Math.sin(a) * l, 0.15, Math.cos(a) * l, a) } return done() },
  bag() { const { add, done } = kit(); add('hide', lathe([[0, 0], [0.24, 0.05], [0.28, 0.22], [0.12, 0.4], [0.17, 0.5]], 14), '#b98a50'); add('gold', torus(0.13, 0.025).rotateX(Math.PI / 2), '#ffcf4a', 0, 0.4, 0); return done() },
  shard() { const { add, done } = kit(); add('gold', lathe([[0.5, 0], [0.56, 0.05], [0.52, 0.5]], 20), '#ffc832'); add('crystal', crystalGeo(0.28, 1.3), '#ffd86a', 0, 0.3, 0); return done() },
  mouth() {
    const { add, done } = kit()
    for (let i = 0; i < 13; i++) { const a = -0.25 + i / 12 * (Math.PI + 0.5), s = 1.3 + hash2(i, 6) * 0.5; add('rock', boulder(i + 60).scale(s, s, s * 1.3), i % 2 ? '#8b867c' : '#746f66', Math.cos(a) * 3.2, Math.sin(a) * 3.4 + 0.2, 0, i) }
    for (let i = 0; i < 7; i++) add('rock', boulder(i + 75).scale(2.2, 1.9, 2.2), '#7d776d', (i - 3) * 1.3, 1.6 + (3 - Math.abs(i - 3)) * 0.7, -2.6, i)
    add('plain', ball(2.6, 3, 0.3, 24), '#07060c', 0, 0.9, -0.5)
    for (let i = 0; i < 6; i++) add('crystal', crystalGeo(0.2, 1 + hash2(i, 2)).rotateZ((i - 2.5) * -0.12), i % 2 ? '#62d5ff' : '#b07dff', (i - 2.5) * 1.35, i % 5 ? 4.4 : 0.2, 0.9)
    return done()
  },
  rift() {
    const { add, done } = kit()
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * TAU, h = [4.6, 3.2, 5.2, 1.6][i % 4]
      if (i % 3 === 0) continue
      add('stone', rbox(1.3, h, 0.9, 0.14).rotateZ((hash2(i, 1) - 0.5) * 0.2), '#8c8792', Math.sin(a) * 12, h / 2 - 0.2, Math.cos(a) * 12, a)
      add('crystal', rbox(0.1, h * 0.5, 0.05, 0.02), '#9a5cff', Math.sin(a) * 11.52, h / 2, Math.cos(a) * 11.52, a)
    }
    add('stone', cyl(4.6, 5, 0.5, 40, 0.4), '#7f7a86', 0, 0.1, 0); add('stone', cyl(3.4, 3.7, 0.5, 40, 0.4), '#918c99', 0, 0.5, 0)
    for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + 0.3; for (let j = 0; j < 4; j++) { const p = 3.8 + j * 2.1, q = p + 2.1, w = 0.2 - j * 0.045, b1 = a + Math.sin(j * 2 + i) * 0.1, b2 = a + Math.sin(j * 2 + 2 + i) * 0.1; add('crystal', rod(V(Math.sin(b1) * p, 0.02, Math.cos(b1) * p), V(Math.sin(b2) * q, 0.02, Math.cos(b2) * q), w, w * 0.7, 6).scale(1, 0.4, 1), '#7a3cff') } }
    add('stone', rbox(2.4, 0.9, 2, 0.12), '#5b5566', 0, 1.15, 0); add('stone', rbox(2.4, 4.6, 0.6, 0.14), '#5b5566', 0, 3, -0.9)
    for (const s of [-1, 1]) { add('stone', rbox(0.5, 1.2, 1.8, 0.12), '#5b5566', s * 1.15, 2, 0); add('stone', spire(0.45, 1.8), '#4a4456', s * 1, 5.2, -0.9) }
    add('crystal', ball(0.35, 0.5, 0.12, 14), '#b07dff', 0, 4.3, -0.55)
    return done()
  }
}
const makeProp = k => assemble(cached('prop' + k, PROPS[k]))
