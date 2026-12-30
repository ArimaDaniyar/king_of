let W = null
const season = () => Math.floor((W.day - 1) / 2) % 4
const isNight = () => W.t > NIGHT
const daysToWinter = () => season() === 3 ? 0 : 6 - (W.day - 1) % 8
const has = (r, t) => r.plots.some(p => p.type === t)
const sumLvl = (r, t) => r.plots.reduce((s, p) => s + (p.type === t ? p.lvl : 0), 0)
const popCap = r => 4 + r.clvl * 4 + sumLvl(r, 'house') * 4 + (r.i === 0 ? 3 : 0)
const armyCap = r => sumLvl(r, 'barracks') * 5
const isTroop = k => Object.hasOwn(TROOPS, k)
const army = r => W.ents.filter(u => u.team === r.i && isTroop(u.k) && !u.dead)
const armyUse = r => army(r).reduce((s, u) => s + TROOPS[u.k].size, 0)
const openPlots = r => 10 + r.land * 4
const workNeed = r => r.plots.reduce((s, p) => s + (p.type ? BUILD[p.type].work : 0), 0)
const freeHands = r => Math.max(0, r.pop - workNeed(r))
const matCount = (r, id) => r.inv.reduce((s, c) => s + (c && c.i === id ? c.n : 0), 0)
const haveOf = (r, k) => RES.includes(k) ? r[k] : matCount(r, k)
const canPay = (r, c) => Object.keys(c).every(k => haveOf(r, k) >= c[k])
const upCost = p => Object.fromEntries(Object.entries(BUILD[p.type].cost).map(([k, v]) => [k, Math.round(v * (p.lvl === 1 ? 2 : 3.4))]))
const castleCost = r => r.clvl === 1 ? { wood: 90, stone: 70, gold: 50 } : { wood: 180, stone: 160, gold: 140 }
const ruinCost = p => Object.fromEntries(Object.entries(BUILD[p.was].cost).map(([k, v]) => [k, Math.max(1, Math.round(v * [0, 1, 3, 6.4][p.wasLvl] * 0.45))]))
const wallCost = r => WALLS[r.wall.lvl + 1]?.cost
const wallMissing = r => r.wall.seg.reduce((s, q) => s + 1 - q.hp / Math.max(1, q.max), 0) / WALL_N
const wallFix = r => ({ [r.wall.lvl > 1 ? 'stone' : 'wood']: Math.max(1, Math.ceil(wallMissing(r) * [0, 45, 80, 150][r.wall.lvl])) })
const heroOf = i => W.heroes[i]
const weaponOf = r => { const c = r.inv[r.sel]; return c && ITEM[c.i].w ? c.i : null }
const fists = { dmg: 6, cd: 0.45, range: 2 }
const armorOf = r => Math.max(0, ...r.inv.map(c => c ? ITEM[c.i].armor || 0 : 0))
const ev = (...a) => W.ev.push(a)
const tell = (i, text, cls = '') => ev('toast', i, text, cls)

function takeItem(r, id, n) {
  while (n > 0) {
    const c = r.inv.findLast(c => c && c.i === id)
    if (!c) return
    const k = Math.min(n, c.n)
    c.n -= k; n -= k
    if (c.n <= 0) r.inv[r.inv.indexOf(c)] = null
  }
}
function pay(r, cost) { for (const k in cost) RES.includes(k) ? r[k] -= cost[k] : takeItem(r, k, cost[k]) }
function giveItem(list, id, n) {
  const single = !ITEM[id].mat && !ITEM[id].use
  for (const c of list) if (!single && c && c.i === id && c.n < 20) { const k = Math.min(n, 20 - c.n); c.n += k; n -= k; if (!n) return 0 }
  for (let i = 0; i < list.length && n > 0; i++) if (!list[i]) { const k = single ? 1 : Math.min(n, 20); list[i] = { i: id, n: k }; n -= k }
  return n
}
function rates(r) {
  const w = season(), eff = Math.min(1, r.pop / Math.max(1, workNeed(r))), mouths = r.pop + (r.armyN || 0)
  const lands = W.realms.filter(o => o.lord === r.i).length, ai = r.ctl === 'ai' ? HARD[W.hard].ai * 1.15 : 1
  const o = {
    gold: r.pop * [0.045, 0.085, 0.14][r.tax] + sumLvl(r, 'market') * 0.3 * eff + lands * 0.35,
    wood: sumLvl(r, 'lumber') * 0.95 * eff - (w === 3 ? mouths * 0.035 : 0),
    stone: sumLvl(r, 'quarry') * 0.55 * eff,
    food: sumLvl(r, 'farm') * [0.42, 0.46, 0.65, 0][w] * eff + lands * 0.25 - mouths * 0.036
  }
  if (r.ctl === 'ai') { const n = Math.min(14, freeHands(r)) * 0.62 + 0.4, hungry = r.food < 80; o.wood += n * (hungry ? 0.35 : 0.55); o.stone += n * (hungry ? 0.15 : 0.28); o.food += n * (hungry ? 0.4 : 0.12) }
  for (const k in o) o[k] *= PACE * (o[k] > 0 ? ai : 1)
  return o
}
const moodTarget = r => 62 + [20, 0, -24][r.tax] - (r.food <= 0 ? 48 : 0) - (season() === 3 && r.wood <= 0 ? 34 : 0) - (r.pop > popCap(r) ? 10 : 0)

function newRealm(i, ctl) {
  return {
    i, ctl, name: '', alive: true, lord: -1, vassal: false, shards: 1, gold: 50, wood: 30, stone: 15, food: 70, pop: 8, mood: 70, tax: 1, clvl: 1, hp: CASTLE_HP[1],
    mode: 'follow', target: -1, raidIn: 3 + i, gifts: [0, 0, 0], land: 0, auto: '', lost: [], valor: 0, duelDay: 0,
    wall: { lvl: 0, seg: Array.from({ length: WALL_N }, (_, k) => { const a = HILLS[i].face + k / WALL_N * TAU; return { wall: 1, realm: i, k, a, x: HILLS[i].x + Math.sin(a) * WALL_R, z: HILLS[i].z + Math.cos(a) * WALL_R, hp: 0, max: 0, cd: 0 } }) },
    plots: Array.from({ length: PLOTS }, (_, k) => ({ k, realm: i, ...plotAt(i, k), r: 3, type: null, lvl: 0, hp: 0, max: 0, cd: 0, was: null, wasLvl: 0 })),
    inv: [{ i: ROLES[i].weapon, n: 1 }, { i: 'axe', n: 1 }, null, null, null, null], chest: Array(12).fill(null), sel: 0,
    chapter: 0, crafted: 0, hired: 0, crystals: 0, bosses: 0, kills: 0, chopped: 0, starve: 0, freeze: 0, riot: 4, spec: 0, brain: 0, armyN: 0, cd: 0, alarm: 0
  }
}
const pair = v => [[v, v, v], [v, v, v], [v, v, v]]
function newWorld({ seed = Math.random() * 1e9 | 0, humans = [0], hard = 1, solo = true, names = [] } = {}) {
  W = { seed, day: 1, t: 0.03, tick: 0, solo, hard, next: 1, ents: [], shots: [], heroes: [], mounts: [], ev: [], nature: [], forage: [], drops: [], structs: [], input: [0, 1, 2].map(() => ({ x: 0, z: 0, aim: 0, atk: false })), realms: [0, 1, 2].map(i => newRealm(i, humans.includes(i) ? 'human' : 'ai')), war: pair(false), ally: pair(false), ask: pair(false), dare: pair(false), duel: null, rel: [[0, 25, -15], [25, 0, 5], [-15, 5, 0]], waves: [], over: null, cave: 0, final: 0 }
  names.forEach((n, i) => { if (n) W.realms[i].name = n })
  growNature(seed)
  for (const r of W.realms) spawnRealm(r)
  structsOf()
  for (let i = 0; i < 9; i++) spawnWolf()
  return W
}
const title = r => r.name ? `${r.name} (${ROLES[r.i].role})` : ROLES[r.i].name
function spawnRealm(r) {
  const p = front(r.i, 17), m = front(r.i, 15, 7)
  const h = W.heroes[r.i] = spawn('hero', r.i, p.x, p.z, { sub: r.i, hp: ROLES[r.i].hp, max: ROLES[r.i].hp, dir: HILLS[r.i].face })
  h.down = 0; h.work = -1
  W.mounts[r.i] = spawn('mount', r.i, m.x, m.z, { sub: r.i, dir: HILLS[r.i].face })
}

function growNature(seed) {
  const R = seeded(seed), rr = (a, b) => a + R() * (b - a), cells = new Map(), key = (x, z) => Math.floor(x / 5) * 1000 + Math.floor(z / 5)
  const near = (p, gap) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const o of cells.get(key(p.x + i * 5, p.z + j * 5)) || []) if (dist(o, p) < gap) return true; return false }
  const put = (list, o) => { list.push(o); const k = key(o.x, o.z); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(o) }
  const free = (p, gap) => Math.hypot(p.x, p.z) < LAND - 3 && Math.hypot(p.x, p.z) > 19 && dist(p, LAKE) > 27 && dist(p, CAVE_IN) > 9 && HILLS.every(h => dist(p, h) > 43) && rawRoad(p.x, p.z) < 0.02 && !near(p, gap)
  const spot = (gap, ok) => { for (let i = 0; i < 80; i++) { const p = { x: rr(-LAND, LAND), z: rr(-LAND, LAND) }; if (free(p, gap) && (!ok || ok(p) || i > 60)) return p } return null }
  const add = (kind, p, hp, s, v = 0) => p && put(W.nature, { id: W.nature.length, kind, x: p.x, z: p.z, hp, max: hp, s, v, r: rr(0, 6.28), wob: 0, fall: 0 })
  HILLS.forEach((h, i) => {
    const at = (a, r) => ({ x: h.x + Math.sin(h.face + a) * r, z: h.z + Math.cos(h.face + a) * r })
    for (let k = 0; k < 22; k++) add('tree', at(0.8 + k * 0.095, 44 + (k % 3) * 2.9), 8, rr(0.95, 1.25), k % 3)
    for (let k = 0; k < 8; k++) add('rock', at(-0.9 - k * 0.1, 44 + (k % 2) * 3.6), 12, rr(1, 1.35))
    for (let k = 0; k < 9; k++) add('bush', at(-2.1 - k * 0.1, 44 + (k % 2) * 3), 6, rr(0.95, 1.2))
  })
  const forest = p => fbm(p.x * 0.022 + 20, p.z * 0.022 + 70, 2) > 0.47
  for (let i = 0; i < 520; i++) { const p = spot(3.4, forest); if (p) add('tree', p, 8, rr(0.85, 1.55), dist(p, HILLS[2]) < 85 ? (i % 4 ? 2 : 0) : dist(p, HILLS[1]) < 85 ? (i % 4 ? 1 : 2) : i % 3) }
  for (let i = 0; i < 90; i++) add('rock', spot(4), 12, rr(0.9, 1.9))
  for (let i = 0; i < 70; i++) add('bush', spot(3), 6, rr(0.9, 1.25))
  const fo = (k, x, z) => put(W.forage, { id: W.forage.length, k, x, z, on: 1, r: rr(0, 6.28) })
  for (let i = 0; i < 26; i++) { const a = rr(0, TAU), d = rr(23.5, 30); if (Math.hypot(LAKE.x + Math.sin(a) * d - CAVE_IN.x, LAKE.z + Math.cos(a) * d - CAVE_IN.z) > 7) fo('flax', LAKE.x + Math.sin(a) * d, LAKE.z + Math.cos(a) * d) }
  for (let i = 0; i < 34; i++) { const p = spot(2); if (p) fo('herb', p.x, p.z) }
  for (let i = 0; i < 14; i++) { const p = spot(4, q => Math.hypot(q.x, q.z) > 150); if (p) fo('iron', p.x, p.z) }
  const cave = (k, room, n) => { const [cx, cz, r] = ROOMS[room]; for (let i = 0; i < n; i++) { const a = i / n * TAU + room; fo(k, CAVE.x + cx + Math.sin(a) * (r - 2.6), CAVE.z + cz + Math.cos(a) * (r - 2.6)) } }
  cave('iron', 1, 5); cave('iron', 2, 4); cave('crystal', 3, 8); cave('crystal', 4, 7)
  for (const [room, a, tier] of CHESTS) { const [cx, cz, r] = ROOMS[room]; put(W.forage, { id: W.forage.length, k: 'chest', tier, x: CAVE.x + cx + Math.sin(a) * (r - 1.9), z: CAVE.z + cz + Math.cos(a) * (r - 1.9), on: 1, r: a + Math.PI }) }
}

