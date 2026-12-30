const tint = (c, k) => '#' + new THREE.Color(c).multiplyScalar(k).getHexString()
const ringAt = (a, r) => [Math.sin(a) * r, Math.cos(a) * r]
const slab = (w, h, d, uv = 0.5) => { const g = new THREE.BoxGeometry(w, h, d), n = g.attributes.normal, p = g.attributes.position, t = g.attributes.uv; for (let i = 0; i < t.count; i++) t.setXY(i, (Math.abs(n.getX(i)) > 0.5 ? p.getZ(i) : p.getX(i)) * uv, (Math.abs(n.getY(i)) > 0.5 ? p.getZ(i) : p.getY(i)) * uv); return g }

function shards(add, mat, color, x1, z1, x2, z2, h, seed, deep = 0.42) {
  const l = Math.hypot(x2 - x1, z2 - z1), n = Math.max(2, Math.round(l / 0.55)), a = Math.atan2(x2 - x1, z2 - z1) - Math.PI / 2
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, hh = h * (0.22 + 0.78 * Math.pow(0.5 + 0.5 * Math.sin(t * 7 + seed), 1.4)) * (0.8 + hash2(i, seed) * 0.3)
    add(mat, slab(l / n * 1.02, hh, deep), i % 3 ? color : tint(color, 0.86), mix(x1, x2, t), hh / 2, mix(z1, z2, t), a)
  }
}
const RUIN_KIT = {
  tower(add) {
    for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, hh = 1.1 + 2.9 * Math.pow(0.5 + 0.5 * Math.sin(a + 0.6), 1.6) + hash2(i, 4) * 0.5, [x, z] = ringAt(a, 1.5); add('stone', slab(0.64, hh, 0.44), i % 4 ? tint(ST, 0.82) : tint(ST, 0.66), x, hh / 2, z, a) }
    add('plain', cyl(1.3, 1.3, 0.5, 20), '#241d19', 0, 0.3, 0)
    add('roof', spire(1.7, 2.3).rotateZ(1.95).rotateY(0.5), tint(TM, 0.7), 2.1, 0.8, 1.2)
    add('wood', rod(V(0.2, 0.4, 0.2), V(1.1, 3.4, -0.7), 0.09, 0.07, 7), '#2f251e')
  },
  house(add) {
    shards(add, 'plaster', tint(WALL, 0.62), -1.7, -1.4, 1.7, -1.4, 2.2, 1); shards(add, 'plaster', tint(WALL, 0.56), -1.7, -1.4, -1.7, 1.5, 1.7, 2); shards(add, 'stone', tint(ST2, 0.8), 1.7, -1.4, 1.7, 1.5, 0.9, 3); shards(add, 'stone', tint(ST2, 0.8), -1.7, 1.5, 0.3, 1.5, 0.7, 5)
    add('stone', rbox(0.75, 3.3, 0.75, 0.08), tint(ST2, 0.8), 0.9, 1.65, -1.1)
    add(RM, slab(2, 0.14, 1.7, 0.6).rotateZ(0.55).rotateY(0.3), tint(TH, 0.55), -0.4, 0.75, 0.3)
  },
  barracks(add) {
    shards(add, 'stone', tint(ST, 0.8), -2.5, -2.2, 2.5, -2.2, 2.6, 2, 0.5); shards(add, 'stone', tint(ST, 0.72), -2.5, -2.2, -2.5, 0.7, 2.2, 5, 0.5); shards(add, 'stone', tint(ST, 0.76), 2.5, -2.2, 2.5, 0.7, 1.4, 1, 0.5); shards(add, 'stone', tint(ST, 0.8), -2.5, 0.7, -0.8, 0.7, 1.3, 4, 0.5); shards(add, 'stone', tint(ST, 0.8), 0.9, 0.7, 2.5, 0.7, 1, 6, 0.5)
    add('roof', slab(2.6, 0.16, 2, 0.6).rotateX(0.5).rotateY(-0.4), tint(TM, 0.62), 0.6, 0.8, -0.9); add('roof', slab(1.5, 0.16, 1.4, 0.6).rotateZ(-0.35), tint(TM, 0.5), -1.3, 0.5, 1.7)
    add('wood', rod(V(2.6, 0, 1), V(3.1, 2.7, 1.6), 0.07, 0.05, 7), '#3a2c21'); add('plain', new THREE.PlaneGeometry(0.9, 0.7, 3, 1).rotateZ(-0.4), tint(TM, 0.6), 3.4, 2.1, 1.6)
  },
  farm(add) {
    for (let i = 0; i < 26; i++) { const x = -2.6 + (i % 9) * 0.6, z = 2.5 - Math.floor(i / 9) * 0.8; if (hash2(i, 2) > 0.35) add('plain', rod(V(x, 0.05, z), V(x + hash2(i, 5) * 0.3, 0.35 + hash2(i, 7) * 0.2, z), 0.02, 0.01, 4), '#3b2d1a') }
    for (const x of [-2.7, -0.5]) for (const z of [-2.4, -0.6]) add('wood', rod(V(x, 0, z), V(x + 0.15, 1.2 + hash2(x + 5, z + 5) * 1.1, z + 0.1), 0.11, 0.09, 7), '#33261d')
    shards(add, 'wood', '#6e3423', -2.7, -2.4, -0.5, -2.4, 1.7, 3, 0.2); shards(add, 'wood', '#5a2c1f', -2.7, -2.4, -2.7, -0.6, 1.2, 1, 0.2)
    add(RM, slab(1.8, 0.14, 1.5, 0.6).rotateZ(-0.5), tint(TH, 0.5), -1.2, 0.55, -1.2)
    for (let i = 0; i < 12; i++) { const [x, z] = ringAt(i / 12 * TAU, 3.3); add('wood', rod(V(x, 0, z), V(x + (hash2(i, 1) - 0.5) * 0.9, 0.35 + hash2(i, 3) * 0.4, z), 0.06, 0.05, 6), tint(WD, 0.6)) }
  },
  lumber(add) {
    for (const [x, z, h] of [[-2.5, -1.9, 1.7], [0.3, -1.9, 0.7], [-2.5, 0.3, 1], [0.4, 0.4, 2]]) add('wood', rod(V(x, 0, z), V(x + 0.25, h, z - 0.1), 0.14, 0.11, 8), '#3a2b20')
    add(RM, slab(2.9, 0.16, 2.2, 0.6).rotateZ(0.32).rotateY(0.25), tint(TH, 0.52), -1, 0.55, -0.8)
    for (let i = 0; i < 6; i++) add('wood', cyl(0.24, 0.26, 2.3, 10).rotateX(Math.PI / 2).rotateY(i * 1.3), tint(WD2, 0.8), 1.3 + Math.cos(i * 2) * 1.1, 0.26 + (i % 3) * 0.12, 1 + Math.sin(i * 2) * 1)
    add('gold', cyl(0.5, 0.5, 0.04, 20).rotateX(1.2), '#7d7f84', -1.2, 0.35, 1.6)
  },
  quarry(add) {
    for (let i = 0; i < 9; i++) { const s = 0.5 + hash2(i, 2) * 0.6, [x, z] = ringAt(i * 1.35, 1.3 + (i % 3) * 0.6); add('rock', boulder(i % 14).scale(s, s * 0.8, s), i % 2 ? '#9a948b' : '#7f7970', x, s * 0.3, z, i) }
    add('wood', rod(V(-1.6, 0.2, 0.4), V(1.6, 0.9, 1.3), 0.1, 0.08, 8), tint(WD, 0.6)); add('wood', rod(V(0.9, 0, -1.2), V(0.4, 1.9, -0.6), 0.1, 0.08, 8), tint(WD, 0.6)); add('wood', rod(V(-0.6, 0.3, 1.9), V(1.8, 0.35, 0.2), 0.08, 0.07, 8), tint(WD2, 0.7))
    add('stone', slab(0.8, 0.6, 0.6).rotateZ(0.3), tint(ST, 0.8), 1.9, 0.3, 1.7)
  },
  market(add) {
    for (let i = 0; i < 5; i++) { const [x, z] = ringAt(i * 1.3, 1.7); add('wood', rod(V(x, 0, z), V(x + (hash2(i, 2) - 0.5) * 1.6, 0.7 + hash2(i, 6) * 1.3, z + 0.3), 0.06, 0.05, 7), tint(WD2, 0.7)) }
    for (let i = 0; i < 4; i++) add('plain', new THREE.PlaneGeometry(1.4, 1.1, 3, 2).rotateX(-1.2 + i * 0.12).rotateY(i * 1.7), ['#8f6a1c', '#7c2622', '#d6ccb8', '#23605a'][i], Math.cos(i * 1.7) * 1.2, 0.4 + (i % 2) * 0.25, Math.sin(i * 1.7) * 1.2)
    add('wood', rbox(1.8, 0.6, 0.8, 0.05).rotateZ(0.4), tint(WD, 0.6), 0.2, 0.45, -0.4)
    for (let i = 0; i < 3; i++) add('wood', cyl(0.3, 0.27, 0.6, 12).rotateZ(i ? 1.5 : 0).rotateY(i), tint(WD2, 0.8), -1.8 + i * 1.6, 0.3, 2 - i * 0.3)
  }
}
const makeRuin = (type, realm) => assemble(cached('ruin' + type + realm, () => {
  dye(realm)
  const { add, done } = kit()
  add('plain', cyl(3.1, 3.4, 0.1, 26), '#3b332b', 0, 0.03, 0)
  RUIN_KIT[type](add)
  for (let i = 0; i < 15; i++) { const s = 0.16 + hash2(i, 3) * 0.3, [x, z] = ringAt(i * 2.4, 0.7 + (i / 15) * 2.6); add('rock', boulder(i % 14, 1).scale(s, s * 0.8, s), i % 3 ? tint(ST2, 0.75) : '#4a433c', x, s * 0.3, z, i) }
  for (let i = 0; i < 4; i++) { const [x, z] = ringAt(i * 1.9 + 0.8, 1.2), [u, v] = ringAt(i * 1.9 + 1.9, 2.4); add('wood', rod(V(x, 0.7 + (i % 2) * 0.5, z), V(u, 0.12, v), 0.1, 0.08, 7), '#2b221b') }
  return done()
}))

