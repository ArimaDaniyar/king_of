let W = null
const season = () => Math.floor((W.day - 1) / 2) % 4
const isNight = () => W.t > NIGHT
const daysToWinter = () => season() === 3 ? 0 : 6 - (W.day - 1) % 8
const has = (r, t) => r.plots.some(p => p.type === t)
const sumLvl = (r, t) => r.plots.reduce((s, p) => s + (p.type === t ? p.lvl : 0), 0)
const popCap = r => 4 + r.clvl * 4 + sumLvl(r, 'house') * 4 + (r.i === 0 ? 3 : 0)
const armyCap = r => sumLvl(r, 'barracks') * 5
const army = r => W.ents.filter(u => u.team === r.i && (u.k === 'soldier' || u.k === 'archer') && !u.dead)
const workNeed = r => r.plots.reduce((s, p) => s + (p.type ? BUILD[p.type].work : 0), 0)
const freeHands = r => Math.max(0, r.pop - workNeed(r))
const matCount = (r, id) => r.inv.reduce((s, c) => s + (c && c.i === id ? c.n : 0), 0)
const haveOf = (r, k) => RES.includes(k) ? r[k] : matCount(r, k)
const canPay = (r, c) => Object.keys(c).every(k => haveOf(r, k) >= c[k])
const upCost = p => Object.fromEntries(Object.entries(BUILD[p.type].cost).map(([k, v]) => [k, Math.round(v * (p.lvl === 1 ? 2 : 3.4))]))
const castleCost = r => r.clvl === 1 ? { wood: 90, stone: 70, gold: 50 } : { wood: 180, stone: 160, gold: 140 }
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
    mode: 'follow', target: -1, raidIn: 3 + i, gifts: [0, 0, 0],
    plots: Array.from({ length: 10 }, (_, k) => ({ k, realm: i, ...plotAt(i, k), r: 3, type: null, lvl: 0, hp: 0, max: 0, cd: 0 })),
    inv: [{ i: ROLES[i].weapon, n: 1 }, { i: 'axe', n: 1 }, null, null, null, null], chest: Array(12).fill(null), sel: 0,
    chapter: 0, crafted: 0, hired: 0, crystals: 0, bosses: 0, kills: 0, chopped: 0, starve: 0, freeze: 0, riot: 4, spec: 0, brain: 0, armyN: 0, cd: 0, alarm: 0
  }
}
const pair = v => [[v, v, v], [v, v, v], [v, v, v]]
function newWorld({ seed = Math.random() * 1e9 | 0, humans = [0], hard = 1, solo = true, names = [] } = {}) {
  W = { seed, day: 1, t: 0.03, tick: 0, solo, hard, next: 1, ents: [], shots: [], heroes: [], mounts: [], ev: [], nature: [], forage: [], drops: [], structs: [], input: [0, 1, 2].map(() => ({ x: 0, z: 0, aim: 0, atk: false })), realms: [0, 1, 2].map(i => newRealm(i, humans.includes(i) ? 'human' : 'ai')), war: pair(false), ally: pair(false), ask: pair(false), rel: [[0, 25, -15], [25, 0, 5], [-15, 5, 0]], waves: [], over: null, cave: 0, final: 0 }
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
  const free = (p, gap) => Math.hypot(p.x, p.z) < LAND - 3 && Math.hypot(p.x, p.z) > 19 && dist(p, LAKE) > 27 && dist(p, CAVE_IN) > 9 && HILLS.every(h => dist(p, h) > 28) && rawRoad(p.x, p.z) < 0.02 && !near(p, gap)
  const spot = (gap, ok) => { for (let i = 0; i < 80; i++) { const p = { x: rr(-LAND, LAND), z: rr(-LAND, LAND) }; if (free(p, gap) && (!ok || ok(p) || i > 60)) return p } return null }
  const add = (kind, p, hp, s, v = 0) => p && put(W.nature, { id: W.nature.length, kind, x: p.x, z: p.z, hp, max: hp, s, v, r: rr(0, 6.28), wob: 0, fall: 0 })
  HILLS.forEach((h, i) => {
    const at = (a, r) => ({ x: h.x + Math.sin(h.face + a) * r, z: h.z + Math.cos(h.face + a) * r })
    for (let k = 0; k < 18; k++) add('tree', at(1.0 + k * 0.11, 30 + (k % 3) * 2.8), 8, rr(0.95, 1.25), k % 3)
    for (let k = 0; k < 8; k++) add('rock', at(-1.2 - k * 0.13, 30 + (k % 2) * 3.4), 12, rr(1, 1.35))
    for (let k = 0; k < 9; k++) add('bush', at(-2.5 - k * 0.13, 30 + (k % 2) * 3), 6, rr(0.95, 1.2))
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
  cave('iron', 1, 5); cave('iron', 2, 4); cave('crystal', 3, 8); cave('crystal', 4, 7); cave('iron', 4, 0)
}

function structsOf() {
  W.structs = W.realms.map(r => ({ castle: 1, realm: r.i, x: HILLS[r.i].x, z: HILLS[r.i].z, r: CASTLE_R }))
  for (const r of W.realms) for (const p of r.plots) if (p.type) W.structs.push(p)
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
    if (HILLS.some(h => dist(p, h) < 55) || dist(p, LAKE) < 28) continue
    spawn('wolf', 3, p.x, p.z, { hx: p.x, hz: p.z })
    return
  }
}
const hostile = (a, b) => a !== b && !(a > 2 && b > 2) && (a > 2 || b > 2 || W.war[a][b])
function setWar(a, b, on) { W.war[a][b] = W.war[b][a] = on; if (on) { W.ally[a][b] = W.ally[b][a] = false } W.ask[a][b] = W.ask[b][a] = false }
const mates = (a, b) => a === b || W.ally[a][b]

function nearestFoe(o, team, range, skipWorkers) {
  let best = null, bd = range
  for (const u of W.ents) {
    if (u.dead || u.hp <= 0 || u.down || u.hid || u.k === 'mount' || (skipWorkers && u.k === 'worker') || !hostile(team, u.team)) continue
    const dx = u.x - o.x, dz = u.z - o.z
    if (dx > bd || dx < -bd || dz > bd || dz < -bd) continue
    const d = Math.hypot(dx, dz)
    if (d < bd) { bd = d; best = u }
  }
  return best
}
const wide = t => t.r || { brute: 0.8, queen: 2.2, lord: 1.6, warden: 1.4, faceless: 1.2 }[t.k] || 0.4
const speedOf = u => u.stun > 0 ? 0 : u.slow > 0 ? 0.5 : 1
function walk(u, tx, tz, spd, dt, stop = 0.2) {
  const dx = tx - u.x, dz = tz - u.z, d = Math.hypot(dx, dz)
  if (d <= stop) return false
  const s = Math.min(d, spd * dt * speedOf(u))
  u.x += dx / d * s; u.z += dz / d * s
  u.dir = Math.atan2(dx, dz)
  return true
}
function resolve(u, nat) {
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
  if (t.castle || t.type) return hurtStruct(t, dmg, team)
  if (t.dead || t.hp <= 0 || t.down) return
  if (t.k === 'hero' && W.realms[t.team].ctl === 'ai') dmg *= 0.8
  if (t.team < 3 && team === 3) dmg *= HARD[W.hard].mob
  t.hp -= dmg
  if (t.k === 'hero') ev('ouch', t.team)
  if (t.hp > 0) return
  ev('puff', t.x, t.z, t.team === 3 ? 1 : 0)
  if (t.k === 'hero') return fall(t)
  t.dead = true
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
function hurtStruct(s, dmg, team) {
  const r = W.realms[s.realm]
  if (r.ctl === 'human' && r.alarm <= 0) { r.alarm = 14; tell(r.i, s.castle ? 'Твой замок атакуют!' : `Атакуют: ${BUILD[s.type].name.toLowerCase()}`, 'bad'); ev('sfx', r.i, 0, 0, 'horn') }
  if (team === 3) dmg *= HARD[W.hard].mob
  else if (team < 3) dmg *= W.realms[team].ctl === 'ai' ? 0.16 : 1
  if (!s.castle) {
    s.hp -= dmg
    if (s.hp > 0) return
    ev('puff', s.x, s.z, 2)
    tell(r.i, `Разрушено: ${BUILD[s.type].name.toLowerCase()}`, 'bad')
    s.type = null; s.lvl = 0
    structsOf()
    return
  }
  if (!r.alive) return
  r.hp -= dmg
  if (r.ctl === 'ai') { r.mode = 'guard'; if (team > 2 && r.hp < CASTLE_HP[r.clvl] * 0.25) r.hp = CASTLE_HP[r.clvl] * 0.25 }
  if (r.hp <= 0) loseRealm(r, team)
}
function loseRealm(r, by) {
  r.alive = false; r.hp = 0; r.lord = by < 3 ? by : -1; r.vassal = false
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
  const tx = target.x, tz = target.z, d = Math.max(0.12, dist(src, target) / (kind === 'arrow' ? 32 : 24))
  W.shots.push({ target: target.id || target.castle || target.type ? target : null, tx, tz, t: 0, d, dmg, team, kind, ...extra })
  ev('shot', kind, src.x, src.z, h, tx, tz, target.id || 0, d, target.r ? 3 : 1.3)
}
function land(s) {
  const p = s.target && !s.target.dead ? s.target : { x: s.tx, z: s.tz }
  if (s.splash) { boom(p.x, p.z, s.splash, s.dmg, s.team, s); return }
  if (s.target) { hurt(s.target, s.dmg, s.team); touch(s.target, s) }
}
function touch(t, w) { if (!t.id) return; const b = MOB[t.k].boss; if (w.burn) { t.burn = 3; t.burnBy = w.team } if (w.slow) t.slow = b ? 1 : 3; if (w.stun) t.stun = Math.max(t.stun, b ? 0.3 : 1) }
function boom(x, z, r, dmg, team, w = {}) {
  ev('boom', x, z, r, w.kind || 'boom')
  for (const u of W.ents) if (!u.dead && u.k !== 'mount' && hostile(team, u.team) && Math.hypot(u.x - x, u.z - z) < r + wide(u)) { hurt(u, dmg, team); touch(u, { ...w, team }) }
  for (const s of [...W.structs]) if (hostileStruct(team, s) && Math.hypot(s.x - x, s.z - z) < r + s.r) hurt(s, dmg * (w.crush || 1), team)
}
const hostileStruct = (team, s) => { const o = ownerOf(s.realm); return o >= 0 && o === s.realm && hostile(team, s.realm) && (s.castle ? W.realms[s.realm].alive : !!s.type) }
function nearStruct(p, team, range) {
  let best = null, bd = range
  for (const s of W.structs) if (hostileStruct(team, s)) { const d = dist(p, s) - s.r; if (d < bd) { bd = d; best = s } }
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
      if (u.dead || u.hp <= 0 || u.down || u.hid || u.k === 'mount' || !hostile(r.i, u.team)) continue
      const d = dist(u, h)
      if (d > w.range) continue
      const c = Math.cos(Math.atan2(u.x - h.x, u.z - h.z) - aim), lim = d < 5 ? 0.6 : 0.95
      if (c < lim) continue
      const s = c * 3 - d / w.range
      if (s > bs) { bs = s; best = u }
    }
    if (!best) { const s = nearStruct(h, r.i, w.range * 0.8); if (s && Math.cos(Math.atan2(s.x - h.x, s.z - h.z) - aim) > 0.75) best = s }
    const t = best || { x: h.x + Math.sin(aim) * w.range * 0.8, z: h.z + Math.cos(aim) * w.range * 0.8 }
    h.dir = Math.atan2(t.x - h.x, t.z - h.z)
    shoot(h, r.i, t, dmg, w.shot, h.ride ? 3 : 1.7, { splash: w.splash, burn: w.burn, slow: w.slow })
    ev('sfx', -1, h.x, h.z, w.shot === 'arrow' ? 'bow' : 'cast')
    return
  }
  const near = nearestFoe(h, r.i, w.range + 2.2)
  const st = near ? null : nearStruct(h, r.i, w.range + 0.6)
  if (w.chop && !near && !st) { const n = nodeAt(h, aim); if (n) return markCut(h, n) }
  h.dir = near ? Math.atan2(near.x - h.x, near.z - h.z) : st ? Math.atan2(st.x - h.x, st.z - h.z) : aim
  let hits = 0
  for (const u of W.ents) {
    if (u.dead || u.hp <= 0 || u.down || u.hid || u.k === 'mount' || !hostile(r.i, u.team) || dist(h, u) > w.range + wide(u) + (h.ride ? 1 : 0.4)) continue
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
  for (const u of W.ents) if (!u.dead && u.k !== 'mount' && hostile(r.i, u.team) && dist(u, h) < R + wide(u)) {
    hurt(u, r.i ? 38 : 36, r.i)
    if (r.i) touch(u, { stun: 1 }), u.stun = Math.max(u.stun, MOB[u.k].boss ? 0.6 : 1.8)
    else if (!MOB[u.k].boss) { const a = Math.atan2(u.x - h.x, u.z - h.z); u.x += Math.sin(a) * 2.5; u.z += Math.cos(a) * 2.5 }
  }
  if (r.i) for (const s of [...W.structs]) if (hostileStruct(r.i, s) && dist(s, h) < R + s.r) hurt(s, 90, r.i)
}
function dismount(h) { const m = W.mounts[h.team]; h.ride = 0; h.fly = 0; if (m) { m.rider = 0; m.x = h.x + Math.cos(h.dir) * 1.8; m.z = h.z - Math.sin(h.dir) * 1.8 } }

function moveHero(h, r, dt, input) {
  const l = Math.min(1, Math.hypot(input.x, input.z))
  if (l < 0.1 || h.stun > 0) return
  const spd = h.ride ? MOUNT[ROLES[h.team].mount].spd : ROLES[h.team].spd
  const k = l * spd * (h.slow > 0 ? 0.6 : 1) * dt / Math.hypot(input.x, input.z)
  h.x += input.x * k; h.z += input.z * k
  if (h.cd <= 0.12) h.dir = Math.atan2(input.x, input.z)
}
function stepHero(r, dt) {
  const h = heroOf(r.i), input = W.input[r.i], m = W.mounts[r.i]
  if (!r.alive) return
  r.spec = Math.max(0, r.spec - dt)
  h.max = ROLES[r.i].hp + armorOf(r) + (r.ctl === 'ai' ? W.day * 6 : 0)
  if (h.down) {
    h.work = -1; h.cutT = 0
    h.down -= dt
    if (W.ents.some(u => u.team === r.i && (u.k === 'soldier' || u.k === 'archer') && !u.dead && dist(u, h) < 3.5)) { h.up += dt; if (h.up > 4) return rise(h) }
    if (h.down <= 0) rise(h, true)
    return
  }
  if (r.ctl === 'ai') aiHero(r, h, dt)
  else { moveHero(h, r, dt, input); if (input.atk) heroAttack(h, r) }
  stepWork(h, r, dt)
  h.fly = h.ride && r.i === 1 ? 1 : 0
  resolve(h, true)
  if (h.ride) {
    m.x = h.x; m.z = h.z; m.dir = h.dir
    if (r.i === 2 && Math.hypot(input.x, input.z) > 0.6) for (const u of W.ents) if (!u.dead && u.k !== 'mount' && u.k !== 'hero' && hostile(2, u.team) && dist(u, h) < 2 && !(u.ram > W.tick)) { u.ram = W.tick + 30; hurt(u, 14, 2); touch(u, { stun: 1 }) }
  }
  if (dist(h, HILLS[r.i]) < 19 && !nearestFoe(h, r.i, 13)) h.hp = Math.min(h.max, h.hp + 7 * dt)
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
    if (inCave(h)) { m.call = 0; return }
    if (dist(m, h) > 110) { const a = Math.atan2(m.x - h.x, m.z - h.z); m.x = h.x + Math.sin(a) * 70; m.z = h.z + Math.cos(a) * 70 }
    if (!walk(m, h.x, h.z, 15, dt, 2.6)) m.call = 0
    m.stay = 40
  } else if ((m.stay = (m.stay || 0) - dt) < 0) walk(m, s.x, s.z, 6, dt, 0.6)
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
  u.dir = Math.atan2(t.x - u.x, t.z - u.z)
  if (u.cd > 0 || u.stun > 0) return
  u.cd = d.cd; u.atk++
  const dmg = d.dmg * (u.team < 3 && u.team === 0 ? 1.1 : 1)
  if (u.k === 'archer') return shoot(u, u.team, t, dmg, u.team === 1 ? 'bolt' : u.team === 2 ? 'rock' : 'arrow', 1.6)
  if (u.k === 'lord' || u.k === 'warden') return boom(u.x + Math.sin(u.dir) * 2.5, u.z + Math.cos(u.dir) * 2.5, 3.4, dmg, u.team, { kind: 'quake' })
  hurt(t, dmg, u.team, u)
}
function think(u, dt, idx) {
  const d = MOB[u.k]
  let foe = null, goal = null, tx = u.x, tz = u.z
  if (u.team < 3) {
    const r = W.realms[u.team], h = heroOf(u.team), hill = HILLS[u.team]
    const follow = r.mode === 'follow' && !h.down && !inCave(h), raid = r.mode === 'raid'
    const c = follow || r.mode === 'follow' && h.down ? h : raid ? u : hill
    foe = nearestFoe(u, u.team, u.k === 'archer' ? 14 : 12)
    if (foe && dist(foe, c) > (follow ? 17 : raid ? 14 : 34)) foe = null
    if (!foe) { const s = nearStruct(u, u.team, follow ? 14 : 18); if (s && (raid || follow && dist(h, s) < s.r + 16)) goal = s }
    if (!foe && !goal && raid && r.target >= 0) goal = castleOf(r.target)
    const row = Math.floor(idx / 5), a = idx * 2.4
    if (follow || (r.mode === 'follow' && h.down)) {
      const bx = Math.sin(h.dir), bz = Math.cos(h.dir), sx = (idx % 5 - 2) * 1.8, sb = h.down ? 1 : 3 + row * 1.8
      tx = h.x - bx * sb + bz * sx; tz = h.z - bz * sb - bx * sx
      if (dist(u, h) > 60 && h.ride) u.x = mix(u.x, h.x, 0.004), u.z = mix(u.z, h.z, 0.004)
    } else { tx = hill.x + Math.sin(a) * 14; tz = hill.z + Math.cos(a) * 14 }
  } else if (u.hx !== undefined) {
    foe = nearestFoe(u, 3, u.k === 'wolf' ? 11 : 13, u.k === 'wolf')
    if (foe && Math.hypot(foe.x - u.hx, foe.z - u.hz) > (d.boss ? 22 : 30)) foe = null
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
  const t = foe || goal
  if (!t) return walk(u, tx, tz, d.spd * (u.team < 3 ? 1.2 : 1), dt, 0.4)
  if (dist(u, t) <= d.range + wide(t)) strike(u, t, d)
  else walk(u, t.x, t.z, d.spd, dt)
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
    const range = (w.shot ? w.range * 0.7 : w.range) + wide(foe)
    input.aim = Math.atan2(foe.x - h.x, foe.z - h.z)
    if (dist(h, foe) > range) walk(h, foe.x, foe.z, ROLES[r.i].spd * 0.88, dt)
    else { heroAttack(h, r); if (r.spec <= 0 && dist(h, foe) < 12 && Math.random() < dt) special(r) }
    return
  }
  if (!isNight() && !raid && !r.vassal) {
    let n = W.nature[r.log]
    if (!n || n.hp <= 0) { n = pickNode(r); r.log = n ? n.id : -1 }
    if (n) {
      if (dist(h, n) > reachOf(n) - 0.2) return walk(h, n.x, n.z, 4.6, dt)
      if (n.kind !== 'bush') r.sel = Math.max(0, axeAt(r))
      h.work = n.id
      return
    }
  }
  if (!(r.idle > 0)) { r.idle = rnd(4, 9); const p = front(r.i, rnd(14, 24), rnd(-12, 12)); r.gx = p.x; r.gz = p.z }
  r.idle -= dt
  walk(h, r.gx, r.gz, 3.4, dt, 0.5)
}
function build(r, p, type) { pay(r, BUILD[type].cost); Object.assign(p, { type, lvl: 1, max: 110, hp: 110, cd: 0 }); structsOf(); ev('built', p.x, p.z) }
function upgrade(r, p) { pay(r, upCost(p)); p.lvl++; p.max = p.hp = 110 * p.lvl; ev('built', p.x, p.z) }
function hire(r, k) {
  pay(r, TROOPS[k].cost)
  r.pop--; r.hired++
  const p = front(r.i, 13.5, rnd(-3, 3)), hp = MOB[k].hp * (r.i === 0 ? 1.25 : 1)
  spawn(k, r.i, p.x, p.z, { hp, max: hp })
}
const PLAN = ['farm', 'house', 'lumber', 'barracks', 'quarry', 'tower', 'house', 'market', 'farm', 'barracks']
function aiBrain(r) {
  r.food = Math.max(r.food, 15); r.mood = Math.max(r.mood, 55)
  if (season() === 3) r.wood = Math.max(r.wood, 5)
  const spot = r.plots.find(p => !p.type), need = PLAN.find(t => PLAN.filter(x => x === t).length > r.plots.filter(p => p.type === t).length)
  if (spot && need) { if (canPay(r, BUILD[need].cost)) build(r, spot, need) }
  else if (r.clvl < 3 && W.day * HARD[W.hard].ai >= r.clvl * 9) { if (canPay(r, castleCost(r))) castleUp(r) }
  else { const p = r.plots.find(p => p.type && p.lvl < Math.min(3, 1 + Math.floor(W.day * HARD[W.hard].ai / 8)) && canPay(r, upCost(p))); if (p) upgrade(r, p) }
  const k = r.armyN % 2 ? 'archer' : 'soldier'
  if (r.armyN < Math.min(armyCap(r), 20, 2 + Math.floor(W.day * 0.42 * HARD[W.hard].ai)) && r.pop > 6 && canPay(r, TROOPS[k].cost)) hire(r, k)
  if (r.hp < CASTLE_HP[r.clvl] - 60 && r.stone >= 20 && !(r.scare > 0)) { r.stone -= 20; r.hp += 12 }
  r.gold = Math.min(r.gold, 500); r.wood = Math.min(r.wood, 400); r.stone = Math.min(r.stone, 400); r.food = Math.min(r.food, 400)
  if (r.mode === 'raid' && (r.target < 0 || !W.realms[r.target].alive || !W.war[r.i][r.target] || r.armyN < 2 || heroOf(r.i).down || heroOf(r.i).hp < heroOf(r.i).max * 0.3 || isNight())) { tell(r.target, `${ROLES[r.i].short} отступает`, 'good'); r.mode = 'guard'; r.target = -1 }
  if (r.mode === 'follow') r.mode = 'guard'
  const tier = W.day > 13 ? 2 : W.day > 7 ? 1 : 0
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
  if (W.tick % 15 === r.i) { r.armyN = army(r).length; const f = nearestFoe(h, r.i, 40); if (f && f.k !== 'wolf') r.scare = 5 }
  const guns = [[{ x: h.x, z: h.z }, 6 + r.clvl * 3, 24, 9, r], ...r.plots.filter(p => p.type === 'tower').map(p => [p, (6 + p.lvl * 4) * (r.i === 1 ? 1.33 : 1), 19, 7, p])]
  for (const [s, dmg, range, y, o] of guns) {
    o.cd -= dt
    if (o.cd > 0) continue
    o.cd = 0.4
    const f = nearestFoe(s, r.i, range)
    if (f) { o.cd = 1.1; shoot(s, r.i, f, r.ctl === 'ai' && f.team < 3 ? dmg * 0.45 * HARD[W.hard].ai : dmg, r.i === 1 ? 'bolt' : r.i === 2 ? 'rock' : 'arrow', y) }
  }
  if (r.ctl === 'ai') { if ((r.brain -= dt) <= 0) { r.brain = 1.5; aiBrain(r) } return }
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
  W.waves = W.realms.filter(r => r.alive).map(r => ({ r: r.i, left: Math.min(24, Math.round((2 + W.day * 1.25) * (r.ctl === 'ai' ? 0.55 : HARD[W.hard].mob))), cd: rnd(0, 2), a: rnd(0, TAU) }))
  if (W.day % 5) return
  const list = W.realms.filter(r => r.alive && r.ctl === 'human'), r = list[Math.floor(Math.random() * list.length)]
  if (!r) return
  const k = W.day % 10 ? 'queen' : 'lord', p = front(r.i, 62), hp = MOB[k].hp * (0.8 + W.day * 0.05) * HARD[W.hard].mob
  spawn(k, 3, p.x, p.z, { tr: r.i, hp, max: hp })
  tell(-1, `${MOB[k].name} идёт к замку: ${title(r)}`, 'bad'); ev('sfx', -1, 0, 0, 'boss')
}
function morning() {
  W.day++; W.t = 0; W.waves = []
  const s = season()
  for (const u of W.ents) if (u.team === 3 && u.hx === undefined && !u.lair && !MOB[u.k].boss) { u.dead = true; ev('puff', u.x, u.z, 1) }
  if ((W.day - 1) % 2 === 0) tell(-1, ['Пришла весна', 'Пришло лето', 'Осень: урожай больше обычного', 'Зима! Поля пусты, дрова уходят на обогрев'][s], s === 3 ? 'bad' : 'good')
  for (const r of W.realms) if (r.alive) {
    if (r.food > 0 && r.mood > 40) { const n = clamp(popCap(r) - r.pop, 0, r.mood > 75 ? 4 : 3); r.pop += n; if (n && r.ctl === 'human') tell(r.i, `День ${W.day}. Новых жителей: ${n}`) }
    if (r.ctl === 'ai') aiMorning(r)
  }
  for (const n of W.nature) if (n.hp <= 0 && (n.kind === 'bush' ? s !== 3 : Math.random() < 0.4)) { n.hp = n.max; ev('nat', n.id, n.hp) }
  for (const f of W.forage) if (!f.on && (inCave(f) ? W.day % 2 === 0 : s !== 3 || f.k === 'iron')) { f.on = 1; ev('for', f.id, 1) }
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
  if (n.filter(u => u.k === 'spider').length < 4) { put('spider', 1, 2); put('spider', 2, 5) }
  if (n.filter(u => u.k === 'shade').length < 2) put('shade', 3, 3)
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
    spawn(W.day > 3 && w.left % 6 === 0 ? 'brute' : W.day > 1 && w.left % 4 === 1 ? 'spider' : 'shade', 3, h.x + Math.sin(a) * 46, h.z + Math.cos(a) * 46, { tr: w.r })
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

const CMD = {
  build(r, k, type) { const p = r.plots[k]; if (p && !p.type && Object.hasOwn(BUILD, type) && canPay(r, BUILD[type].cost)) build(r, p, type) },
  up(r, k) { const p = r.plots[k]; if (p?.type && p.lvl < 3 && canPay(r, upCost(p))) upgrade(r, p) },
  fix(r, k) { const p = r.plots[k], c = p?.type && { wood: Math.ceil((p.max - p.hp) / 7) }; if (c && canPay(r, c)) { pay(r, c); p.hp = p.max; ev('built', p.x, p.z) } },
  raze(r, k) { const p = r.plots[k]; if (p?.type) { p.type = null; p.lvl = 0; structsOf() } },
  tax(r, v) { if ([0, 1, 2].includes(v)) r.tax = v },
  hire(r, k) { if (TROOPS[k] && army(r).length < armyCap(r) && r.pop > 2 && canPay(r, TROOPS[k].cost)) hire(r, k) },
  feast(r) { const c = { food: 30, gold: 15 }; if (canPay(r, c) && r.mood < 100) { pay(r, c); r.mood = Math.min(100, r.mood + 20) } },
  castle(r) { if (r.clvl < 3 && canPay(r, castleCost(r))) castleUp(r) },
  repair(r) { const c = { stone: 20 }; if (r.hp < CASTLE_HP[r.clvl] && canPay(r, c)) { pay(r, c); r.hp = Math.min(CASTLE_HP[r.clvl], r.hp + 150) } },
  work(r, id) {
    const n = W.nature[id], h = heroOf(r.i)
    if (!n || n.hp <= 0 || h.down || inCave(h) || dist(h, n) > reachOf(n) + 1.5) return
    if (n.kind !== 'bush') { const k = axeAt(r); if (k < 0) return tell(r.i, 'Нужен топор: сделай его в мастерской', 'bad'); if (r.sel !== k) h.hand = r.sel; r.sel = k }
    if (h.ride) dismount(h)
    h.work = id; h.grace = 0.5; h.back = 0
  },
  mode(r) { r.mode = r.mode === 'follow' ? 'guard' : 'follow' },
  craft(r, id) {
    const c = RECIPES.find(x => x[0] === id)?.[1], h = heroOf(r.i)
    if (!c || !canPay(r, c) || dist(h, HILLS[r.i]) > 30 || (ITEM[id].role !== undefined && ITEM[id].role !== r.i)) return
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
  stash(r, i) { const c = r.inv[i]; if (!c || dist(heroOf(r.i), HILLS[r.i]) > 30) return; c.n = giveItem(r.chest, c.i, c.n); if (!c.n) r.inv[i] = null },
  fetch(r, i) { const c = r.chest[i]; if (!c || dist(heroOf(r.i), HILLS[r.i]) > 30) return; c.n = giveItem(r.inv, c.i, c.n); if (!c.n) r.chest[i] = null },
  toss(r, i) { const c = r.inv[i], h = heroOf(r.i); if (!c) return; r.inv[i] = null; dropAt(c.i, c.n, h.x + Math.sin(h.dir) * 4, h.z + Math.cos(h.dir) * 4) },
  swap(r, a, b) { if (a >= 0 && b >= 0 && a < 6 && b < 6) [r.inv[a], r.inv[b]] = [r.inv[b], r.inv[a]] },
  gather(r, id) {
    const f = W.forage[id], h = heroOf(r.i)
    if (!f?.on || dist(f, h) > 4.5 || h.down) return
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
    if (inCave(h)) return tell(r.i, 'В пещеру зверь не пойдёт')
    if (m.dead) return tell(r.i, 'Зверь ранен, вернётся утром', 'bad')
    if (dist(m, h) < 4.2) { h.ride = 1; m.rider = 1; m.call = 0 } else { m.call = 1; ev('sfx', r.i, 0, 0, 'whistle'); tell(r.i, `${ROLES[r.i].mountName} бежит к тебе`) }
  },
  cave(r) {
    const h = heroOf(r.i)
    if (inCave(h)) { if (Math.hypot(h.x - CAVE.x, h.z - CAVE.z) < 7) { h.x = CAVE_IN.x - 3; h.z = CAVE_IN.z - 3.4; ev('sfx', r.i, 0, 0, 'cave') } }
    else if (dist(h, CAVE_IN) < 7) { if (h.ride) dismount(h); h.x = CAVE.x + 3; h.z = CAVE.z + 1; h.dir = 1.4; ev('sfx', r.i, 0, 0, 'cave') }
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
  return { v: 3, seed: W.seed, day: W.day, t: W.t, hard: W.hard, me: W.realms.findIndex(r => r.ctl === 'human'), rel: W.rel, war: W.war, ally: W.ally, final: W.final, realms: W.realms.map(r => ({ ...r, plots: r.plots.map(p => ({ type: p.type, lvl: p.lvl, hp: p.hp, max: p.max })), army: army(r).map(u => u.k) })), dead: W.nature.filter(n => n.hp <= 0).map(n => n.id) }
}
function loadWorld(d) {
  newWorld({ seed: d.seed, humans: [d.me], hard: d.hard, solo: true })
  Object.assign(W, { day: d.day, t: d.t || 0, rel: d.rel, war: d.war, ally: d.ally })
  d.realms.forEach((s, i) => {
    const r = W.realms[i], { plots, army: list, ...rest } = s
    Object.assign(r, rest, { mode: rest.ctl === 'ai' ? 'guard' : rest.mode, target: -1 })
    plots.forEach((p, k) => Object.assign(r.plots[k], p))
    if (!r.alive) { for (const u of W.ents) if (u.team === i) u.dead = true; return }
    for (const k of list) { const p = front(i, rnd(13, 18), rnd(-5, 5)), hp = MOB[k].hp * (i === 0 ? 1.25 : 1); spawn(k, i, p.x, p.z, { hp, max: hp }) }
  })
  for (const id of d.dead) W.nature[id].hp = 0
  for (const r of W.realms) if (axeAt(r) < 0 && !r.chest.some(c => c?.i === 'axe') && giveItem(r.inv, 'axe', 1)) giveItem(r.chest, 'axe', 1)
  structsOf()
  if (d.final) checkShards()
}