function structsOf() {
  W.structs = W.realms.map(r => ({ castle: 1, realm: r.i, x: HILLS[r.i].x, z: HILLS[r.i].z, r: CASTLE_R }))
  for (const r of W.realms) for (const p of r.plots) if (p.type || p.was) W.structs.push(p)
}
const structHp = s => s.castle ? W.realms[s.realm].hp : s.hp
const castleOf = i => W.structs[i]
const ownerOf = i => W.realms[i].lord >= 0 && !W.realms[i].vassal ? W.realms[i].lord : W.realms[i].alive ? i : -1

function spawn(k, team, x, z, extra = {}) {
  const d = MOB[k], u = { id: W.next++, k, team, sub: 0, x, z, dir: 0, hp: d.hp, max: d.hp, cd: rnd(0, 0.5), atk: 0, slow: 0, stun: 0, burn: 0, ...extra }
  W.ents.push(u)
  return u
}
function spawnWolf() {
  for (let i = 0; i < 40; i++) {
    const a = rnd(0, TAU), d = rnd(35, 165), p = { x: Math.sin(a) * d, z: Math.cos(a) * d }
    if (HILLS.some(h => dist(p, h) < 62) || dist(p, LAKE) < 28) continue
    spawn('wolf', 3, p.x, p.z, { hx: p.x, hz: p.z })
    return
  }
}
const hostile = (a, b) => a !== b && !(a > 2 && b > 2) && (a > 2 || b > 2 || W.war[a][b])
function setWar(a, b, on) { W.war[a][b] = W.war[b][a] = on; if (on) { W.ally[a][b] = W.ally[b][a] = false } W.ask[a][b] = W.ask[b][a] = false }
const duelist = i => !!W.duel && (W.duel.a === i || W.duel.b === i)
const enemyOf = (team, u) => hostile(team, u.team) || (u.k === 'hero' && u.team !== team && duelist(team) && duelist(u.team) && W.duel.wait <= 0)

function nearestFoe(o, team, range, skipWorkers) {
  let best = null, bd = range
  for (const u of W.ents) {
    if (u.dead || u.hp <= 0 || u.down || u.hid || u.k === 'mount' || (skipWorkers && u.k === 'worker') || !enemyOf(team, u)) continue
    const dx = u.x - o.x, dz = u.z - o.z
    if (dx > bd || dx < -bd || dz > bd || dz < -bd) continue
    const d = Math.hypot(dx, dz)
    if (d < bd) { bd = d; best = u }
  }
  return best
}
const wide = t => t.r || { brute: 0.8, queen: 2.2, lord: 1.6, warden: 1.4, faceless: 1.2, golem: 0.8, troll: 0.8, knight: 0.7 }[t.k] || 0.4
const turnTo = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b))
const bearing = (from, to) => Math.atan2(to.x - from.x, to.z - from.z)
const WALL_HALF = Math.PI / WALL_N
const isGate = s => s.k % 3 === 0
const segAt = (r, p) => r.wall.seg[(Math.round(turnTo(bearing(HILLS[r.i], p), HILLS[r.i].face) / (2 * WALL_HALF)) + WALL_N) % WALL_N]
function edgeAt(p, s) {
  if (!s.wall) return s
  const h = HILLS[s.realm], a = s.a + clamp(turnTo(bearing(h, p), s.a), -WALL_HALF * 0.92, WALL_HALF * 0.92)
  return { x: h.x + Math.sin(a) * WALL_R, z: h.z + Math.cos(a) * WALL_R }
}
const gapTo = (p, t) => t.wall ? dist(p, edgeAt(p, t)) - 0.8 : dist(p, t) - wide(t)
const speedOf = u => u.stun > 0 ? 0 : u.slow > 0 ? 0.5 : 1
function walk(u, tx, tz, spd, dt, stop = 0.2) {
  const dx = tx - u.x, dz = tz - u.z, d = Math.hypot(dx, dz)
  if (d <= stop) return false
  const s = Math.min(d, spd * dt * speedOf(u))
  u.x += dx / d * s; u.z += dz / d * s
  u.dir = Math.atan2(dx, dz)
  return true
}
function detour(u, t) {
  if (u.fly || away(u) || away(t)) return null
  for (const r of W.realms) {
    if (!r.wall.lvl) continue
    const h = HILLS[r.i], inside = dist(u, h) < WALL_R
    if (inside === dist(t, h) < WALL_R) continue
    const foe = hostile(u.team, r.i)
    let best = null, low = foe && !inside ? dist(u, t) + 24 : 1e9
    for (const s of r.wall.seg) {
      const broken = s.hp <= 0
      if (!broken && (!isGate(s) || (foe && !inside))) continue
      const p = broken ? edgeAt(u, s) : { x: s.x, z: s.z }, c = dist(u, p) + dist(p, t)
      if (c < low) { low = c; best = p }
    }
    if (!best) return segAt(r, u)
    if (dist(u, best) > 1.7) return best
    const k = 1 + (inside ? 4 : -4) / WALL_R
    return { x: h.x + (best.x - h.x) * k, z: h.z + (best.z - h.z) * k }
  }
  return null
}
function march(u, t, spd, dt, stop) {
  const v = detour(u, t)
  if (!v || v.wall) return walk(u, t.x, t.z, spd, dt, stop)
  walk(u, v.x, v.z, spd, dt, 0.1)
  return true
}
function meetWalls(u) {
  for (const r of W.realms) {
    if (!r.wall.lvl) continue
    const h = HILLS[r.i], dx = u.x - h.x, dz = u.z - h.z
    if (Math.abs(dx) > 39 || Math.abs(dz) > 39) continue
    const d = Math.hypot(dx, dz)
    if (Math.abs(d - WALL_R) > 1.2) continue
    const s = segAt(r, u), out = d > WALL_R
    if (s.hp <= 0) continue
    if (isGate(s) && Math.abs(turnTo(Math.atan2(dx, dz), s.a)) * WALL_R < GATE_W && (!out || !hostile(u.team, r.i))) continue
    const m = WALL_R + (out ? 1.2 : -1.2)
    u.x = h.x + dx / d * m; u.z = h.z + dz / d * m
  }
}
function indoors(u) {
  if (zoneOf(u) === 3) {
    const dx = u.x - VAL.x, dz = u.z - VAL.z, d = Math.hypot(dx, dz)
    if (d > VAL.r) { u.x = VAL.x + dx / d * VAL.r; u.z = VAL.z + dz / d * VAL.r }
    return
  }
  const c = HALL(hallOf(u.x)), b = HALL_BOX
  let x = clamp(u.x - c.x, -b.w, b.w), z = clamp(u.z - c.z, b.back, b.front)
  for (const [sx, sz, r] of HALL_SOLID) {
    const dx = x - sx, dz = z - sz, d = Math.hypot(dx, dz), m = r + 0.5
    if (d < m && d > 0.001) { x = sx + dx / d * m; z = sz + dz / d * m }
  }
  u.x = c.x + x; u.z = c.z + z
}
function resolve(u, nat) {
  if (zoneOf(u) > 1) return indoors(u)
  if (inCave(u)) {
    const e = caveEdge(u.x, u.z) + 1
    if (e > 0) { const h = 0.3, gx = caveEdge(u.x + h, u.z) - caveEdge(u.x - h, u.z), gz = caveEdge(u.x, u.z + h) - caveEdge(u.x, u.z - h), l = Math.hypot(gx, gz) || 1; u.x -= gx / l * e; u.z -= gz / l * e }
    return
  }
  const slide = u.k === 'hero' && W.realms[u.team].ctl !== 'ai' ? 0 : 0.7
  for (const s of W.structs) {
    const dx = u.x - s.x, dz = u.z - s.z, m = s.r + 0.5
    if (dx > m || dx < -m || dz > m || dz < -m) continue
    const d = Math.hypot(dx, dz)
    if (d < m && d > 0.001) {
      const p = m - d, nx = dx / d, nz = dz / d, side = Math.sin(u.dir) * -nz + Math.cos(u.dir) * nx > 0 ? 1 : -1
      u.x += nx * p - nz * p * slide * side; u.z += nz * p + nx * p * slide * side
    }
  }
  if (!u.fly) meetWalls(u)
  const lx = u.x - LAKE.x, lz = u.z - LAKE.z, ld = Math.hypot(lx, lz)
  if (ld < LAKE.r && ld > 0.001 && !u.fly) { const e = LAKE.r - ld; u.x += lx / ld * e - lz / ld * e * slide; u.z += lz / ld * e + lx / ld * e * slide }
  const f = Math.hypot(u.x, u.z)
  if (f > LAND + 4) { u.x *= (LAND + 4) / f; u.z *= (LAND + 4) / f }
  if (nat) for (const o of W.nature) {
    if (o.hp <= 0 || o.kind === 'bush') continue
    const dx = u.x - o.x, dz = u.z - o.z, m = o.kind === 'rock' ? 1.5 * o.s : 0.75
    if (dx > m || dx < -m || dz > m || dz < -m) continue
    const d = Math.hypot(dx, dz)
    if (d < m && d > 0.001) { const p = (m - d) * slide; u.x = o.x + dx / d * m - dz / d * p; u.z = o.z + dz / d * m + dx / d * p }
  }
}