const ARC = Math.PI / WALL_N
const WALL_KIT = [
  (add, lvl, gate, cut) => {
    if (lvl === 1) {
      for (let i = -19; i < 20; i++) {
        const a = i / 19.5 * ARC, d = a * WALL_R
        if (gate && Math.abs(d) < 2.7) continue
        const h = cut ? 0.4 + hash2(i + 30, 2) * 1.1 : 2.9 + hash2(i + 30, 4) * 0.35, [x, z] = ringAt(a, WALL_R)
        if (cut && hash2(i + 30, 9) > 0.7) continue
        add('wood', lathe(cut ? [[0.25, -0.2], [0.24, h], [0, h + 0.05]] : [[0.25, -0.2], [0.24, h - 0.5], [0, h]], 7), i % 3 ? '#8a5a34' : '#75492a', x, 0, z)
      }
      return
    }
    const h = lvl === 2 ? 3.4 : 4.7, n = 6
    for (let i = 0; i < n; i++) {
      const a = ((i + 0.5) / n * 2 - 1) * ARC, [x, z] = ringAt(a, WALL_R)
      if (gate && Math.abs(a * WALL_R) < 2.4) continue
      if (cut) { for (let j = 0; j < 4; j++) { const [u, v] = ringAt(a + (j - 1.5) * ARC / n * 0.5, WALL_R), hh = h * (0.12 + 0.42 * hash2(i * 4 + j, lvl)); add('stone', slab(0.84, hh, 1.1), j % 2 ? ST : tint(ST, 0.85), u, hh / 2, v, a) } continue }
      add('stone', slab(3.3, h, 1.2), ST, x, h / 2, z, a); add('stone', slab(3.3, 0.5, 1.5), ST2, x, 0.25, z, a); add('stone', slab(3.32, 0.26, 1.6), ST2, x, h, z, a)
      for (let j = 0; j < 3; j++) { const [u, v] = ringAt(a + (j - 1) * ARC / n * 0.66, WALL_R + 0.5); add('stone', rbox(0.62, 0.8, 0.42, 0.07), ST, u, h + 0.5, v, a) }
    }
  },
  (add, lvl, gate, cut) => {
    const gold = '#ffcf4a', glowC = '#6fd8ff', h = [0, 1.3, 3, 4.3][lvl], n = 6
    for (let i = 0; i < n; i++) {
      const a = ((i + 0.5) / n * 2 - 1) * ARC, [x, z] = ringAt(a, WALL_R)
      if (gate && Math.abs(a * WALL_R) < 2.4) continue
      if (cut) { for (let j = 0; j < 4; j++) { const [u, v] = ringAt(a + (j - 1.5) * ARC / n * 0.5, WALL_R), hh = Math.max(0.3, h * (0.12 + 0.42 * hash2(i * 4 + j, lvl))); add('stone', slab(0.84, hh, 0.8), j % 2 ? ST : tint(ST2, 0.9), u, hh / 2, v, a) } continue }
      add('stone', slab(3.3, h, 0.8), ST, x, h / 2, z, a); add('stone', slab(3.32, 0.24, 1.1), ST2, x, h, z, a); add('gold', slab(3.3, 0.1, 1.16), gold, x, h + 0.16, z, a)
      if (lvl > 1) for (const s of [-1, 1]) { const [u, v] = ringAt(a, WALL_R + s * 0.42); add('stone', arch(1.5, h * 0.72, 0.08), ST2, u, 0.2, v, a); add('crystal', crystalGeo(0.13, 0.7), glowC, u, h * 0.32, v) }
      const [p, q] = ringAt(a - ARC / n, WALL_R), t = h + (lvl === 1 ? 1.1 : 0.7)
      if (!gate || Math.abs((a - ARC / n) * WALL_R) > 2.6) { add('stone', cyl(0.3, 0.42, t, 14), ST, p, t / 2, q); add('gold', torus(0.33, 0.05, TAU, 16).rotateX(Math.PI / 2), gold, p, t, q); add('crystal', crystalGeo(0.24, 1), i % 2 ? '#b58aff' : glowC, p, t + 0.1, q) }
      if (lvl === 1) for (let j = 0; j < 2; j++) add('crystal', slab(2.6, 0.07, 0.07), glowC, x, h + 0.55 + j * 0.42, z, a)
    }
  },
  (add, lvl, gate, cut) => {
    const rk = ['#8d8474', '#776e60', '#9c927f']
    if (lvl === 1) {
      for (let i = -15; i < 16; i++) {
        const a = i / 15.5 * ARC, d = a * WALL_R, [x, z] = ringAt(a, WALL_R - 0.25), [u, v] = ringAt(a, WALL_R + (cut ? hash2(i + 20, 5) * 2 - 1 : 0.5 + (i % 2 ? 0.2 : 0)))
        if ((gate && Math.abs(d) < 2.8) || (cut && hash2(i + 20, 8) > 0.65)) continue
        const h = cut ? 0.3 + hash2(i + 20, 2) * 0.9 : 2.7 + (i % 3) * 0.28
        add('wood', rod(V(x, -0.2, z), V(u, h, v), 0.25, cut ? 0.2 : 0.045, 7), i % 2 ? '#7a4f2c' : '#5b3a20')
      }
      if (!cut) for (const [s, e] of gate ? [[-1, -0.3], [0.3, 1]] : [[-1, 0], [0, 1]]) { const [x, z] = ringAt(s * ARC, WALL_R), [u, v] = ringAt(e * ARC, WALL_R); add('wood', rod(V(x, 1.2, z), V(u, 1.3, v), 0.13, 0.13, 7), '#4a2f1a') }
      return
    }
    const rows = cut ? 1 : lvl + 1, n = 9
    for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) {
      const a = ((i + 0.5 + (r % 2) * 0.4) / n * 2 - 1) * ARC, [x, z] = ringAt(a, WALL_R), k = r * 9 + i, s = cut ? 0.5 + hash2(k, 3) * 0.5 : 1.28 - r * 0.1
      if ((gate && Math.abs(a * WALL_R) < 3.3) || (cut && hash2(k, 6) > 0.7)) continue
      add('rock', boulder(k % 14 + 40, 2).scale(s * 1.05, s, s * 0.85), rk[k % 3], x, cut ? 0.2 : 0.75 + r * 1.35, z, k * 1.7)
    }
    if (!cut && lvl > 2) for (let i = 0; i < 5; i++) { const a = ((i + 0.5) / 5 * 2 - 1) * ARC, [x, z] = ringAt(a, WALL_R + 0.5), [u, v] = ringAt(a, WALL_R + 1.5), [p, q] = ringAt(a, WALL_R + 1.2); if (gate && Math.abs(a * WALL_R) < 3.3) continue; add('plain', rod(V(x, 3.2, z), V(u, 4.6, v), 0.34, 0.24, 9), '#d9cdaa'); add('plain', rod(V(u, 4.6, v), V(p, 6, q), 0.24, 0.05, 9), '#e6dcc2') }
  }
]
const TURRET = [
  (add, x, z, h, big) => {
    add('stone', cyl(1.25, 1.45, h, 22), ST, x, h / 2, z); add('stone', cyl(1.55, 1.25, 0.6, 22), ST2, x, h + 0.2, z)
    for (let i = 0; i < 8; i++) { const [u, v] = ringAt(i / 8 * TAU, 1.4); add('stone', rbox(0.5, 0.62, 0.3, 0.06), ST, x + u, h + 0.75, z + v, i / 8 * TAU) }
    if (big) { add('stone', cyl(1.05, 1.05, 1.1, 18), ST, x, h + 0.9, z); add('roof', spire(1.55, 2.7), TM, x, h + 1.45, z); add('gold', ball(0.11, 0.11, 0.11, 8), '#ffcf4a', x, h + 4.2, z) }
  },
  (add, x, z, h, big) => {
    add('stone', lathe([[1.35, 0], [1.05, h * 0.15], [0.9, h * 0.6], [1.25, h]], 22), ST, x, 0, z); add('gold', torus(1.26, 0.07, TAU, 24).rotateX(Math.PI / 2), '#ffcf4a', x, h, z)
    if (big) { add('roof', spire(1.55, 3), '#5a30b0', x, h, z); add('crystal', crystalGeo(0.2, 0.9), '#6fd8ff', x, h + 2.9, z) } else add('crystal', crystalGeo(0.45, 1.7), '#6fd8ff', x, h + 0.1, z)
  },
  (add, x, z, h, big) => {
    for (let i = 0; i < Math.ceil(h / 1.5); i++) add('rock', boulder(44 + i, 2).scale(1.55 - i * 0.12, 1.3, 1.45 - i * 0.1), i % 2 ? '#776e60' : '#8d8474', x, 0.8 + i * 1.4, z, i * 2)
    add('plain', ball(0.6, 0.66, 0.6, 14), '#e6dcc2', x, h + 1.1, z); for (const s of [-1, 1]) add('plain', ball(0.15, 0.17, 0.1, 8), '#1a1210', x + s * 0.22, h + 1.15, z + 0.52)
    if (big) for (const s of [-1, 1]) add('plain', rod(V(x + s * 0.4, h + 1.4, z), V(x + s * 1.5, h + 2.7, z + 0.2), 0.2, 0.04, 9), '#cdbf9c')
  }
]
const makeWall = (realm, lvl, gate, cut, tower) => assemble(cached(`wall${realm}${lvl}${gate}${cut}${tower}`, () => {
  dye(realm)
  const { add, done } = kit()
  WALL_KIT[realm](add, lvl, gate, cut)
  const h = [0, 3.4, 4.4, 5.9][lvl]
  if (gate && !cut) for (const s of [-1, 1]) {
    const [x, z] = ringAt(s * 3.35 / WALL_R, WALL_R)
    if (lvl > 1) TURRET[realm](add, x, z, h, lvl > 2)
    else { add(realm === 1 ? 'stone' : 'wood', cyl(0.36, 0.42, 4.3, 12), realm === 1 ? ST : '#5b3a20', s * 2.75, 2.1, z); if (realm === 1) add('crystal', crystalGeo(0.34, 1.3), '#6fd8ff', s * 2.75, 4.3, z); add('plain', new THREE.PlaneGeometry(0.8, 1.7), TM, s * 2.75, 2.7, z + 0.46) }
  }
  if (gate && !cut) { { const st = realm === 1 || (lvl > 1 && !realm); add(st ? 'stone' : 'wood', rbox(6, lvl > 1 ? 0.8 : 0.42, lvl > 1 ? 1.1 : 0.42, 0.08), st ? ST2 : '#5b3a20', 0, lvl > 1 ? h * 0.92 : 4.1, WALL_R) } if (lvl > 1) add('plain', new THREE.PlaneGeometry(1.5, 1.1), TM, 0, h * 0.92 - 0.8, WALL_R + 0.6) }
  if (cut) for (let i = 0; i < 12; i++) { const s = 0.22 + hash2(i, 3) * 0.32, [x, z] = ringAt((hash2(i, 5) * 2 - 1) * ARC, WALL_R + (hash2(i, 7) - 0.5) * 4); add('rock', boulder(i % 14, 1).scale(s, s * 0.8, s), tint(ST2, 0.8), x, s * 0.3, z, i) }
  if (tower && !cut) TURRET[realm](add, ...ringAt(ARC, WALL_R), h + 0.7, true)
  return done()
}))
const makeDoor = realm => assemble(cached('door' + realm, () => {
  dye(realm)
  const { add, done } = kit(), z = WALL_R
  if (realm === 1) { for (let i = -5; i < 6; i++) add('crystal', crystalGeo(0.11, 3), i % 2 ? '#8fdcff' : '#a07dff', i * 0.4, 0, z); for (const y of [0.5, 2]) add('gold', slab(4.6, 0.12, 0.14), '#ffcf4a', 0, y, z) } else {
    for (let i = -5; i < 6; i++) add('wood', realm === 2 ? lathe([[0.18, 0], [0.17, 2.6], [0, 3.1]], 7) : slab(0.2, 3, 0.16), i % 2 ? WD2 : WD, i * 0.41, realm === 2 ? 0 : 1.5, z)
    for (const y of [0.6, 1.5, 2.4]) add(realm === 2 ? 'wood' : 'gold', slab(4.6, 0.16, 0.24), realm === 2 ? '#4a2f1a' : '#6a676b', 0, y, z)
  }
  return done()
}))