function hurt(t, dmg, team, src) {
  if (W.over) return
  if (t.castle || t.type || t.wall) return hurtStruct(t, dmg, team)
  if (t.dead || t.hp <= 0 || t.down) return
  const duel = t.k === 'hero' && zoneOf(t) === 3
  if (duel) dmg *= ROLES[t.team].hp / 375 * (team === 1 && W.realms[1].ctl === 'human' ? 0.8 : 1) * (W.realms[team]?.ctl === 'ai' ? [0.65, 0.85, 1.1][W.hard] : 1)
  else if (t.k === 'hero' && W.realms[t.team].ctl === 'ai') dmg *= 0.8
  if (t.team < 3 && team === 3) dmg *= HARD[W.hard].mob
  t.hp -= dmg
  if (t.k === 'hero') ev('ouch', t.team)
  if (t.hp > 0) return
  ev('puff', t.x, t.z, t.team === 3 ? 1 : 0)
  if (duel) { t.hp = 1; return endDuel(t.team) }
  if (t.k === 'hero') return fall(t)
  t.dead = true
  if (isTroop(t.k) && W.realms[t.team].ctl === 'human' && W.realms[t.team].lost.length < 40) W.realms[t.team].lost.push(t.k)
  if (t.k === 'worker') { const r = W.realms[t.team]; r.pop = Math.max(1, r.pop - 1) }
  if (team < 3 && t.team !== team) reward(W.realms[team], t)
}
function dropAt(id, n, x, z) { W.drops.push({ id: W.next++, i: id, n, x: x + rnd(-0.8, 0.8), z: z + rnd(-0.8, 0.8), t: 120 }) }
function reward(r, t) {
  r.kills++
  const g = MOB[t.k].boss ? 80 : t.k === 'brute' ? 8 : t.team > 2 ? 2 : 4
  r.gold += g
  ev('float', r.i, t.x, t.z, '+' + g, 'gold')
  if (t.k === 'spider') dropAt('thread', Math.random() < 0.5 ? 2 : 1, t.x, t.z)
  if (t.k === 'wolf') dropAt('hide', 2, t.x, t.z)
  if (t.k === 'brute') dropAt('hide', 1, t.x, t.z)
  if (t.k === 'shade' && Math.random() < 0.12) dropAt(['herb', 'thread', 'iron'][Math.floor(Math.random() * 3)], 1, t.x, t.z)
  if (!MOB[t.k].boss) return
  ev('sfx', -1, t.x, t.z, 'win')
  if (t.k === 'faceless') return finish(r.i)
  r.bosses++
  dropAt('heart', 1, t.x, t.z); dropAt('iron', 3, t.x, t.z); dropAt('crystal', 2, t.x, t.z)
  tell(-1, `${title(r)}: победа над боссом «${MOB[t.k].name}»`, 'good')
}
function fall(h) {
  const r = W.realms[h.team]
  h.hp = 0; h.down = 22; h.up = 0
  if (h.ride) dismount(h)
  tell(r.i, 'Силы кончились. Боец рядом или другой игрок поднимет тебя, иначе очнёшься в замке', 'bad')
  for (const o of W.realms) if (o !== r && o.ctl === 'human') tell(o.i, `${title(r)}: нужна помощь, лежит без сил`)
}
function rise(h, home) {
  const r = W.realms[h.team]
  h.down = 0
  h.hp = h.max * (home ? 1 : 0.5)
  if (home) { const p = front(r.i, 16); h.x = p.x; h.z = p.z; const lost = Math.floor(r.gold * 0.25); r.gold -= lost; if (r.ctl === 'human') tell(r.i, `Снова в замке. Потеряно золота: ${lost}`) }
  ev('sfx', -1, h.x, h.z, 'dawn')
}
const structName = s => s.wall ? 'стена' : BUILD[s.type].name.toLowerCase()
function toRuin(p) { p.was = p.type; p.wasLvl = p.lvl; p.type = null; p.lvl = 0; p.hp = 0; structsOf() }
function hurtStruct(s, dmg, team) {
  const r = W.realms[s.realm]
  if (s.wall && s.hp <= 0) return
  if (r.ctl === 'human' && r.alarm <= 0) { r.alarm = 14; tell(r.i, s.castle ? 'Твой замок атакуют!' : `Атакуют: ${structName(s)}`, 'bad'); ev('sfx', r.i, 0, 0, 'horn') }
  if (team === 3) dmg *= HARD[W.hard].mob
  else if (team < 3) dmg *= W.realms[team].ctl === 'ai' ? 0.16 : 1
  if (!s.castle) {
    s.hp -= dmg
    if (s.hp > 0) return
    ev('puff', s.x, s.z, 2)
    tell(r.i, s.wall ? 'Стена пробита! Почини её в замке' : `Разрушено: ${structName(s)}. Руины можно восстановить`, 'bad')
    if (s.wall) s.hp = 0
    else toRuin(s)
    return
  }
  if (!r.alive) return
  r.hp -= dmg
  if (r.ctl === 'ai') { r.mode = 'guard'; if (team > 2 && r.hp < CASTLE_HP[r.clvl] * 0.25) r.hp = CASTLE_HP[r.clvl] * 0.25 }
  if (r.hp <= 0) loseRealm(r, team)
}
function loseRealm(r, by) {
  r.alive = false; r.hp = 0; r.lord = by < 3 ? by : -1; r.vassal = false
  for (const q of r.wall.seg) q.hp = 0
  for (const u of W.ents) if (u.team === r.i) u.dead = true
  ev('sfx', -1, 0, 0, 'win')
  if (by < 3) {
    const o = W.realms[by]
    o.shards += r.shards; o.gold += 80; o.mood = Math.min(100, o.mood + 15)
    tell(-1, `${title(o)} берёт замок соседа (${ROLES[r.i].castle}). Осколков: ${o.shards} из 3`, 'good')
  } else {
    const p = front(r.i, 15)
    for (let i = 0; i < r.shards; i++) W.drops.push({ id: W.next++, i: 'shard', n: 1, x: p.x + i * 2, z: p.z, t: 1e9 })
    tell(-1, `Замок пал перед тенями: ${title(r)}. Осколок лежит у ворот`, 'bad')
  }
  r.shards = 0
  structsOf()
  const live = W.realms.filter(o => o.alive)
  if (r.ctl === 'human' && !W.realms.some(o => o.alive && o.ctl === 'human')) return finish(-1)
  if (!live.length) finish(-1)
  checkShards()
}
function checkShards() {
  const r = W.realms.find(o => o.shards >= 3)
  if (!r || W.final) return
  if (r.ctl === 'ai') return
  W.final = 1
  spawn('faceless', 3, 0, 0, { max: MOB.faceless.hp * HARD[W.hard].mob, hp: MOB.faceless.hp * HARD[W.hard].mob, lair: 1 })
  tell(-1, `Корона собрана: ${title(r)}. У Разлома проснулся Безликий Король`, 'bad')
  ev('sfx', -1, 0, 0, 'boss')
}
function finish(i) { if (W.over) return; W.over = { win: i, day: W.day }; ev('end', i) }

function shoot(src, team, target, dmg, kind, h, extra = {}) {
  const { x: tx, z: tz } = edgeAt(src, target), d = Math.max(0.12, dist(src, { x: tx, z: tz }) / (kind === 'arrow' ? 32 : 24))
  W.shots.push({ target: target.id || target.castle || target.type || target.wall ? target : null, tx, tz, t: 0, d, dmg, team, kind, ...extra })
  ev('shot', kind, src.x, src.z, h, tx, tz, target.id || 0, d, target.r ? 3 : 1.3)
}
function land(s) {
  const p = s.target?.id && !s.target.dead ? s.target : { x: s.tx, z: s.tz }
  if (s.splash) { boom(p.x, p.z, s.splash, s.dmg, s.team, s); return }
  if (s.target) { hurt(s.target, s.dmg, s.team); touch(s.target, s) }
}
function touch(t, w) { if (!t.id) return; const b = MOB[t.k].boss; if (w.burn) { t.burn = 3; t.burnBy = w.team } if (w.slow) t.slow = b ? 1 : 3; if (w.stun) t.stun = Math.max(t.stun, b ? 0.3 : 1) }
function boom(x, z, r, dmg, team, w = {}) {
  ev('boom', x, z, r, w.kind || 'boom')
  for (const u of W.ents) if (!u.dead && u.k !== 'mount' && enemyOf(team, u) && Math.hypot(u.x - x, u.z - z) < r + wide(u)) { hurt(u, dmg, team); touch(u, { ...w, team }) }
  for (const s of structsNear({ x, z }, team, r)) hurt(s, dmg * (w.crush || 1), team)
}
const hostileStruct = (team, s) => ownerOf(s.realm) === s.realm && hostile(team, s.realm) && (s.wall ? s.hp > 0 : s.castle ? W.realms[s.realm].alive : !!s.type)
function structsNear(p, team, range) {
  if (away(p)) return []
  const out = W.structs.filter(s => hostileStruct(team, s) && gapTo(p, s) < range)
  for (const r of W.realms) if (r.wall.lvl && Math.abs(dist(p, HILLS[r.i]) - WALL_R) < range + 1) { const s = segAt(r, p); if (hostileStruct(team, s) && gapTo(p, s) < range) out.push(s) }
  return out
}
function nearStruct(p, team, range) {
  let best = null, bd = range
  for (const s of structsNear(p, team, range)) { const d = gapTo(p, s); if (d < bd) { bd = d; best = s } }
  return best
}

const reachOf = n => n.kind === 'rock' ? 1.5 * n.s + 1.3 : 2.4
const axeAt = r => r.inv.findIndex(c => c && ITEM[c.i].w?.chop)
function nodeAt(h, aim) {
  let best = null, bd = 9
  for (const n of W.nature) {
    if (n.hp <= 0 || Math.abs(n.x - h.x) > 5 || Math.abs(n.z - h.z) > 5) continue
    const d = dist(n, h), a = Math.atan2(n.x - h.x, n.z - h.z)
    if (d < reachOf(n) + 0.4 && d < bd && Math.max(Math.cos(a - aim), Math.cos(a - h.dir)) > 0.3) { bd = d; best = n }
  }
  return best
}
function markCut(h, n) { h.dir = Math.atan2(n.x - h.x, n.z - h.z); h.cut = n.id; h.cutT = 0.2 }
function cutAt(h, r, n) {
  if (h.cd > 0) return
  h.cd = r.i === 2 ? 0.6 : 0.5; h.atk++
  markCut(h, n)
}
function landCut(h, r) {
  const n = W.nature[h.cut]
  if (!n || n.hp <= 0) return
  const g = GAIN[n.kind], got = g.hit + (r.i === 2 ? 1 : 0) + (n.hp === 1 ? g.end : 0)
  n.hp--; r[g.res] += got; r.chopped++
  ev('chop', n.id); ev('float', r.i, n.x, n.z, '+' + got, g.res)
  if (n.hp <= 0) ev('nat', n.id, 0)
}
function stepWork(h, r, dt) {
  if (h.cutT > 0 && (h.cutT -= dt) <= 0) landCut(h, r)
  if (!(h.work >= 0)) {
    if (h.back > 0 && (h.back -= dt) <= 0 && r.sel === axeAt(r) && r.inv[h.hand]) r.sel = h.hand
    return
  }
  const n = W.nature[h.work], input = W.input[r.i]
  h.grace -= dt
  if (n.hp <= 0 || h.stun > 0 || h.ride || dist(h, n) > reachOf(n) + 0.8 || (r.ctl === 'human' && h.grace <= 0 && (input.atk || Math.hypot(input.x, input.z) > 0.2))) { h.work = -1; h.back = input.atk ? 0.05 : 1.6; return }
  if (h.cd <= 0) cutAt(h, r, n)
}
function heroAttack(h, r) {
  if (h.cd > 0 || h.stun > 0) return
  const id = weaponOf(r), w = id ? ITEM[id].w : fists, tier = r.ctl === 'ai' ? 1 + W.day * 0.02 : 1, dmg = w.dmg * tier
  h.cd = w.cd; h.atk++
  const aim = W.input[r.i].aim
  if (w.shot) {
    let best = null, bs = 0
    for (const u of W.ents) {
      if (u.dead || u.hp <= 0 || u.down || u.hid || u.k === 'mount' || !enemyOf(r.i, u)) continue
      const d = dist(u, h)
      if (d > w.range) continue
      const c = Math.cos(Math.atan2(u.x - h.x, u.z - h.z) - aim), lim = d < 5 ? 0.6 : 0.95
      if (c < lim) continue
      const s = c * 3 - d / w.range
      if (s > bs) { bs = s; best = u }
    }
    if (!best) { const s = nearStruct(h, r.i, w.range * 0.8); if (s && Math.cos(bearing(h, edgeAt(h, s)) - aim) > 0.75) best = s }
    const t = best || { x: h.x + Math.sin(aim) * w.range * 0.8, z: h.z + Math.cos(aim) * w.range * 0.8 }
    h.dir = bearing(h, edgeAt(h, t))
    shoot(h, r.i, t, dmg, w.shot, h.ride ? 3 : 1.7, { splash: w.splash, burn: w.burn, slow: w.slow })
    ev('sfx', -1, h.x, h.z, w.shot === 'arrow' ? 'bow' : 'cast')
    return
  }
  const near = nearestFoe(h, r.i, w.range + 2.2)
  const st = near ? null : nearStruct(h, r.i, w.range + 0.6)
  if (w.chop && !near && !st) { const n = nodeAt(h, aim); if (n) return markCut(h, n) }
  h.dir = near ? Math.atan2(near.x - h.x, near.z - h.z) : st ? bearing(h, edgeAt(h, st)) : aim
  let hits = 0
  for (const u of W.ents) {
    if (u.dead || u.hp <= 0 || u.down || u.hid || u.k === 'mount' || !enemyOf(r.i, u) || dist(h, u) > w.range + wide(u) + (h.ride ? 1 : 0.4)) continue
    if (Math.cos(Math.atan2(u.x - h.x, u.z - h.z) - h.dir) < (w.wide ? 0 : 0.35) || hits > (w.wide ? 5 : 2)) continue
    hurt(u, dmg, r.i); touch(u, { ...w, team: r.i }); hits++
    ev('spark', u.x, u.z)
  }
  if (st && !hits) { hurt(st, dmg * (r.ctl === 'ai' ? 1 : w.crush || 1), r.i); ev('spark', h.x + Math.sin(h.dir) * 2, h.z + Math.cos(h.dir) * 2); hits++ }
  ev('sfx', -1, h.x, h.z, hits ? (w.crush ? 'slam' : 'hit') : 'swish')
}
function special(r) {
  const h = heroOf(r.i)
  if (r.spec > 0 || h.down || h.hp <= 0) return
  r.spec = [6, 9, 9][r.i]
  h.atk++
  if (r.i === 1) {
    const a = W.input[1].aim, x = h.x + Math.sin(a) * 11, z = h.z + Math.cos(a) * 11
    ev('stars', x, z)
    W.shots.push({ target: null, tx: x, tz: z, t: 0, d: 0.75, dmg: 46, team: 1, kind: 'stars', splash: 6.5, slow: 1 })
    ev('sfx', -1, h.x, h.z, 'cast')
    return
  }
  ev(r.i ? 'quake' : 'spin', h.x, h.z, h.id)
  ev('sfx', -1, h.x, h.z, r.i ? 'slam' : 'spin')
  const R = r.i ? 7 : 5.2
  for (const u of W.ents) if (!u.dead && u.k !== 'mount' && enemyOf(r.i, u) && dist(u, h) < R + wide(u)) {
    hurt(u, r.i ? 38 : 36, r.i)
    if (r.i) touch(u, { stun: 1 }), u.stun = Math.max(u.stun, MOB[u.k].boss ? 0.6 : 1.8)
    else if (!MOB[u.k].boss) { const a = Math.atan2(u.x - h.x, u.z - h.z); u.x += Math.sin(a) * 2.5; u.z += Math.cos(a) * 2.5 }
  }
  if (r.i) for (const s of structsNear(h, r.i, R)) hurt(s, 90, r.i)
}
function dismount(h) { const m = W.mounts[h.team]; h.ride = 0; h.fly = 0; if (m) { m.rider = 0; m.x = h.x + Math.cos(h.dir) * 1.8; m.z = h.z - Math.sin(h.dir) * 1.8 } }

function moveHero(h, r, dt, input) {
  const l = Math.min(1, Math.hypot(input.x, input.z))
  if (l < 0.1 || h.stun > 0 || (W.duel?.wait > 0 && zoneOf(h) === 3)) return
  const spd = h.ride ? MOUNT[ROLES[h.team].mount].spd : ROLES[h.team].spd
  const k = l * spd * (h.slow > 0 ? 0.6 : 1) * dt / Math.hypot(input.x, input.z)
  h.x += input.x * k; h.z += input.z * k
  if (h.cd <= 0.12) h.dir = Math.atan2(input.x, input.z)
}
function stepHero(r, dt) {
  const h = heroOf(r.i), input = W.input[r.i], m = W.mounts[r.i]
  if (!r.alive) return
  r.spec = Math.max(0, r.spec - dt)
  h.max = ROLES[r.i].hp + armorOf(r) + r.valor * DUEL.hp + (r.ctl === 'ai' ? W.day * 6 : 0)
  if (h.down) {
    h.work = -1; h.cutT = 0
    h.down -= dt
    if (W.ents.some(u => u.team === r.i && isTroop(u.k) && !u.dead && dist(u, h) < 3.5)) { h.up += dt; if (h.up > 4) return rise(h) }
    if (h.down <= 0) rise(h, true)
    return
  }
  const arena = zoneOf(h) === 3
  if (arena && W.duel?.wait > 0) return resolve(h)
  if (r.ctl === 'ai') arena ? aiDuel(r, h, dt) : aiHero(r, h, dt)
  else { moveHero(h, r, dt, input); if (input.atk) heroAttack(h, r) }
  stepWork(h, r, dt)
  h.fly = h.ride && r.i === 1 ? 1 : 0
  resolve(h, true)
  if (h.ride) {
    m.x = h.x; m.z = h.z; m.dir = h.dir
    if (r.i === 2 && Math.hypot(input.x, input.z) > 0.6) for (const u of W.ents) if (!u.dead && u.k !== 'mount' && u.k !== 'hero' && hostile(2, u.team) && dist(u, h) < 2 && !(u.ram > W.tick)) { u.ram = W.tick + 30; hurt(u, 14, 2); touch(u, { stun: 1 }) }
  }
  if (zoneOf(h) === 2) h.hp = Math.min(h.max, h.hp + 16 * dt)
  else if (arena) return
  else if (dist(h, HILLS[r.i]) < 19 && !nearestFoe(h, r.i, 13)) h.hp = Math.min(h.max, h.hp + 7 * dt)
  else h.hp = Math.min(h.max, h.hp + 0.6 * dt)
  if (r.ctl !== 'human') return
  for (const d of W.drops) if (!d.gone && dist(d, h) < 2.6) {
    if (d.i === 'shard') { d.gone = 1; r.shards++; tell(-1, `${title(r)} поднимает осколок. Осколков: ${r.shards} из 3`, 'good'); checkShards(); continue }
    const rest = giveItem(r.inv, d.i, d.n)
    if (rest === d.n) { if (!(r.full > W.tick)) { r.full = W.tick + 150; tell(r.i, 'Инвентарь полон: убери лишнее в сундук', 'bad') } continue }
    ev('float', r.i, h.x, h.z, `${ITEM[d.i].name} +${d.n - rest}`, 'item'); ev('sfx', r.i, 0, 0, 'pick')
    d.n = rest
    if (!rest) d.gone = 1
  }
}
function stepMount(m, dt) {
  if (m.dead || m.rider) return
  const r = W.realms[m.team], h = heroOf(m.team), s = front(m.team, 15, 7)
  if (m.call) {
    if (away(h)) { m.call = 0; return }
    if (dist(m, h) > 110) { const a = Math.atan2(m.x - h.x, m.z - h.z); m.x = h.x + Math.sin(a) * 70; m.z = h.z + Math.cos(a) * 70 }
    if (!march(m, h, 15, dt, 2.6)) m.call = 0
    m.stay = 40
  } else if ((m.stay = (m.stay || 0) - dt) < 0) march(m, s, 6, dt, 0.6)
  resolve(m)
}

function pickNode(r) {
  const kind = r.food < 80 && season() !== 3 ? 'bush' : r.stone < r.wood * 0.6 ? 'rock' : 'tree', h = heroOf(r.i), c = HILLS[r.i]
  let best = null, bd = 90
  for (const n of W.nature) if (n.kind === kind && n.hp > 0) { const d = dist(n, c) + dist(n, h) * 0.4; if (d < bd) { bd = d; best = n } }
  return best
}
function stepWorkers(r, dt) {
  const h = HILLS[r.i], walkers = [], staff = new Map(), hide = isNight() || r.scare > 0, cap = Math.min(3, freeHands(r))
  for (const u of W.ents) if (u.k === 'worker' && u.team === r.i && !u.dead) u.site ? staff.set(u.site, u) : walkers.push(u)
  for (const [p, w] of staff) if (!p.type || !BUILD[p.type].work) w.dead = true
  if (!hide) {
    const born = site => { const a = rnd(0, TAU); spawn('worker', r.i, h.x + Math.sin(a) * 11.6, h.z + Math.cos(a) * 11.6, { site, sub: Math.floor(rnd(0, 3)) }) }
    for (const p of r.plots) if (p.type && BUILD[p.type].work && !staff.has(p)) born(p)
    if (walkers.length < cap) born(null)
  }
  while (walkers.length > cap) walkers.pop().dead = true
  for (const w of [...staff.values(), ...walkers]) {
    if (w.dead) continue
    if (hide) w.hid = dist(w, h) > CASTLE_R + 1.3 ? (walk(w, h.x, h.z, 5.2, dt), 0) : 1
    else {
      w.hid = 0
      if (!(w.wait > 0)) { w.wait = w.site ? rnd(2, 5) : rnd(6, 14); w.a = rnd(0, TAU); w.b = rnd(13, 16.4) }
      w.wait -= dt
      const x = w.site ? w.site.x + Math.cos(w.a) * 3.9 : h.x + Math.cos(w.a) * w.b, z = w.site ? w.site.z + Math.sin(w.a) * 3.9 : h.z + Math.sin(w.a) * w.b
      if (!walk(w, x, z, w.site ? 3 : 2.2, dt, 0.4) && w.site) { w.dir = Math.atan2(w.site.x - w.x, w.site.z - w.z); if (w.cd <= 0) { w.cd = 0.8; w.atk++ } }
    }
    resolve(w)
  }
}