const chestKit = (tier, open) => () => {
  const { add, done } = kit(), wood = ['#8a5a34', '#5d4a3c', '#7a2a24'][tier], band = ['#7d7467', '#aab3bd', '#ffcf4a'][tier], w = 1.15 + tier * 0.12, h = 0.6, d = 0.78
  add('wood', rbox(w, h, d, 0.05), wood, 0, h / 2, 0)
  for (const x of [-w * 0.42, 0, w * 0.42]) add('gold', rbox(0.1, h + 0.04, d + 0.05, 0.02), band, x, h / 2, 0)
  for (const y of [0.06, h - 0.05]) add('gold', rbox(w + 0.05, 0.09, d + 0.05, 0.02), band, 0, y, 0)
  const lid = [['wood', new THREE.CylinderGeometry(d / 2, d / 2, w, 14, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2), wood], ...[-w * 0.42, 0, w * 0.42].map(x => ['gold', new THREE.CylinderGeometry(d / 2 + 0.03, d / 2 + 0.03, 0.1, 14, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2).translate(x, 0, 0), band])]
  for (const [m, g, c] of lid) { if (open) g.translate(0, 0, d / 2).rotateX(-1.9).translate(0, 0, -d / 2); add(m, g, c, 0, h, 0) }
  if (open) { add('plain', slab(w - 0.14, 0.05, d - 0.14), '#1a120c', 0, h - 0.02, 0); for (let i = 0; i < 9; i++) add('gold', cyl(0.07, 0.07, 0.025, 8).rotateX(hash2(i, 2)), '#ffcf4a', (hash2(i, 3) - 0.5) * w * 0.7, h + 0.02, (hash2(i, 5) - 0.5) * 0.5) } else { add('gold', rbox(0.2, 0.26, 0.09, 0.03), band, 0, h - 0.02, d / 2 + 0.03); if (tier) add('crystal', ball(0.05, 0.05, 0.03, 8), tier > 1 ? '#ff5a4a' : '#62d5ff', 0, h, d / 2 + 0.09) }
  return done()
}
for (let t = 0; t < 3; t++) { PROPS['chest' + t] = chestKit(t, false); PROPS['open' + t] = chestKit(t, true) }