function strike(u, t, d) {
  u.dir = bearing(u, edgeAt(u, t))
  if (u.cd > 0 || u.stun > 0) return
  const rested = u.cd < -2.5, built = t.castle || t.type || t.wall
  u.cd = d.cd; u.atk++
  const dmg = d.dmg * (u.team === 0 ? 1.1 : u.team === 2 && u.k === 'soldier' ? 1.25 : 1) * (d.charge && rested ? d.charge : 1) * (built && d.crush ? d.crush : 1)
  if (u.k === 'archer') return shoot(u, u.team, t, dmg * (built && u.team === 2 ? 2 : 1), u.team === 1 ? 'bolt' : u.team === 2 ? 'rock' : 'arrow', 1.6, { slow: u.team === 1 })
  if (u.k === 'cleric') return shoot(u, u.team, t, dmg, 'bolt', 1.6)
  if (u.k === 'spirit') return shoot(u, u.team, t, dmg, 'fire', 3, { splash: 2, burn: 1 })
  if (u.k === 'lord' || u.k === 'warden') return boom(u.x + Math.sin(u.dir) * 2.5, u.z + Math.cos(u.dir) * 2.5, 3.4, dmg, u.team, { kind: 'quake' })
  hurt(t, dmg, u.team, u)
  if (d.cleave && !built) for (const v of W.ents) if (v !== t && !v.dead && v.k !== 'mount' && enemyOf(u.team, v) && dist(v, t) < d.cleave) hurt(v, dmg * 0.6, u.team, u)
  if (d.cleave) ev('spark', t.x, t.z)
}
function mend(u, d) {
  let best = null, low = 0.97
  for (const v of W.ents) if (v.team === u.team && v !== u && !v.dead && !v.down && v.hp > 0 && (v.k === 'hero' || isTroop(v.k)) && v.hp / v.max < low && dist(u, v) < 13) { low = v.hp / v.max; best = v }
  if (!best) return false
  best.hp = Math.min(best.max, best.hp + d.mend)
  u.cd = 1.8; u.atk++; u.dir = bearing(u, best)
  ev('mend', best.x, best.z, u.x, u.z)
  return true
}
function think(u, dt, idx) {
  const d = MOB[u.k]
  let foe = null, goal = null, tx = u.x, tz = u.z
  if (u.team < 3) {
    if (d.mend && u.cd <= 0 && mend(u, d)) return
    if (u.k === 'spirit') u.fly = 1
    const r = W.realms[u.team], h = heroOf(u.team), hill = HILLS[u.team], near = r.mode === 'follow' && !away(h)
    const follow = near && !h.down, raid = r.mode === 'raid'
    const c = near ? h : raid ? u : hill
    foe = nearestFoe(u, u.team, d.range > 5 ? 14 : 12)
    if (foe && dist(foe, c) > (follow ? 17 : raid ? 14 : WALL_R)) foe = null
    if (!foe) { const s = nearStruct(u, u.team, follow ? 14 : 18); if (s && (raid || follow && gapTo(h, s) < 16)) goal = s }
    if (!foe && !goal && raid && r.target >= 0) goal = castleOf(r.target)
    const row = Math.floor(idx / 5), a = idx * 2.4
    if (near) {
      const bx = Math.sin(h.dir), bz = Math.cos(h.dir), sx = (idx % 5 - 2) * 1.8, sb = h.down ? 1 : 3 + row * 1.8
      tx = h.x - bx * sb + bz * sx; tz = h.z - bz * sb - bx * sx
      if (dist(u, h) > 60 && h.ride) u.x = mix(u.x, h.x, 0.004), u.z = mix(u.z, h.z, 0.004)
    } else { tx = hill.x + Math.sin(a) * 14; tz = hill.z + Math.cos(a) * 14 }
  } else if (u.hx !== undefined) {
    foe = nearestFoe(u, 3, u.k === 'wolf' ? 11 : 13, u.k === 'wolf')
    if (foe && (Math.hypot(foe.x - u.hx, foe.z - u.hz) > (d.boss ? 22 : 30) || detour(u, foe))) foe = null
    if (!foe) { if (!(u.wait > 0)) { u.wait = rnd(3, 8); u.gx = u.hx + rnd(-8, 8); u.gz = u.hz + rnd(-8, 8) } u.wait -= dt; return walk(u, u.gx, u.gz, d.spd * 0.35, dt, 0.5) }
  } else if (u.lair) {
    foe = nearestFoe(u, 3, 26)
    if (!foe) { u.hp = Math.min(u.max, u.hp + 20 * dt); return walk(u, 0, 0, d.spd, dt, 1) }
  } else {
    foe = nearestFoe(u, u.team, d.boss ? 14 : 8, true)
    if (!foe) {
      u.tr ??= 0
      const r = W.realms[u.tr]
      if (!r.alive) { u.tr = W.realms.findIndex(o => o.alive); if (u.tr < 0) return; }
      goal = castleOf(u.tr)
      let bd = dist(u, goal) - goal.r
      if (u.team === 3) for (const p of W.realms[u.tr].plots) if (p.type && dist(u, p) - p.r < bd) { bd = dist(u, p) - p.r; goal = p }
    }
  }
  if (d.boss) bossTrick(u, foe, dt)
  let t = foe || goal
  if (!t) return march(u, { x: tx, z: tz }, d.spd * (u.team < 3 ? 1.2 : 1), dt, 0.4)
  if (!t.wall && !(d.range > 5 && gapTo(u, t) <= d.range)) {
    const v = detour(u, t)
    if (v && !v.wall) return walk(u, v.x, v.z, d.spd, dt, 0.1)
    if (v) t = v
  }
  if (gapTo(u, t) <= d.range) return strike(u, t, d)
  const p = edgeAt(u, t)
  walk(u, p.x, p.z, d.spd, dt)
}
function bossTrick(u, foe, dt) {
  u.trick = (u.trick ?? 6) - dt
  if (u.trick > 0 || !foe) return
  u.trick = u.k === 'faceless' ? 6 : 9
  const minion = u.k === 'queen' ? 'spider' : 'shade'
  if (u.k === 'lord') { boom(u.x, u.z, 7, 20, 3, { kind: 'quake', stun: 1 }); return }
  if (u.k === 'faceless' && Math.random() < 0.6) { for (let i = 0; i < 5; i++) { const a = u.dir + (i - 2) * 0.35; shoot(u, 3, i === 2 ? foe : { x: u.x + Math.sin(a) * 18, z: u.z + Math.cos(a) * 18 }, 20, 'dark', 3, { splash: 2.4 }) } return }
  if (W.ents.length > 230) return
  for (let i = 0; i < 3; i++) { const a = rnd(0, TAU); spawn(minion, 3, u.x + Math.sin(a) * 4, u.z + Math.cos(a) * 4, u.hx !== undefined ? { hx: u.hx, hz: u.hz } : u.lair ? { lair: 1 } : { tr: u.tr }); ev('puff', u.x + Math.sin(a) * 4, u.z + Math.cos(a) * 4, 1) }
}

function aiHero(r, h, dt) {
  if (!(h.work >= 0)) r.sel = 0
  const input = W.input[r.i], raid = r.mode === 'raid' && r.target >= 0, hill = HILLS[r.i], w = ITEM[weaponOf(r)]?.w || fists
  let foe = nearestFoe(h, r.i, w.shot ? 18 : 13)
  if (foe && !raid && dist(foe, hill) > 42) foe = null
  if (!foe && raid) { const s = nearStruct(h, r.i, 26); foe = s || castleOf(r.target) }
  if (foe) {
    h.work = -1; r.log = -1
    const range = w.shot ? w.range * 0.7 : w.range, v = foe.wall || gapTo(h, foe) <= range ? null : detour(h, foe)
    if (v?.wall) foe = v
    const p = v || edgeAt(h, foe)
    input.aim = bearing(h, edgeAt(h, foe))
    if (v && !v.wall) walk(h, p.x, p.z, ROLES[r.i].spd * 0.88, dt, 0.1)
    else if (gapTo(h, foe) > range) { const q = edgeAt(h, foe); walk(h, q.x, q.z, ROLES[r.i].spd * 0.88, dt) }
    else { heroAttack(h, r); if (r.spec <= 0 && gapTo(h, foe) < 11 && Math.random() < dt) special(r) }
    return
  }
  if (!isNight() && !raid && !r.vassal) {
    let n = W.nature[r.log]
    if (!n || n.hp <= 0) { n = pickNode(r); r.log = n ? n.id : -1 }
    if (n) {
      if (dist(h, n) > reachOf(n) - 0.2) return march(h, n, 4.6, dt)
      if (n.kind !== 'bush') r.sel = Math.max(0, axeAt(r))
      h.work = n.id
      return
    }
  }
  if (!(r.idle > 0)) { r.idle = rnd(4, 9); const p = front(r.i, rnd(14, 24), rnd(-12, 12)); r.gx = p.x; r.gz = p.z }
  r.idle -= dt
  march(h, { x: r.gx, z: r.gz }, 3.4, dt, 0.5)
}
function aiDuel(r, h, dt) {
  const foe = heroOf(W.duel.a === r.i ? W.duel.b : W.duel.a), input = W.input[r.i]
  r.sel = 0
  const w = ITEM[weaponOf(r)]?.w || fists, d = dist(h, foe), want = w.shot ? 11 : w.range * 0.85 + 0.4, chase = d > want + 1
  if ((r.sway = (r.sway || 0) - dt) <= 0) { r.sway = rnd(0.7, 1.6); r.side = Math.random() < 0.5 ? -1 : 1 }
  const aim = input.aim = bearing(h, foe), a = aim + (chase ? r.side * 0.35 : w.shot && d < 6 ? Math.PI + r.side * 0.5 : r.side * 1.4)
  if (!(h.stun > 0)) walk(h, h.x + Math.sin(a) * 3, h.z + Math.cos(a) * 3, ROLES[r.i].spd * (chase ? (foe.team === 1 ? 1.15 : 0.95) : 0.5), dt)
  h.dir = aim
  if (d <= (w.shot ? w.range : want + 0.6)) heroAttack(h, r)
  if (r.spec <= 0 && d < [4.6, 13, 6.2][r.i] && Math.random() < dt * 1.5) special(r)
}
function restore(r, p) { pay(r, ruinCost(p)); Object.assign(p, { type: p.was, lvl: p.wasLvl, max: 110 * p.wasLvl, hp: 110 * p.wasLvl, was: null, wasLvl: 0, cd: 0 }); structsOf(); ev('built', p.x, p.z) }
function raiseWall(r) {
  pay(r, wallCost(r))
  r.wall.lvl++
  for (const s of r.wall.seg) s.hp = s.max = WALLS[r.wall.lvl].hp
  for (let k = 0; k < WALL_N; k += 2) ev('built', r.wall.seg[k].x, r.wall.seg[k].z)
  tell(r.i, `Построено: ${WALLS[r.wall.lvl].names[r.i].toLowerCase()}`, 'good')
}
function mendWall(r) { pay(r, wallFix(r)); for (const s of r.wall.seg) { if (s.hp <= 0) ev('built', s.x, s.z); s.hp = s.max } }
function expand(r) { pay(r, LAND_COST[r.land]); r.land++; for (const p of r.plots.slice(openPlots(r) - 4, openPlots(r))) ev('built', p.x, p.z); tell(r.i, 'Земля твоя: открыто ещё 4 участка', 'good') }
function build(r, p, type) { pay(r, BUILD[type].cost); Object.assign(p, { type, lvl: 1, max: 110, hp: 110, cd: 0, was: null, wasLvl: 0 }); structsOf(); ev('built', p.x, p.z) }
function upgrade(r, p) { pay(r, upCost(p)); p.lvl++; p.max = p.hp = 110 * p.lvl; ev('built', p.x, p.z) }
function hire(r, k) {
  pay(r, TROOPS[k].cost)
  r.pop--; r.hired++
  r.lost.splice(Math.max(0, r.lost.indexOf(k)), 1)
  const p = front(r.i, 13.5, rnd(-3, 3)), hp = MOB[k].hp * (r.i === 0 ? 1.25 : 1)
  spawn(k, r.i, p.x, p.z, { hp, max: hp })
}
const mayHire = (r, k) => ROSTER[r.i].includes(k) && TROOPS[k].lvl <= r.clvl && r.pop > 2 && armyUse(r) + TROOPS[k].size <= armyCap(r)
function refill(r, dt) {
  if (!r.auto || !r.lost.length || r.calm < 4 || (r.wait = (r.wait || 0) - dt) > 0) return
  r.wait = 0.9
  const base = ROSTER[r.i].slice(0, 2), k = r.auto === 'same' ? r.lost[0] : r.auto === 'mix' ? base[(r.got || 0) % 2] : r.auto
  const done = () => { if (r.got) tell(r.i, `Автопокупка: новых бойцов ${r.got}`, 'good'); r.got = 0; r.nag = 0 }
  if (armyUse(r) + TROOPS[k].size > armyCap(r)) { r.lost = []; return done() }
  if (mayHire(r, k) && canPay(r, TROOPS[k].cost)) { hire(r, k); r.got = (r.got || 0) + 1; if (!r.lost.length) done(); return }
  if (!r.nag) { r.nag = 1; tell(r.i, r.pop <= 2 ? 'Автопокупка ждёт: мало жителей' : 'Автопокупка ждёт: не хватает припасов') }
}
const PLAN = ['farm', 'house', 'lumber', 'barracks', 'quarry', 'tower', 'house', 'market', 'farm', 'barracks', 'tower', 'house', 'market', 'barracks', 'tower', 'farm', 'house', 'tower', 'market', 'farm', 'tower', 'house']
function aiBrain(r) {
  const age = W.day * 1.5 * HARD[W.hard].ai
  r.food = Math.max(r.food, 15); r.mood = Math.max(r.mood, 55)
  if (season() === 3) r.wood = Math.max(r.wood, 5)
  const plan = PLAN.slice(0, openPlots(r)), ruin = r.plots.find(p => p.was), spot = r.plots.slice(0, openPlots(r)).find(p => !p.type && !p.was), need = plan.find(t => plan.filter(x => x === t).length > r.plots.filter(p => p.type === t).length)
  const wallDue = Math.min(3, Math.floor((age + 5) / 8))
  if (r.wall.lvl && !(r.scare > 0) && wallMissing(r) > 0.04 && canPay(r, wallFix(r))) mendWall(r)
  if (ruin) { if (canPay(r, ruinCost(ruin))) restore(r, ruin) }
  else if (spot && need) { if (canPay(r, BUILD[need].cost)) build(r, spot, need) }
  else if (r.wall.lvl < wallDue) { if (canPay(r, wallCost(r))) raiseWall(r) }
  else if (r.clvl < 3 && age >= r.clvl * 9) { if (canPay(r, castleCost(r))) castleUp(r) }
  else if (r.land < 2 && age >= 12 + r.land * 9) { if (canPay(r, LAND_COST[r.land])) expand(r) }
  else { const p = r.plots.find(p => p.type && p.lvl < Math.min(3, 1 + Math.floor(age / 8)) && canPay(r, upCost(p))); if (p) upgrade(r, p) }
  const list = ROSTER[r.i].filter(k => TROOPS[k].lvl <= r.clvl), k = list[r.hired % list.length]
  if (armyUse(r) < Math.min(20, 2 + Math.floor(age * 0.42)) && r.pop > 6 && mayHire(r, k) && canPay(r, TROOPS[k].cost)) hire(r, k)
  if (r.hp < CASTLE_HP[r.clvl] - 60 && r.stone >= 20 && !(r.scare > 0)) { r.stone -= 20; r.hp += 12 }
  r.gold = Math.min(r.gold, 500); r.wood = Math.min(r.wood, 400); r.stone = Math.min(r.stone, 400); r.food = Math.min(r.food, 400)
  if (r.mode === 'raid' && (r.target < 0 || !W.realms[r.target].alive || !W.war[r.i][r.target] || r.armyN < 2 || heroOf(r.i).down || heroOf(r.i).hp < heroOf(r.i).max * 0.3 || isNight())) { tell(r.target, `${ROLES[r.i].short} отступает`, 'good'); r.mode = 'guard'; r.target = -1 }
  if (r.mode === 'follow') r.mode = 'guard'
  const tier = age > 16 ? 2 : age > 8 ? 1 : 0
  r.inv[0] = { i: [['sword', 'steel', 'dawn'], ['staff', 'fire', 'frost'], ['maul', 'ironmaul', 'breaker']][r.i][tier], n: 1 }
}
function castleUp(r) { pay(r, castleCost(r)); r.clvl++; r.hp = CASTLE_HP[r.clvl]; ev('built', HILLS[r.i].x, HILLS[r.i].z); tell(r.i, `Замок улучшен до уровня ${r.clvl}`, 'good') }
function aiMorning(r) {
  if (r.vassal) return
  for (const o of W.realms) {
    if (o === r || o.ctl !== 'human' || !o.alive || W.ally[r.i][o.i]) continue
    const rel = W.rel[r.i][o.i] = W.rel[o.i][r.i] = clamp(W.rel[r.i][o.i] - 2, -100, 100)
    if (!W.war[r.i][o.i] && rel >= 10) continue
    if (--r.raidIn === 1) tell(o.i, `Лазутчики доносят: ${ROLES[r.i].short} выступит завтра`, 'bad')
    if (r.raidIn > 0 || r.armyN < 3 || W.day < HARD[W.hard].raid || W.realms.some(q => q !== r && q.ctl === 'ai' && q.raidAt === o.i)) continue
    r.raidIn = W.hard ? 4 : 6
    r.raidAt = o.i
  }
}

function realmTick(r, dt) {
  if (!r.alive) return
  const k = rates(r)
  for (const j of RES) r[j] = Math.max(0, r[j] + k[j] * dt)
  r.alarm -= dt; r.scare = Math.max(0, (r.scare || 0) - dt)
  r.mood = clamp(r.mood + clamp(moodTarget(r) - r.mood, -0.4 * dt, 0.32 * dt), 0, 100)
  const h = HILLS[r.i]
  if (W.tick % 15 === r.i) { 
    const f = nearestFoe(h, r.i, 54), me = heroOf(r.i), g = away(me) ? null : nearestFoe(me, r.i, 24, true), near = f && f.k !== 'wolf'
    r.armyN = army(r).length
    if (near && dist(f, h) < 40) r.scare = 5
    if (near || (g && g.k !== 'wolf')) r.calm = 0
    r.alert = near ? 1 : 0
  }
  r.calm = (r.calm || 0) + dt
  const guns = [[{ x: h.x, z: h.z }, 6 + r.clvl * 3, 24, 9, r], ...r.plots.filter(p => p.type === 'tower').map(p => [p, (6 + p.lvl * 4) * (r.i === 1 ? 1.33 : 1), 19, 7, p])]
  for (const [s, dmg, range, y, o] of guns) {
    o.cd -= dt
    if (o.cd > 0) continue
    o.cd = 0.4
    const f = nearestFoe(s, r.i, range)
    if (f) { o.cd = 1.1; shoot(s, r.i, f, r.ctl === 'ai' && f.team < 3 ? dmg * 0.45 * HARD[W.hard].ai : dmg, r.i === 1 ? 'bolt' : r.i === 2 ? 'rock' : 'arrow', y) }
  }
  if (r.alert && WALLS[r.wall.lvl]?.gun) for (const s of r.wall.seg) {
    if (s.hp <= 0 || (s.cd -= dt) > 0) continue
    s.cd = 0.5
    const f = nearestFoe(s, r.i, 15)
    if (f) { s.cd = 1.5; shoot(s, r.i, f, WALLS[r.wall.lvl].gun * (r.ctl === 'ai' && f.team < 3 ? 0.45 * HARD[W.hard].ai : 1), r.i === 1 ? 'bolt' : r.i === 2 ? 'rock' : 'arrow', 5) }
  }
  if (r.ctl === 'ai') { if ((r.brain -= dt) <= 0) { r.brain = 1.5; aiBrain(r) } return }
  refill(r, dt)
  if (r.food <= 0) { r.starve += dt; if (r.starve > 22) { r.starve = 0; r.pop--; tell(r.i, 'Еды нет: житель ушёл', 'bad') } } else r.starve = 0
  if (season() === 3 && r.wood <= 0) { r.freeze += dt; if (r.freeze > 25) { r.freeze = 0; r.pop--; tell(r.i, 'Нечем топить: житель ушёл', 'bad') } } else r.freeze = 0
  if (r.mood < 26) {
    r.riot -= dt
    if (r.riot <= 0) {
      r.riot = 55
      const n = clamp(Math.round(r.pop * 0.35), 2, 8)
      r.pop -= Math.min(r.pop - 1, Math.ceil(n / 2))
      for (let j = 0; j < n; j++) { const a = rnd(0, TAU); spawn('rebel', 4, h.x + Math.sin(a) * 26, h.z + Math.cos(a) * 26, { tr: r.i }) }
      tell(r.i, 'Бунт! Снизь налоги, накорми народ или устрой пир', 'bad'); ev('sfx', r.i, 0, 0, 'horn')
    }
  }
  if (r.pop <= 0 || r.mood <= 0) { tell(r.i, r.pop <= 0 ? 'Последний житель ушёл' : 'Народ выбрал другого правителя', 'bad'); return loseRealm(r, 3) }
  const c = CHAPTERS[r.chapter]
  if (c.done(r)) { ev('chapter', r.i, r.chapter); r.chapter++ }
}
function dusk() {
  tell(-1, `Ночь ${W.day}. Тени идут к замкам`, 'bad')
  ev('sfx', -1, 0, 0, 'horn')
  W.waves = W.realms.filter(r => r.alive).map(r => ({ r: r.i, left: Math.min(14, Math.round((1.4 + W.day * 0.65) * (r.ctl === 'ai' ? 0.6 : HARD[W.hard].mob))), cd: rnd(0, 2), a: rnd(0, TAU) }))
  if (W.day % 5) return
  const list = W.realms.filter(r => r.alive && r.ctl === 'human'), r = list[Math.floor(Math.random() * list.length)]
  if (!r) return
  const k = W.day % 10 ? 'queen' : 'lord', p = front(r.i, 74), hp = MOB[k].hp * (0.8 + W.day * 0.05) * HARD[W.hard].mob
  spawn(k, 3, p.x, p.z, { tr: r.i, hp, max: hp })
  tell(-1, `${MOB[k].name} идёт к замку: ${title(r)}`, 'bad'); ev('sfx', -1, 0, 0, 'boss')
}
function morning() {
  W.day++; W.t = 0; W.waves = []
  const s = season()
  for (const u of W.ents) if (u.team === 3 && u.hx === undefined && !u.lair && !MOB[u.k].boss) { u.dead = true; ev('puff', u.x, u.z, 1) }
  if ((W.day - 1) % 2 === 0) tell(-1, ['Пришла весна', 'Пришло лето', 'Осень: урожай больше обычного', 'Зима! Поля пусты, дрова уходят на обогрев'][s], s === 3 ? 'bad' : 'good')
  for (const r of W.realms) if (r.alive) {
    if (r.food > 0 && r.mood > 40) { const n = clamp(popCap(r) - r.pop, 0, r.mood > 75 ? 6 : 5); r.pop += n; if (n && r.ctl === 'human') tell(r.i, `День ${W.day}. Новых жителей: ${n}`) }
    if (r.ctl === 'ai') aiMorning(r)
  }
  for (const n of W.nature) if (n.hp <= 0 && (n.kind === 'bush' ? s !== 3 : Math.random() < 0.4)) { n.hp = n.max; ev('nat', n.id, n.hp) }
  for (const f of W.forage) if (!f.on && (f.k === 'chest' ? W.day % 3 === 0 : inCave(f) ? W.day % 2 === 0 : s !== 3 || f.k === 'iron')) { f.on = 1; ev('for', f.id, 1) }
  for (const r of W.realms) if (r.alive && W.mounts[r.i].dead) { const p = front(r.i, 15, 7); W.mounts[r.i] = spawn('mount', r.i, p.x, p.z, { sub: r.i }) }
  while (W.ents.filter(u => u.k === 'wolf' && !u.dead).length < 9) { const n = W.ents.length; spawnWolf(); if (W.ents.length === n) break }
  ev('sfx', -1, 0, 0, 'dawn'); ev('morning')
}
function fillCave() {
  const inside = W.heroes.some((h, i) => W.realms[i].alive && inCave(h))
  if (!inside || W.cave === W.day) return
  W.cave = W.day
  const n = W.ents.filter(u => u.team === 3 && inCave(u) && !u.dead)
  const put = (k, room, c) => { const [cx, cz, r] = ROOMS[room]; for (let i = 0; i < c; i++) { const a = rnd(0, TAU), x = CAVE.x + cx + Math.sin(a) * r * 0.5, z = CAVE.z + cz + Math.cos(a) * r * 0.5; spawn(k, 3, x, z, { hx: x, hz: z }) } }
  if (n.filter(u => u.k === 'spider').length < 4) { put('spider', 1, 2); put('spider', 2, 4); put('spider', 5, 2) }
  if (n.filter(u => u.k === 'shade').length < 2) { put('shade', 3, 3); put('shade', 6, 2) }
  if (!n.some(u => u.k === 'brute')) { put('brute', 5, 1); put('brute', 6, 1) }
  if (!n.some(u => u.k === 'warden') && (!W.warden || W.day - W.warden >= 4)) { W.warden = W.day; put('warden', 4, 1) }
}