const HALL_W = 13.2, HALL_B = -17, HALL_F = 17.2
function floorTiles(add, mat, c1, c2, size = 2.2) {
  const nx = Math.ceil(HALL_W * 2 / size), nz = Math.ceil((HALL_F - HALL_B) / size)
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) add(mat, scaleUv(new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2), size * 0.5, size * 0.5), tint((i + j) % 2 ? c1 : c2, 0.93 + hash2(i, j) * 0.14), -HALL_W + (i + 0.5) * size, 0, HALL_B + (j + 0.5) * size)
}
function hallShell(add, mat, color, top) {
  add(mat, slab(0.6, top, 34.8, 0.4), color, -HALL_W - 0.3, top / 2, 0); add(mat, slab(0.6, top, 34.8, 0.4), color, HALL_W + 0.3, top / 2, 0)
  add(mat, slab(27.6, top + 5, 0.6, 0.4), color, 0, (top + 5) / 2, HALL_B - 0.3); add(mat, slab(27.6, top + 5, 0.6, 0.4), color, 0, (top + 5) / 2, HALL_F + 0.3)
}
function dais(add, mat, color, edge) {
  for (let i = 0; i < 3; i++) { const w = 11 - i * 0.7, d = 7.9 - i * 0.7; add(mat, slab(w, 0.3, d, 0.5), i % 2 ? tint(color, 0.9) : color, 0, 0.15 + i * 0.3, HALL_B + d / 2); add('gold', slab(w, 0.05, 0.06), edge, 0, 0.29 + i * 0.3, HALL_B + d + 0.01) }
}
function carpet(add, color, trim) {
  add('plain', slab(3, 0.05, 24.8), color, 0, 0.03, 3.4); for (const s of [-1, 1]) add('plain', slab(0.16, 0.06, 24.8), trim, s * 1.3, 0.035, 3.4)
  add('plain', slab(3, 0.05, 3.4), color, 0, 0.92, -12.2)
}
function goods(add, theme) {
  const [fx, fz] = HALL_SPOT.forge, [cx, cz] = HALL_SPOT.chest, [ax, az] = HALL_SPOT.army, [tx, tz] = HALL_SPOT.feast, wd = theme.wood
  add('stone', rbox(2.2, 1.1, 1.7, 0.1), theme.stone, fx - 1.4, 0.55, fz); add('stone', cyl(0.5, 0.95, 5.4, 16), theme.stone, fx - 1.9, 3.8, fz); add('glow', ball(0.75, 0.3, 0.55, 14), '#fff', fx - 1.3, 1.12, fz)
  add('wood', cyl(0.36, 0.42, 0.62, 12), wd, fx + 0.6, 0.31, fz + 0.9); add('gold', rbox(0.95, 0.24, 0.34, 0.05), '#4c4a50', fx + 0.6, 0.78, fz + 0.9); add('gold', lathe([[0.15, 0], [0.02, 0.45]], 8).rotateZ(-Math.PI / 2), '#4c4a50', fx + 1.05, 0.8, fz + 0.9); add('wood', rod(V(0, 0, 0), V(0.5, 0.1, 0.1), 0.025, 0.025, 6), wd, fx + 0.4, 0.95, fz + 0.9)
  add('wood', cyl(0.42, 0.38, 0.8, 14), wd, fx - 0.6, 0.4, fz - 1.5); add('plain', cyl(0.36, 0.36, 0.05, 14), '#2f6a8a', fx - 0.6, 0.78, fz - 1.5)
  for (let i = 0; i < 4; i++) add('gold', rod(V(-12.9, 1.4 + i * 0.1, fz + 1.9 + i * 0.45), V(-12.9, 2.6, fz + 1.9 + i * 0.45), 0.035, 0.05, 6), i % 2 ? '#c3cbd4' : '#8d949c')
  for (const [mat, g] of cached('propchest2', PROPS.chest2)) add(mat + ':raw', g.clone().scale(1.5, 1.5, 1.5).rotateY(Math.PI / 2), '', cx - 1.1, 0, cz)
  for (let i = 0; i < 3; i++) add('thatch', ball(0.42, 0.5, 0.36, 12), '#c9a566', cx - 1.5 + (i % 2) * 0.6, 0.42, cz + 1.7 + i * 0.5)
  add('wood', rbox(0.9, 0.8, 0.9, 0.05), wd, cx - 1.4, 0.4, cz - 1.7); add('wood', rbox(0.7, 0.6, 0.7, 0.05), tint(wd, 1.15), cx - 1.4, 1.1, cz - 1.6, 0.4)
  add('wood', rbox(0.3, 1.9, 3.2, 0.06), wd, ax + 2.7, 1.2, az)
  for (let i = 0; i < 5; i++) { const z = az - 1.2 + i * 0.6; add('wood', rod(V(ax + 2.35, 0.1, z), V(ax + 2.5, 3, z), 0.035, 0.035, 6), tint(wd, 1.2)); add('gold', lathe([[0.02, 0], [0.09, 0.12], [0, 0.5]], 6), '#c3cbd4', ax + 2.5, 3, z) }
  for (const s of [-1, 1]) { const z = az + s * 1.7; add('wood', cyl(0.07, 0.1, 1.8, 8), wd, ax + 0.4, 0.9, z); add('thatch', cyl(0.3, 0.25, 0.9, 12), '#cfa255', ax + 0.4, 1.25, z); add('thatch', ball(0.2, 0.2, 0.2, 10), '#cfa255', ax + 0.4, 1.95, z); add('gold', cyl(0.3, 0.3, 0.06, 16).rotateZ(Math.PI / 2), theme.cloth, ax + 0.12, 1.3, z) }
  add('wood', rbox(1.5, 0.12, 3.6, 0.05), tint(wd, 1.2), tx - 0.8, 0.92, tz); for (const x of [-0.5, 0.5]) for (const z of [-1.5, 1.5]) add('wood', cyl(0.08, 0.08, 0.9, 8), wd, tx - 0.8 + x, 0.45, tz + z)
  for (const s of [-1, 1]) add('wood', rbox(0.45, 0.5, 3.2, 0.05), wd, tx - 0.8 + s * 1.15, 0.25, tz)
  for (let i = 0; i < 6; i++) { const z = tz - 1.4 + i * 0.55; add('gold', cyl(0.09, 0.07, 0.2, 10), '#ffcf4a', tx - 1.2 + (i % 2) * 0.8, 1.08, z); if (i % 2) add('plain', ball(0.24, 0.17, 0.18, 12), '#a4602c', tx - 0.8, 1.1, z); else add('plain', ball(0.12, 0.12, 0.12, 9), i % 3 ? '#c8362c' : '#e8a52a', tx - 0.75, 1.08, z) }
}
function portal(add, stone, rim) {
  const [x, z] = HALL_SPOT.portal, px = x + 2
  add('stone', rbox(0.9, 0.3, 4.2, 0.06), stone, px, 0.15, z)
  for (const s of [-1, 1]) add('stone', rbox(0.7, 4, 0.7, 0.08), stone, px, 2, z + s * 1.7)
  add('stone', torus(1.7, 0.4, Math.PI, 22).rotateY(Math.PI / 2), stone, px, 4, z); add('gold', torus(1.42, 0.07, Math.PI, 26).rotateY(Math.PI / 2), rim, px - 0.3, 4, z)
  add('crystal', arch(2.7, 5.2, 0.12).rotateY(-Math.PI / 2), '#e8a838', px + 0.1, 0.3, z)
  for (let i = 0; i < 5; i++) add('crystal', crystalGeo(0.09, 0.4), '#ffd76a', px - 0.36, 1 + i * 0.6, z + (i % 2 ? 1.7 : -1.7))
}
const HALL_KIT = [
  add => {
    dye(0)
    floorTiles(add, 'stone', '#b9ab95', '#94866f'); hallShell(add, 'stone', '#c9bda8', 9.6); dais(add, 'stone', '#d8cdb8', '#ffcf4a'); carpet(add, '#8f1326', '#ffcf4a')
    for (const s of [-1, 1]) add('wood', slab(15, 0.3, 34.6, 0.3).rotateZ(-s * 0.42), '#6d4628', s * 6.7, 12.2, 0)
    for (const z of [-14, -7.5, -0.5, 6.5, 13.5]) { add('wood', rbox(26.4, 0.5, 0.5, 0.06), '#5b3a20', 0, 9.4, z); for (const s of [-1, 1]) { add('wood', rod(V(0, 14.6, z), V(s * 13, 9.2, z), 0.26, 0.26, 8), '#5b3a20'); add('wood', rod(V(s * 6.4, 9.4, z), V(s * 3.4, 12.8, z), 0.16, 0.16, 7), '#6d4628') } }
    for (const [x, z] of HALL_SOLID.slice(0, 8)) {
      add('stone', cyl(0.62, 0.68, 7.6, 20), '#d8cdb8', x, 4.4, z); add('stone', lathe([[1, 0], [1, 0.3], [0.78, 0.6], [0.7, 0.9]], 22), ST2, x, 0, z); add('stone', lathe([[0.62, 0], [1, 0.6], [1.05, 0.9]], 22), ST2, x, 8.2, z)
      const s = Math.sign(x); add('plain', new THREE.PlaneGeometry(1.2, 3.2), z % 4 ? '#8f1326' : '#b3182f', x, 5.9, z + 0.72); add('gold', rod(V(-0.7, 0, 0), V(0.7, 0, 0), 0.05, 0.05, 6), '#ffcf4a', x, 7.5, z + 0.74); add('gold', cyl(0.07, 0.03, 0.5, 8), '#6a676b', x - s * 0.75, 2.9, z); add('glow', lathe([[0.1, 0], [0.09, 0.16], [0, 0.42]], 8), '#fff', x - s * 0.75, 3.15, z)
    }
    for (const s of [-1, 1]) for (const z of [-11.5, -4, 3, 10.5]) { add('stone', arch(2, 4.3, 0.16).rotateY(-s * Math.PI / 2), ST2, s * 13.15, 3.9, z); add('glow', arch(1.5, 3.7, 0.2).rotateY(-s * Math.PI / 2), '#fff', s * 13.12, 4.15, z); add('gold', slab(0.08, 3.6, 0.07), '#6a676b', s * 12.96, 5.9, z); add('gold', slab(0.08, 0.07, 1.5), '#6a676b', s * 12.96, 6, z) }
    add('stone', cyl(2.6, 2.6, 0.2, 40).rotateX(Math.PI / 2), ST2, 0, 8.6, -16.9); add('glow', cyl(2.2, 2.2, 0.2, 40).rotateX(Math.PI / 2), '#fff', 0, 8.6, -16.8); for (let i = 0; i < 4; i++) add('gold', slab(4.4, 0.09, 0.08).rotateZ(i * Math.PI / 4), '#8a6a2a', 0, 8.6, -16.66)
    for (const s of [-1, 1]) { add('plain', new THREE.PlaneGeometry(2, 5), '#8f1326', s * 5.4, 6, -16.62); add('gold', torus(0.45, 0.09, TAU, 18), '#ffcf4a', s * 5.4, 6.3, -16.55) }
    const g = '#e8b83a', y = 0.9, z = -13.9
    add('gold', rbox(2.2, 0.55, 1.7, 0.1), g, 0, y + 0.28, z); add('plain', rbox(1.7, 0.24, 1.4, 0.1), '#8f1326', 0, y + 0.65, z + 0.05); add('gold', rbox(2.1, 3.2, 0.36, 0.12), g, 0, y + 2, z - 0.7); add('plain', rbox(1.5, 2.2, 0.1, 0.05), '#8f1326', 0, y + 1.9, z - 0.5)
    for (const s of [-1, 1]) { add('gold', rbox(0.3, 0.75, 1.5, 0.08), g, s * 1.05, y + 0.95, z); add('gold', ball(0.22, 0.22, 0.22, 14), g, s * 1.05, y + 1.4, z + 0.72); add('gold', lathe([[0.14, 0], [0.2, 0.3], [0, 1]], 10), g, s * 0.95, y + 3.5, z - 0.7) }
    add('gold', lathe([[0.2, 0], [0.32, 0.4], [0, 1.4]], 12), g, 0, y + 3.5, z - 0.7); add('crystal', ball(0.16, 0.2, 0.1, 10), '#ff5a4a', 0, y + 3.3, z - 0.46)
    for (const lz of [-3.5, 6.5]) { add('gold', torus(1.7, 0.09, TAU, 34).rotateX(Math.PI / 2), '#6a676b', 0, 7.2, lz); for (let i = 0; i < 10; i++) { const [x, q] = ringAt(i / 10 * TAU, 1.7); add('plain', cyl(0.07, 0.07, 0.34, 7), '#f3efe6', x, 7.45, lz + q); add('glow', ball(0.07, 0.15, 0.07, 7), '#fff', x, 7.75, lz + q) } for (let i = 0; i < 3; i++) { const [x, q] = ringAt(i / 3 * TAU, 1.7); add('gold', rod(V(x, 7.2, lz + q), V(0, 10.6, lz), 0.025, 0.025, 5), '#6a676b') } }
    add('wood', rbox(2.6, 0.14, 1.8, 0.05), '#7a4a26', 11, 0.95, 10.4); for (const x of [-1, 1]) for (const q of [-0.7, 0.7]) add('wood', cyl(0.09, 0.09, 0.9, 8), WD2, 11 + x * 1.1, 0.45, 10.4 + q)
    add('plain', slab(1.9, 0.03, 1.3), '#e6d6ab', 11, 1.04, 10.4, 0.1); for (let i = 0; i < 3; i++) add('gold', lathe([[0.1, 0], [0.05, 0.12], [0.08, 0.26], [0, 0.34]], 10), ['#e0344a', '#8a5ad0', '#d98a3a'][i], 10.5 + i * 0.5, 1.05, 10.2 + (i % 2) * 0.4)
    goods(add, { wood: '#7a4a26', stone: ST2, cloth: '#b3182f' }); portal(add, ST2, '#ffcf4a')
    add('stone', arch(4.6, 5.6, 0.3).rotateY(Math.PI), ST2, 0, 0, 17.2); add('wood', arch(3.8, 5, 0.3).rotateY(Math.PI), '#6d4628', 0, 0, 17.05); add('gold', slab(0.1, 4.6, 0.1), '#4c4a50', 0, 2.3, 16.72); for (const s of [-1, 1]) { add('gold', torus(0.22, 0.05, TAU, 14), '#ffcf4a', s * 0.45, 2, 16.7); for (const q of [1, 3]) add('gold', slab(1.7, 0.16, 0.08), '#4c4a50', s * 0.95, q, 16.72) }
  },
  add => {
    dye(1)
    const gold = '#ffcf4a', cy = '#6fd8ff', vi = '#b58aff'
    floorTiles(add, 'plaster', '#e6e2ea', '#8d86ae'); hallShell(add, 'stone', '#d3d6ea', 9.6); dais(add, 'stone', '#e6e8f6', gold); carpet(add, '#4a2490', gold)
    const dome = new THREE.CylinderGeometry(14.6, 14.6, 35, 40, 1, true, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2); dome.scale(1, 0.44, 1); add('plain', dome, '#1d1748', 0, 9.2, 0)
    for (let i = 0; i < 90; i++) { const a = 0.35 + hash2(i, 1) * 2.45, z = -16 + hash2(i, 2) * 32, r = 0.04 + hash2(i, 3) * 0.08; add('crystal', ball(r, r, r, 5), i % 4 ? '#dfeaff' : i % 3 ? cy : gold, Math.cos(a) * 14, 9.2 + Math.sin(a) * 6.1, z) }
    for (const z of [-14, -7.5, -0.5, 6.5, 13.5]) add('gold', torus(14.3, 0.12, Math.PI, 40).scale(1, 0.44, 1), gold, 0, 9.2, z)
    for (const [x, z] of HALL_SOLID.slice(0, 8)) {
      add('stone', cyl(0.5, 0.6, 8.2, 24), '#eceefa', x, 4.7, z); add('stone', lathe([[0.95, 0], [0.95, 0.24], [0.7, 0.6]], 24), ST2, x, 0, z); add('gold', torus(0.64, 0.06, TAU, 20).rotateX(Math.PI / 2), gold, x, 0.75, z); add('stone', lathe([[0.5, 0], [1.1, 0.8]], 24), '#eceefa', x, 8.6, z); add('gold', torus(0.62, 0.07, TAU, 20).rotateX(Math.PI / 2), gold, x, 8.5, z)
      add('crystal', crystalGeo(0.2, 0.9), z % 2 ? cy : vi, x - Math.sign(x) * 0.95, 3.1, z); add('gold', torus(0.26, 0.04, TAU, 16).rotateX(Math.PI / 2), gold, x - Math.sign(x) * 0.95, 3.3, z)
    }
    for (const s of [-1, 1]) for (const z of [-11.5, -4, 3, 10.5]) { add('gold', arch(2, 5.4, 0.14).rotateY(-s * Math.PI / 2), gold, s * 13.15, 2.9, z); add('glow', arch(1.7, 5, 0.2).rotateY(-s * Math.PI / 2), '#fff', s * 13.12, 3.1, z); add('stone', slab(0.1, 4.8, 0.1), '#eceefa', s * 12.96, 5.4, z) }
    add('gold', torus(3, 0.16, TAU, 48), gold, 0, 8, -16.6); add('gold', torus(2.3, 0.08, TAU, 48), gold, 0, 8, -16.6); for (let i = 0; i < 12; i++) { const [x, y] = ringAt(i / 12 * TAU, 2.65); add('crystal', crystalGeo(0.13, 0.5), i % 2 ? cy : vi, x, 7.8 + y, -16.6) } add('crystal', ball(1.3, 1.3, 0.3, 24), '#dfeaff', 0, 8, -16.6)
    const y = 0.9, z = -13.9
    add('stone', lathe([[1.4, 0], [1.2, 0.3], [1.1, 0.6]], 26), '#eceefa', 0, y, z); add('plain', cyl(1, 1, 0.2, 24), '#5b2ea6', 0, y + 0.72, z)
    for (let i = -2; i < 3; i++) add('crystal', crystalGeo(0.34 - Math.abs(i) * 0.05, 4.4 - Math.abs(i) * 1.1), i % 2 ? vi : cy, i * 0.52, y + 0.3, z - 0.8 + Math.abs(i) * 0.12)
    for (const s of [-1, 1]) { add('gold', rod(V(s * 1.1, y + 0.6, z - 0.4), V(s * 1.15, y + 1.3, z + 0.7), 0.13, 0.13, 10), gold); add('crystal', ball(0.2, 0.2, 0.2, 12), cy, s * 1.15, y + 1.45, z + 0.7) }
    for (const lz of [-3.5, 6.5]) { add('gold', torus(1.9, 0.06, TAU, 44).rotateX(1.2), gold, 0, 8, lz); add('gold', torus(1.5, 0.05, TAU, 40).rotateX(-1.1), gold, 0, 8, lz); add('gold', torus(1.1, 0.05, TAU, 34).rotateY(0.6), gold, 0, 8, lz); add('glow', ball(0.5, 0.5, 0.5, 18), '#fff', 0, 8, lz); for (let i = 0; i < 4; i++) { const [x, q] = ringAt(i * 1.6, 1.6); add('crystal', ball(0.13, 0.13, 0.13, 10), i % 2 ? '#ff9a5a' : cy, x, 8 + (i % 3 - 1) * 0.5, lz + q) } }
    add('wood', rbox(0.8, 4.4, 3.4, 0.06), WD, 12.5, 2.2, 10.4); for (let r = 0; r < 4; r++) for (let i = 0; i < 11; i++) add('plain', rbox(0.5, 0.62 + hash2(r, i) * 0.18, 0.2, 0.02), ['#8a2a3a', '#2f5a8a', '#3a7a4a', '#8a6a2a', '#5b2ea6'][(r * 3 + i) % 5], 12.06, 0.7 + r * 1.05, 9.1 + i * 0.26)
    add('stone', cyl(0.4, 0.6, 1, 16), ST2, 10.6, 0.5, 10.4); add('plain', rbox(0.9, 0.12, 0.7, 0.03).rotateX(0.35), '#7a2a5a', 10.6, 1.18, 10.4); add('plain', rbox(0.8, 0.1, 0.6, 0.03).rotateX(0.35), '#f3efe6', 10.6, 1.25, 10.4)
    for (let i = 0; i < 6; i++) add('plain', rbox(0.5, 0.08, 0.36, 0.02).rotateZ(0.3 - i * 0.12), ['#8a2a3a', '#2f5a8a', '#3a7a4a'][i % 3], 9.6 + Math.cos(i * 1.1) * 1.5, 3.4 + (i % 3) * 0.5, 10.4 + Math.sin(i * 1.1) * 1.5, i)
    goods(add, { wood: WD, stone: '#b7b9d6', cloth: '#6a3fd0' }); portal(add, '#eceefa', gold)
    add('gold', arch(4.4, 6.2, 0.2).rotateY(Math.PI), gold, 0, 0, 17.2); add('wood', arch(4, 5.8, 0.3).rotateY(Math.PI), '#463a86', 0, 0, 17.1); add('crystal', ball(0.4, 0.4, 0.12, 16), cy, 0, 3, 16.75); add('gold', slab(0.1, 5, 0.1), gold, 0, 2.6, 16.76)
  },
  add => {
    dye(2)
    const bone = '#e6dcc2', rk = ['#8d8474', '#776e60', '#9c927f']
    floorTiles(add, 'rock', '#6f6455', '#5d5346', 2.7); hallShell(add, 'rock', '#6b6252', 9.6); dais(add, 'rock', '#84796a', '#4b4642')
    add('hide', slab(3.2, 0.06, 24.8, 0.5), '#8a6238', 0, 0.03, 3.4); for (let i = 0; i < 9; i++) for (const s of [-1, 1]) add('hide', ball(0.5, 0.05, 0.6, 9), '#6d4a2a', s * 1.6, 0.05, -7.6 + i * 2.7)
    for (const s of [-1, 1]) { add('hide', slab(15.4, 0.24, 34.6, 0.4).rotateZ(-s * 0.5), '#7a5734', s * 6.7, 12.6, 0); for (let i = 0; i < 12; i++) add('rock', boulder(i % 14 + 40, 2).scale(1.7, 1.9, 1.7), rk[i % 3], s * 13.3, 1 + (i % 2) * 2.4, -16 + i * 2.95, i * 1.7) }
    for (const z of [-14, -7.5, -0.5, 6.5, 13.5]) for (const s of [-1, 1]) { const p = [V(s * 12.8, 3, z), V(s * 11.8, 8.4, z), V(s * 7, 12.6, z), V(0, 15.2, z)]; for (let q = 0; q < 3; q++) add('plain', rod(p[q], p[q + 1], 0.5 - q * 0.08, 0.42 - q * 0.08, 10), q % 2 ? '#d6caa8' : bone) }
    for (const [x, z] of HALL_SOLID.slice(0, 8)) {
      add('wood', cyl(0.55, 0.68, 11.6, 12), z % 3 ? '#5b3a20' : '#6d4628', x, 5.8, z); for (let i = 0; i < 3; i++) add('hide', torus(0.64, 0.1, TAU, 16).rotateX(Math.PI / 2), '#a07444', x, 2 + i * 0.24, z)
      add('plain', ball(0.42, 0.48, 0.42, 14), bone, x, 4.6, z + 0.72); for (const s of [-1, 1]) { add('glow', ball(0.09, 0.1, 0.06, 7), '#fff', x + s * 0.16, 4.66, z + 1.1); add('plain', rod(V(x + s * 0.3, 4.8, z + 0.7), V(x + s * 0.95, 5.6, z + 0.8), 0.13, 0.03, 8), '#cdbf9c') }
      const s = Math.sign(x); add('gold', lathe([[0.1, 0], [0.3, 0.2], [0.34, 0.4]], 12), '#4b4642', x - s * 0.95, 2.7, z); add('glow', lathe([[0.24, 0], [0.2, 0.3], [0, 0.8]], 9), '#fff', x - s * 0.95, 3, z)
    }
    for (const s of [-1, 1]) for (const z of [-11.5, -4, 3, 10.5]) { add('plain', torus(1, 0.2, TAU, 20).rotateY(Math.PI / 2), bone, s * 12.9, 6.6, z); add('glow', cyl(0.95, 0.95, 0.2, 20).rotateZ(Math.PI / 2), '#fff', s * 13.05, 6.6, z) }
    add('plain', ball(3, 2.3, 1.2, 26), bone, 0, 8.6, -16.4); add('plain', ball(1.5, 1, 0.9, 20), bone, 0, 6.8, -15.8); for (const s of [-1, 1]) { add('plain', ball(0.8, 0.75, 0.4, 14), '#1a1210', s * 1.2, 8.6, -15.4); add('glow', ball(0.3, 0.3, 0.2, 10), '#fff', s * 1.2, 8.6, -15.1); add('plain', rod(V(s * 2.6, 9.4, -16.2), V(s * 5.4, 11, -15.8), 0.7, 0.45, 12), '#cdbf9c'); add('plain', rod(V(s * 5.4, 11, -15.8), V(s * 6, 13, -15.4), 0.45, 0.06, 12), '#cdbf9c') }
    const y = 0.9, z = -13.9
    add('rock', boulder(50, 3).scale(1.6, 0.75, 1.2), '#5f5649', 0, y + 0.4, z); add('hide', ball(1.4, 0.3, 1.1, 16), '#6d4a2a', 0, y + 1, z); add('hide', rbox(2, 2.4, 0.4, 0.15), '#5a3a20', 0, y + 2, z - 0.8)
    for (const s of [-1, 1]) { add('plain', rod(V(s * 1.2, y, z - 0.7), V(s * 1.6, y + 2.6, z - 0.7), 0.28, 0.2, 10), bone); add('plain', rod(V(s * 1.6, y + 2.6, z - 0.7), V(s * 1, y + 4.4, z - 0.4), 0.2, 0.04, 10), bone); add('plain', ball(0.35, 0.38, 0.35, 12), bone, s * 1.35, y + 1.1, z + 0.6) }
    for (const lz of [-3.5, 6.5]) { add('plain', torus(1.7, 0.16, TAU, 26).rotateX(Math.PI / 2), bone, 0, 7.4, lz); for (let i = 0; i < 6; i++) { const [x, q] = ringAt(i / 6 * TAU, 1.7); add('plain', ball(0.24, 0.27, 0.24, 9), bone, x, 7.5, lz + q); add('glow', lathe([[0.12, 0], [0.1, 0.2], [0, 0.5]], 7), '#fff', x, 7.75, lz + q) } for (let i = 0; i < 3; i++) { const [x, q] = ringAt(i / 3 * TAU, 1.7); add('wood', rod(V(x, 7.4, lz + q), V(0, 12, lz), 0.04, 0.04, 5), '#4a2f1a') } }
    add('gold', lathe([[0, 0], [1, 0.1], [1.35, 0.7], [1.2, 1.4], [1.4, 1.5]], 24), '#4b4642', 11, 0.4, 10.4); add('crystal', ball(1.18, 0.12, 1.18, 20), '#7fd13a', 11, 1.72, 10.4); for (let i = 0; i < 5; i++) { const [x, q] = ringAt(i / 5 * TAU, 1.2); add('wood', rod(V(11 + x, 0, 10.4 + q), V(11 + x * 0.4, 0.4, 10.4 + q * 0.4), 0.12, 0.1, 7), '#4a2f1a') } add('glow', ball(0.8, 0.25, 0.8, 12), '#fff', 11, 0.2, 10.4); add('plain', rod(V(11.4, 1.6, 10.6), V(12.2, 2.9, 10.9), 0.09, 0.12, 8), bone)
    goods(add, { wood: '#6b4526', stone: '#776e60', cloth: '#b8561a' }); portal(add, '#84796a', '#c9a13a')
    add('hide', arch(4.6, 5.8, 0.3).rotateY(Math.PI), '#8a6238', 0, 0, 17.2); for (const s of [-1, 1]) { add('plain', rod(V(s * 2.4, 0, 16.8), V(s * 2.6, 3.6, 16.8), 0.42, 0.32, 10), bone); add('plain', rod(V(s * 2.6, 3.6, 16.8), V(s * 0.3, 6.4, 16.8), 0.32, 0.1, 10), bone) } add('hide', slab(0.12, 5, 0.1), '#4a2f1a', 0, 2.5, 16.85)
  }
]
function rawKit() {
  const k = kit(), raw = []
  return { add: (mat, geo, color, x = 0, y = 0, z = 0, ry = 0) => mat.endsWith(':raw') ? raw.push([mat.slice(0, -4), geo.translate(x, y, z)]) : k.add(mat, geo, color, x, y, z, ry), done: () => [...k.done(), ...raw] }
}
function solid(parts) {
  const g = new THREE.Group()
  for (const [m, geo] of parts) { const o = new THREE.Mesh(geo, MATS[m]); o.castShadow = o.receiveShadow = m !== 'glow'; o.matrixAutoUpdate = false; g.add(o) }
  return g
}
const makeHall = i => solid(cached('hall' + i, () => { const { add, done } = rawKit(); HALL_KIT[i](add); return done() }))