function stepWorld(dt) {
  if (W.over) return
  W.tick++
  const t0 = W.t
  W.t += dt / DAY
  if (t0 <= NIGHT && W.t > NIGHT) dusk()
  if (t0 < 0.14 && W.t >= 0.14) for (const r of W.realms) if (r.raidAt >= 0) {
    const o = W.realms[r.raidAt]
    r.raidAt = -1
    if (!r.alive || !o.alive || W.ally[r.i][o.i] || r.armyN < 3) continue
    setWar(r.i, o.i, true); r.mode = 'raid'; r.target = o.i
    tell(o.i, `${ROLES[r.i].name} выступает в поход на тебя`, 'bad'); ev('sfx', o.i, 0, 0, 'horn')
  }
  if (W.t >= 1) morning()
  for (const r of W.realms) { realmTick(r, dt); if (W.over) return }
  for (const w of W.waves) if (w.left > 0 && (w.cd -= dt) <= 0) {
    w.cd = Math.max(0.5, DAY * (1 - NIGHT) * 0.5 / Math.max(6, w.left)); w.left--
    const a = w.a + rnd(-0.5, 0.5) + (W.day > 4 && w.left % 2 ? Math.PI : 0), h = HILLS[w.r]
    spawn(W.day > 3 && w.left % 6 === 0 ? 'brute' : W.day > 1 && w.left % 4 === 1 ? 'spider' : 'shade', 3, h.x + Math.sin(a) * 60, h.z + Math.cos(a) * 60, { tr: w.r })
  }
  if (W.tick % 20 === 0) fillCave()
  for (const u of W.ents) {
    u.cd -= dt
    if (u.slow > 0) u.slow -= dt
    if (u.stun > 0) u.stun -= dt
    if (u.burn > 0) { u.burn -= dt; if (W.tick % 15 === 0 && !u.dead) hurt(u, 2.5, u.burnBy ?? 3) }
    if (W.over) return
  }
  for (const r of W.realms) { stepHero(r, dt); if (r.alive) { stepWorkers(r, dt); stepMount(W.mounts[r.i], dt) } if (W.over) return }
  stepDuel(dt)
  const idx = [0, 0, 0], movers = []
  for (const u of [...W.ents]) {
    if (u.dead || u.hp <= 0) continue
    if (u.k !== 'hero' && u.k !== 'mount' && u.k !== 'worker') { think(u, dt, u.team < 3 ? idx[u.team]++ : 0); if (W.over) return; if (!u.dead) resolve(u) }
    if (u.k !== 'mount' && !u.hid) movers.push(u)
  }
  spread(movers)
  for (const s of W.shots) { s.t += dt / s.d; if (s.t >= 1) { s.gone = 1; land(s); if (W.over) return } }
  for (const d of W.drops) if ((d.t -= dt) < 0) d.gone = 1
  W.shots = W.shots.filter(s => !s.gone); W.drops = W.drops.filter(d => !d.gone); W.ents = W.ents.filter(u => !u.dead)
}
function spread(list) {
  const m = new Map()
  for (const a of list) { const k = Math.floor(a.x / 2) * 4096 + Math.floor(a.z / 2); let c = m.get(k); if (!c) m.set(k, c = []); c.push(a) }
  for (const a of list) {
    const gx = Math.floor(a.x / 2), gz = Math.floor(a.z / 2)
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const b of m.get((gx + i) * 4096 + gz + j) || []) {
      if (b.id <= a.id) continue
      const dx = b.x - a.x, dz = b.z - a.z, d2 = dx * dx + dz * dz, w = 0.45 * (wide(a) + wide(b)) + 0.55
      if (d2 > w * w || d2 < 1e-6) continue
      const d = Math.sqrt(d2), p = (w - d) / 2
      if (a.k !== 'hero') { a.x -= dx / d * p; a.z -= dz / d * p }
      if (b.k !== 'hero') { b.x += dx / d * p; b.z += dz / d * p }
    }
  }
}

function duelBar(r, o) {
  if (W.duel) return 'Арена занята, подожди'
  if (r.duelDay === W.day) return 'Одна дуэль в день, приходи завтра'
  if (o.duelDay === W.day) return 'Соперник сегодня уже бился'
  if (W.t > NIGHT - 0.12) return 'К ночи врата закрыты, приходи утром'
  if (heroOf(o.i).down || heroOf(r.i).down) return 'Один из вас без сил'
  return ''
}
function startDuel(a, b) {
  W.duel = { a, b, wait: DUEL.wait, left: DUEL.time, back: [a, b].map(i => ({ x: heroOf(i).x, z: heroOf(i).z })) }
  for (const i of [a, b]) {
    const h = heroOf(i), s = i === a ? -1 : 1
    if (h.ride) dismount(h)
    W.realms[i].duelDay = W.day
    W.dare[i] = [false, false, false]
    Object.assign(h, { x: VAL.x + s * 10, z: VAL.z, dir: -s * Math.PI / 2, hp: h.max, work: -1, cutT: 0, burn: 0, slow: 0, stun: 0 })
  }
  tell(-1, `Дуэль в Вальхалле: ${title(W.realms[a])} и ${title(W.realms[b])}`)
  ev('sfx', -1, 0, 0, 'horn'); ev('duel', a, b)
}
function endDuel(loser) {
  const q = W.duel, win = loser === q.a ? q.b : q.a, R = W.realms[win], L = W.realms[loser], gold = Math.min(DUEL.gold, Math.floor(L.gold)), grow = R.valor < DUEL.valor
  W.duel = null
  L.gold -= gold; R.gold += gold
  if (grow) R.valor++
  const w = heroOf(win), l = heroOf(loser), home = front(loser, 16), back = q.back[win === q.a ? 0 : 1]
  for (const h of [w, l]) Object.assign(h, { burn: 0, slow: 0, stun: 0, dir: HILLS[h.team].face })
  Object.assign(w, back, { hp: Math.max(w.hp, w.max * 0.6) }); Object.assign(l, home, { hp: l.max * 0.5 })
  if (R.ctl === 'ai' || L.ctl === 'ai') W.rel[win][loser] = W.rel[loser][win] = clamp(W.rel[win][loser] + 8, -100, 100)
  tell(-1, `${title(R)} побеждает в дуэли. Соперник: ${title(L)}`, 'good')
  if (R.ctl === 'human') tell(win, `Золото +${gold}${grow ? `, здоровье +${DUEL.hp} навсегда` : ''}`, 'good')
  if (L.ctl === 'human') tell(loser, `Проигрыш стоил ${gold} золота. Ты снова у своего замка`, 'bad')
  ev('sfx', -1, 0, 0, 'win'); ev('duelend', win, loser)
}
function stepDuel(dt) {
  const q = W.duel
  if (!q) return
  const gone = [q.a, q.b].find(i => !W.realms[i].alive)
  if (gone !== undefined) return endDuel(gone)
  if (q.wait > 0) { if ((q.wait -= dt) <= 0) ev('sfx', -1, 0, 0, 'horn'); return }
  const [h, g] = [heroOf(q.a), heroOf(q.b)]
  if ((q.left -= dt) <= 0) endDuel(h.hp / h.max < g.hp / g.max ? q.a : q.b)
}
function openChest(r, f) {
  const t = LOOT[f.tier], gold = Math.round(rnd(...t.gold)), list = [...t.list]
  f.on = 0; r.gold += gold; r.looted = (r.looted || 0) + 1
  ev('for', f.id, 0); ev('float', r.i, f.x, f.z, '+' + gold, 'gold'); ev('sfx', r.i, 0, 0, 'win'); ev('chest', f.x, f.z, f.tier)
  const found = []
  for (let i = 0; i < t.picks; i++) {
    let [id, n] = list.splice(Math.floor(Math.random() * list.length), 1)[0]
    if (id === 'relic') { id = RELIC[r.i][W.day > 9 ? 1 : 0]; if ([...r.inv, ...r.chest].some(c => c?.i === id)) { id = 'heart'; n = 1 } }
    dropAt(id, n, f.x + Math.sin(f.r) * 1.6, f.z + Math.cos(f.r) * 1.6)
    found.push(n > 1 ? `${ITEM[id].name} ${n}` : ITEM[id].name)
  }
  tell(r.i, `${t.name}: золото ${gold}, ${found.join(', ').toLowerCase()}`, 'good')
}
const atHome = r => { const h = heroOf(r.i); return zoneOf(h) === 2 || dist(h, HILLS[r.i]) <= WALL_R }