const makeArena = () => solid(cached('arena', () => {
  dye(0)
  const { add, done } = kit(), gold = '#ffcf4a', pale = '#efe3c8', dark = '#b79f78', R = seeded(11)
  add('stone', cyl(18.6, 17.4, 1.4, 72, 0.35), pale, 0, -0.74, 0); add('stone', scaleUv(new THREE.CircleGeometry(18.6, 72).rotateX(-Math.PI / 2), 16, 16), pale, 0, 0, 0); add('rock', lathe([[17.4, 0], [15, -3], [9, -8], [3.4, -13], [0, -16]], 40), '#8a7a66', 0, -1.3, 0)
  add('stone', scaleUv(new THREE.RingGeometry(4.4, 10.6, 64).rotateX(-Math.PI / 2), 9, 9), dark, 0, 0.012, 0); add('plain', new THREE.CircleGeometry(4.4, 48).rotateX(-Math.PI / 2), '#7c2030', 0, 0.014, 0)
  for (const r of [4.4, 10.6, 16.2]) add('gold', torus(r, 0.09, TAU, 90).rotateX(Math.PI / 2).scale(1, 0.4, 1), gold, 0, 0.02, 0)
  for (let i = 0; i < 3; i++) add('gold', torus(1.7, 0.1, TAU, 3).rotateX(Math.PI / 2).rotateY(0.5).scale(1, 0.4, 1), gold, ...((a) => [Math.sin(a) * 0.95, 0.04, Math.cos(a) * 0.95])(i / 3 * TAU))
  for (let i = 0; i < 24; i++) { const a = i / 24 * TAU, [x, z] = ringAt(a, 7.5); add('gold', slab(0.12, 0.02, 1.4), gold, x, 0.03, z, a); const [u, v] = ringAt(a + 0.13, 7.5); add('gold', slab(0.1, 0.02, 0.7).rotateY(i % 2 ? 0.7 : -0.7), gold, u, 0.03, v, a) }
  for (let i = 0; i < 12; i++) {
    const a = (i + 0.5) / 12 * TAU, [x, z] = ringAt(a, 17.6), [u, v] = ringAt(a + Math.PI / 12, 17.5)
    add('stone', cyl(0.7, 0.8, 9, 22), pale, x, 4.5, z); add('stone', lathe([[1.15, 0], [1.15, 0.4], [0.86, 0.9]], 22), dark, x, 0, z); add('stone', lathe([[0.7, 0], [1.2, 0.7], [1.25, 1]], 22), dark, x, 8.8, z)
    add('gold', cyl(0.85, 0.85, 0.12, 24).rotateX(Math.PI / 2), i % 3 ? gold : '#c3cbd4', ...((k) => [Math.sin(a) * k, 5, Math.cos(a) * k])(16.7), a); add('gold', ball(0.24, 0.24, 0.12, 12), '#b3182f', ...((k) => [Math.sin(a) * k, 5, Math.cos(a) * k])(16.6), a)
    add('gold', torus(17.6, 0.3, TAU / 12 * 0.9, 12).rotateX(Math.PI / 2).rotateY(a - Math.PI / 2), gold, 0, 10, 0)
    add('stone', slab(6.6, 0.8, 0.6), dark, u, 0.4, v, a + Math.PI / 12)
    if (i % 2) { add('gold', lathe([[0.2, 0], [0.55, 0.5], [0.7, 0.9]], 14), '#8a6a2a', u, 0.8, v); add('glow', lathe([[0.55, 0], [0.45, 0.7], [0, 1.9]], 11), '#fff', u, 1.6, v) }
  }
  const hz = -44
  add('rock', lathe([[17, 0], [14, -4], [6, -10], [0, -14]], 26), '#8a7a66', 0, 0, hz); add('stone', cyl(17.4, 17, 1, 40), pale, 0, -0.1, hz)
  add('wood', slab(18, 7, 14, 0.4), '#a8743c', 0, 3.9, hz); for (const g of gable(18.6, 12, 14, 1.4)) add('gold', g, '#e0a93a', 0, 7.4, hz); add('wood', prism(18, 12, 13.6), '#8a5a2c', 0, 7.4, hz)
  for (let i = 0; i < 9; i++) for (let j = 0; j < 3; j++) for (const s of [-1, 1]) add('gold', cyl(0.75, 0.75, 0.1, 16).rotateZ(-s * 0.93), (i + j) % 3 ? gold : '#b3182f', s * (8.2 - j * 2.6), 9.2 + j * 3.4, hz - 6.4 + i * 1.6)
  add('glow', arch(3.6, 6, 0.3), '#fff', 0, 0.4, hz + 7); add('gold', arch(4.6, 6.9, 0.2), gold, 0, 0.3, hz + 6.95)
  for (const s of [-1, 1]) { add('gold', rod(V(s * 9.6, 7, hz + 7.6), V(s * 1, 20.6, hz + 7.6), 0.34, 0.3, 9), gold); add('gold', rod(V(s * 1, 20.6, hz + 7.6), V(s * -2.4, 24, hz + 8), 0.3, 0.06, 9), gold); for (const x of [4, 7]) { add('stone', cyl(0.5, 0.6, 7, 16), pale, s * x, 3.7, hz + 8.4) } }
  for (const s of [-1, 1]) {
    const x = s * 23, z = -13
    add('rock', lathe([[4, 0], [3, -2.4], [0, -6]], 16), '#8a7a66', x, 0, z); add('stone', cyl(2.2, 2.6, 2.6, 20), dark, x, 1.3, z); add('gold', lathe([[1.5, 0], [1.1, 2.6], [1.3, 4.6], [0.8, 5.6], [0, 5.8]], 20), gold, x, 2.6, z); add('gold', ball(0.75, 0.9, 0.75, 18), gold, x, 9, z)
    for (const q of [-1, 1]) { add('gold', rod(V(x + q * 1.2, 7.8, z), V(x + q * 0.5, 5.8, z + 1.5), 0.42, 0.34, 10), gold); add('gold', rod(V(x + q * 0.5, 9.4, z), V(x + q * 1.4, 11, z - 0.1), 0.24, 0.03, 9), gold) } add('gold', rbox(0.5, 7, 0.16, 0.05), '#fff0c0', x, 3.4, z + 1.7); add('gold', rbox(2, 0.3, 0.3, 0.08), gold, x, 6.4, z + 1.7)
  }
  for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + 0.3, d = 48 + R() * 38, [x, z] = ringAt(a, d), y = -12 + R() * 24, s = 2.4 + R() * 3.4; if (Math.cos(a) < -0.8) continue; add('rock', lathe([[s, 0], [s * 0.8, -s * 0.5], [s * 0.3, -s * 1.3], [0, -s * 1.8]], 11), '#8f7f6c', x, y, z); add('plain', lathe([[0, 0.3], [s * 0.7, 0.24], [s * 1.02, 0]], 13), '#d9a83a', x, y, z); for (let j = 0; j < 3; j++) { const [u, v] = ringAt(j * 2.1, s * 0.5); add('wood', cyl(0.12, 0.2, s * 0.7, 7), '#6d4628', x + u, y + s * 0.35, z + v); add('plain', ball(s * 0.32, s * 0.36, s * 0.32, 9), j % 2 ? '#ffcf5a' : '#f0a030', x + u, y + s * 0.85, z + v) } }
  for (let i = 0; i < 46; i++) { const a = i * 2.4, d = 24 + i * 2.6, [x, z] = ringAt(a, d), s = 7 + R() * 9; add('plain', ball(s * 1.5, s * 0.5, s, 11), i % 3 ? '#ffe9cf' : '#ffd2b0', x, -22 - R() * 5, z, R() * 3) }
  return done()
}))

const makeLot = () => assemble(cached('lot', () => {
  dye(0)
  const { add, done } = kit()
  for (let i = 0; i < 4; i++) {
    const [x, z] = ringAt(i * Math.PI / 2 + 0.8, 3), [u, v] = ringAt((i + 1) * Math.PI / 2 + 0.8, 3)
    add('wood', cyl(0.07, 0.09, 0.9, 8), WD2, x, 0.45, z); add('thatch', rod(V(x, 0.72, z), V(u, 0.72, v), 0.025, 0.025, 5), '#d9b36a')
  }
  add('wood', cyl(0.08, 0.1, 1.9, 9), WD2, 0, 0.95, 0); add('wood', rbox(1.2, 0.85, 0.12, 0.05), '#c08a50', 0, 1.6, 0.1)
  for (const q of [-1, 1]) { add('gold', cyl(0.27, 0.27, 0.07, 22).rotateX(Math.PI / 2), '#ffcf4a', 0, 1.6, 0.1 + q * 0.09); add('gold', torus(0.2, 0.025, TAU, 22), '#c98a1c', 0, 1.6, 0.1 + q * 0.135) }
  return done()
}))