const CMD = {
  build(r, k, type) { const p = r.plots[k]; if (p && k < openPlots(r) && !p.type && !p.was && Object.hasOwn(BUILD, type) && canPay(r, BUILD[type].cost)) build(r, p, type) },
  up(r, k) { const p = r.plots[k]; if (p?.type && p.lvl < 3 && canPay(r, upCost(p))) upgrade(r, p) },
  fix(r, k) { const p = r.plots[k], c = p?.type && { wood: Math.ceil((p.max - p.hp) / 7) }; if (c && canPay(r, c)) { pay(r, c); p.hp = p.max; ev('built', p.x, p.z) } },
  raze(r, k) { const p = r.plots[k]; if (p?.type) { toRuin(p); ev('puff', p.x, p.z, 2) } },
  restore(r, k) { const p = r.plots[k]; if (p?.was && canPay(r, ruinCost(p))) restore(r, p) },
  clear(r, k) { const p = r.plots[k]; if (p?.was) { p.was = null; p.wasLvl = 0; structsOf(); ev('puff', p.x, p.z, 2) } },
  land(r) { if (r.land < LAND_COST.length && canPay(r, LAND_COST[r.land])) expand(r) },
  wall(r) { if (wallCost(r) && canPay(r, wallCost(r))) raiseWall(r) },
  wallfix(r) { if (r.wall.lvl && wallMissing(r) > 0 && canPay(r, wallFix(r))) mendWall(r) },
  auto(r, v) { if (['', 'same', 'mix', ...ROSTER[r.i]].includes(v)) { r.auto = v; r.nag = 0; r.wait = 0 } },
  enter(r) {
    const h = heroOf(r.i)
    if (h.down) return
    if (zoneOf(h) === 2) { const p = front(r.i, 13.6); Object.assign(h, { x: p.x, z: p.z, dir: HILLS[r.i].face }) }
    else {
      if (away(h) || dist(h, HILLS[r.i]) > CASTLE_R + 6) return
      if (nearestFoe(h, r.i, 9)) return tell(r.i, 'Сначала отбейся от врагов', 'bad')
      if (h.ride) dismount(h)
      Object.assign(h, { x: HALL(r.i).x, z: 12.4, dir: Math.PI, work: -1 })
    }
    ev('sfx', r.i, 0, 0, 'cave'); ev('door', r.i, zoneOf(h) === 2 ? 1 : 0)
  },
  duel(r, j) {
    const o = W.realms[j]
    if (!o || o === r || !o.alive) return
    const bar = duelBar(r, o)
    if (bar) return tell(r.i, bar, 'bad')
    if (o.ctl === 'ai' || W.dare[j][r.i]) return startDuel(r.i, j)
    W.dare[r.i][j] = true
    tell(j, `${title(r)} вызывает тебя на дуэль в Вальхаллу. Ответь в окне «Соседи»`); tell(r.i, 'Вызов отправлен, ждём ответа')
  },
  tax(r, v) { if ([0, 1, 2].includes(v)) r.tax = v },
  hire(r, k) { if (mayHire(r, k) && canPay(r, TROOPS[k].cost)) hire(r, k) },
  feast(r) { const c = { food: 30, gold: 15 }; if (canPay(r, c) && r.mood < 100) { pay(r, c); r.mood = Math.min(100, r.mood + 20) } },
  castle(r) { if (r.clvl < 3 && canPay(r, castleCost(r))) castleUp(r) },
  repair(r) { const c = { stone: 20 }; if (r.hp < CASTLE_HP[r.clvl] && canPay(r, c)) { pay(r, c); r.hp = Math.min(CASTLE_HP[r.clvl], r.hp + 150) } },
  work(r, id) {
    const n = W.nature[id], h = heroOf(r.i)
    if (!n || n.hp <= 0 || h.down || away(h) || dist(h, n) > reachOf(n) + 1.5) return
    if (n.kind !== 'bush') { const k = axeAt(r); if (k < 0) return tell(r.i, 'Нужен топор: сделай его в мастерской', 'bad'); if (r.sel !== k) h.hand = r.sel; r.sel = k }
    if (h.ride) dismount(h)
    h.work = id; h.grace = 0.5; h.back = 0
  },
  mode(r) { r.mode = r.mode === 'follow' ? 'guard' : 'follow' },
  craft(r, id) {
    const c = RECIPES.find(x => x[0] === id)?.[1]
    if (!c || !canPay(r, c) || !atHome(r) || (ITEM[id].role !== undefined && ITEM[id].role !== r.i)) return
    const trial = structuredClone(r.inv), fake = { ...r, inv: trial }
    pay(fake, c)
    if (giveItem(trial, id, 1)) return tell(r.i, 'Нет места: освободи ячейку', 'bad')
    pay(r, c); giveItem(r.inv, id, 1); r.crafted++
    ev('sfx', r.i, 0, 0, 'build'); tell(r.i, `Готово: ${ITEM[id].name}`, 'good')
  },
  sel(r, i) { if (i >= 0 && i < 6) { r.sel = i; heroOf(r.i).work = -1; heroOf(r.i).back = 0 } },
  use(r, i) {
    const c = r.inv[i], h = heroOf(r.i)
    if (!c || h.down) return
    if (ITEM[c.i].w) { r.sel = i; return }
    if (c.i === 'potion') { if (h.hp >= h.max) return; h.hp = Math.min(h.max, h.hp + 70); takeItem(r, 'potion', 1); ev('heal', h.x, h.z); ev('sfx', r.i, 0, 0, 'dawn') }
    if (c.i === 'bomb') { takeItem(r, 'bomb', 1); const a = W.input[r.i].aim; shoot(h, r.i, { x: h.x + Math.sin(a) * 11, z: h.z + Math.cos(a) * 11 }, 60, 'bomb', 1.8, { splash: 5, crush: 2 }) }
  },
  stash(r, i) { const c = r.inv[i]; if (!c || !atHome(r)) return; c.n = giveItem(r.chest, c.i, c.n); if (!c.n) r.inv[i] = null },
  fetch(r, i) { const c = r.chest[i]; if (!c || !atHome(r)) return; c.n = giveItem(r.inv, c.i, c.n); if (!c.n) r.chest[i] = null },
  toss(r, i) { const c = r.inv[i], h = heroOf(r.i); if (!c) return; r.inv[i] = null; dropAt(c.i, c.n, h.x + Math.sin(h.dir) * 4, h.z + Math.cos(h.dir) * 4) },
  swap(r, a, b) { if (a >= 0 && b >= 0 && a < 6 && b < 6) [r.inv[a], r.inv[b]] = [r.inv[b], r.inv[a]] },
  gather(r, id) {
    const f = W.forage[id], h = heroOf(r.i)
    if (!f?.on || dist(f, h) > 4.5 || h.down) return
    if (f.k === 'chest') { h.atk++; return openChest(r, f) }
    const d = FORAGE[f.k], rest = giveItem(r.inv, d.item, d.n)
    if (rest === d.n) return tell(r.i, 'Инвентарь полон: убери лишнее в сундук', 'bad')
    f.on = 0; h.atk++
    if (d.item === 'crystal') r.crystals += d.n
    ev('for', f.id, 0); ev('float', r.i, f.x, f.z, `${ITEM[d.item].name} +${d.n - rest}`, 'item'); ev('sfx', r.i, 0, 0, 'pick')
  },
  ride(r) {
    const h = heroOf(r.i), m = W.mounts[r.i]
    if (h.down) return
    if (h.ride) return dismount(h)
    if (away(h)) return tell(r.i, inCave(h) ? 'В пещеру зверь не пойдёт' : 'Сюда зверю нельзя')
    if (m.dead) return tell(r.i, 'Зверь ранен, вернётся утром', 'bad')
    if (dist(m, h) < 4.2) { h.ride = 1; m.rider = 1; m.call = 0 } else { m.call = 1; ev('sfx', r.i, 0, 0, 'whistle'); tell(r.i, `${ROLES[r.i].mountName} бежит к тебе`) }
  },
  cave(r) {
    const h = heroOf(r.i)
    if (inCave(h)) { if (Math.hypot(h.x - CAVE.x, h.z - CAVE.z) < 7) { h.x = CAVE_IN.x - 3; h.z = CAVE_IN.z - 3.4; ev('sfx', r.i, 0, 0, 'cave') } }
    else if (!away(h) && dist(h, CAVE_IN) < 7) { if (h.ride) dismount(h); h.x = CAVE.x + 3; h.z = CAVE.z + 1; h.dir = 1.4; ev('sfx', r.i, 0, 0, 'cave') }
  },
  revive(r, o) { const h = heroOf(o); if (h?.down && dist(h, heroOf(r.i)) < 4.5) { rise(h); W.rel[r.i][o] = W.rel[o][r.i] = clamp(W.rel[o][r.i] + 25, -100, 100); tell(o, `${title(r)} поднимает тебя на ноги`, 'good') } },
  special(r) { special(r) },
  ping(r, x, z) { const t = [r.i]; for (const o of W.realms) if (o !== r && W.ally[r.i][o.i]) t.push(o.i); ev('ping', t, x, z, r.i) },
  dip(r, j, act, a, b) {
    const o = W.realms[j]
    if (!o || o === r || !o.alive) return
    const R = W.rel, rel = R[r.i][j], add = d => { R[r.i][j] = R[j][r.i] = clamp(R[r.i][j] + d, -100, 100) }, ai = o.ctl === 'ai'
    if (act === 'send' && RES.includes(a)) { const n = Math.min(Math.floor(b), Math.floor(r[a])); if (!(n >= 1)) return; r[a] -= n; o[a] += n; tell(j, `${title(r)} присылает: ${RNAME[a].toLowerCase()} ${n}`, 'good'); return }
    if (act === 'war') { if (W.war[r.i][j]) return; if (!ai && W.day < 3) return tell(r.i, 'Между игроками перемирие до третьего дня'); setWar(r.i, j, true); R[r.i][j] = R[j][r.i] = -60; tell(-1, `${title(r)} объявляет войну: ${title(o)}`, 'bad'); ev('sfx', -1, 0, 0, 'horn'); return }
    if (!ai) {
      if (act !== 'peace' && act !== 'ally') return
      if (W.ask[j][r.i] === act) { if (act === 'peace') setWar(r.i, j, false); else { setWar(r.i, j, false); W.ally[r.i][j] = W.ally[j][r.i] = true } W.ask[j][r.i] = W.ask[r.i][j] = false; tell(-1, `${title(r)} и ${title(o)}: ${act === 'peace' ? 'мир' : 'союз'}`, 'good') }
      else { W.ask[r.i][j] = act; tell(j, `${title(r)} предлагает ${act === 'peace' ? 'мир' : 'союз'}. Ответь в окне «Соседи»`, 'good') }
      return
    }
    const buy = c => canPay(r, c) && (pay(r, c), true)
    if (act === 'peace' && W.war[r.i][j] && buy({ gold: 60 })) { setWar(r.i, j, false); R[r.i][j] = R[j][r.i] = Math.max(18, rel); if (o.target === r.i) { o.mode = 'guard'; o.target = -1 } }
    if (act === 'gift' && !W.war[r.i][j] && rel < 100 && buy({ gold: giftCost(r, j) })) { r.gifts[j]++; add(18) }
    if (act === 'ally' && rel >= 60 && !W.war[r.i][j] && buy({ gold: 50 })) { W.ally[r.i][j] = W.ally[j][r.i] = true }
    if (act === 'oath' && W.ally[r.i][j] && rel >= 90 && r.clvl >= 3 && o.shards && buy({ gold: 200 })) { r.shards += o.shards; o.shards = 0; o.vassal = true; o.lord = r.i; tell(-1, `${title(o)} приносит присягу: ${title(r)}. Осколков: ${r.shards} из 3`, 'good'); ev('sfx', -1, 0, 0, 'win'); checkShards() }
    if (act === 'trade' && !W.war[r.i][j] && rel >= 0) { const d = DEALS[a]; if (d && buy(d[1])) { r[d[2]] += d[3]; add(1) } }
  }
}
const giftCost = (r, j) => 25 + r.gifts[j] * 12
const DEALS = [['Продать 20 дерева', { wood: 20 }, 'gold', 12], ['Продать 20 еды', { food: 20 }, 'gold', 14], ['Купить 20 дерева', { gold: 16 }, 'wood', 20], ['Купить 20 еды', { gold: 18 }, 'food', 20], ['Купить 15 камня', { gold: 18 }, 'stone', 15]]
function command(i, name, args) { const r = W.realms[i]; if (r?.alive && !W.over && Object.hasOwn(CMD, name)) CMD[name](r, ...args) }

function saveWorld() {
  return { v: 3, seed: W.seed, day: W.day, t: W.t, hard: W.hard, me: W.realms.findIndex(r => r.ctl === 'human'), rel: W.rel, war: W.war, ally: W.ally, final: W.final, realms: W.realms.map(r => ({ ...r, plots: r.plots.map(p => ({ type: p.type, lvl: p.lvl, hp: p.hp, max: p.max, was: p.was, wasLvl: p.wasLvl })), army: army(r).map(u => u.k) })), dead: W.nature.filter(n => n.hp <= 0).map(n => n.id), off: W.forage.filter(f => !f.on).map(f => f.id) }
}
function loadWorld(d) {
  newWorld({ seed: d.seed, humans: [d.me], hard: d.hard, solo: true })
  Object.assign(W, { day: d.day, t: d.t || 0, rel: d.rel, war: d.war, ally: d.ally })
  d.realms.forEach((s, i) => {
    const r = W.realms[i], { plots, army: list, ...rest } = s
    Object.assign(r, rest, { mode: rest.ctl === 'ai' ? 'guard' : rest.mode, target: -1 })
    plots.forEach((p, k) => Object.assign(r.plots[k], p))
    if (!r.alive) { for (const u of W.ents) if (u.team === i) u.dead = true; return }
    for (const k of list) if (isTroop(k)) { const p = front(i, rnd(13, 18), rnd(-5, 5)), hp = MOB[k].hp * (i === 0 ? 1.25 : 1); spawn(k, i, p.x, p.z, { hp, max: hp }) }
  })
  for (const id of d.dead) if (W.nature[id]) W.nature[id].hp = 0
  for (const id of d.off || []) if (W.forage[id]) W.forage[id].on = 0
  for (const r of W.realms) if (axeAt(r) < 0 && !r.chest.some(c => c?.i === 'axe') && giveItem(r.inv, 'axe', 1)) giveItem(r.chest, 'axe', 1)
  structsOf()
  if (d.final) checkShards()
}
