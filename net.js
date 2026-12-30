const STEP = 1 / 30
const net = { role: 'solo', peer: null, links: [], host: null, code: '', ev: [], dirty: 0, state: 0, tick: 0, heard: 0, joined: false, tries: 0, lobby: null, status: '' }
let me = 0, acc = 0, blend = 1, snapAt = 0
const TOKEN = (() => { try { return sessionStorage.token ||= Math.random().toString(36).slice(2) } catch { return Math.random().toString(36).slice(2) } })()
const PREFIX = 'three-hills-crown-'
const cleanName = s => String(s || '').replace(/[<>&"'`]/g, '').trim().slice(0, 14)
const onlineOk = () => !!window.Peer && !!window.RTCPeerConnection && !window.claude && /^http/.test(location.protocol)

function send(name, ...args) {
  if (net.role === 'client') net.host?.open && net.host.send(JSON.stringify({ c: [name, args] }))
  else { command(me, name, args); net.dirty = 1 }
}

const ZONE_X = [0, CAVE.x, HALL(1).x, VAL.x]
const FLAG = ['ride', 'fly', 'down', 'stun', 'burn', 'slow', 'hid']
function packWorld() {
  const list = W.ents.filter(u => !u.dead), v = new DataView(new ArrayBuffer(8 + list.length * 12))
  v.setFloat32(0, W.t); v.setUint16(4, W.day); v.setUint16(6, list.length)
  let o = 8
  for (const u of list) {
    const zone = zoneOf(u)
    v.setUint16(o, u.id & 65535); v.setUint8(o + 2, KINDS.indexOf(u.k)); v.setUint8(o + 3, u.team | (u.sub << 3) | (zone << 6))
    v.setInt16(o + 4, Math.round((u.x - ZONE_X[zone]) * 100)); v.setInt16(o + 6, Math.round(u.z * 100))
    v.setUint8(o + 8, Math.round(u.dir / TAU * 256) & 255); v.setUint8(o + 9, u.hp > 0 ? Math.max(1, Math.round(clamp(u.hp / u.max, 0, 1) * 255)) : 0); v.setUint8(o + 10, u.atk & 255)
    let f = 0
    FLAG.forEach((k, i) => { if (u[k] > 0) f |= 1 << i })
    v.setUint8(o + 11, f)
    o += 12
  }
  return v.buffer
}
function readWorld(buf) {
  const v = new DataView(buf), n = v.getUint16(6), old = new Map(W.ents.map(u => [u.id, u])), list = []
  W.t = v.getFloat32(0); W.day = v.getUint16(4)
  for (let i = 0, o = 8; i < n; i++, o += 12) {
    const id = v.getUint16(o), b = v.getUint8(o + 3), k = KINDS[v.getUint8(o + 2)], team = b & 7, sub = (b >> 3) & 7
    const x = v.getInt16(o + 4) / 100 + ZONE_X[b >> 6], z = v.getInt16(o + 6) / 100, f = v.getUint8(o + 11)
    const u = old.get(id) || { id, x, z, px: x, pz: z }
    const mine = k === 'hero' && team === me, seat = k === 'mount' && team === me && W.heroes[me]?.ride
    Object.assign(u, { k, team, sub, hp: v.getUint8(o + 9) / 255, max: 1, atk: v.getUint8(o + 10) })
    FLAG.forEach((q, i) => { u[q] = f >> i & 1 })
    if (mine && !u.down && Math.hypot(x - u.x, z - u.z) < 7) { u.sx = x; u.sz = z } else if (!seat) { const p = seen(u); u.px = p.x; u.pz = p.z; u.x = x; u.z = z; u.dir = v.getUint8(o + 8) / 256 * TAU; if (mine) { u.px = x; u.pz = z } }
    if (k === 'hero') W.heroes[team] = u
    if (k === 'mount') W.mounts[team] = u
    list.push(u)
  }
  W.ents = list
  snapAt = performance.now()
}
function seen(u) {
  if (u.px === undefined || Math.abs(u.x - u.px) + Math.abs(u.z - u.pz) > 9) return { x: u.x, z: u.z }
  const k = net.role === 'client' && !(u.k === 'hero' && u.team === me) ? Math.min(1, (performance.now() - snapAt) / 110) : blend
  return { x: mix(u.px, u.x, k), z: mix(u.pz, u.z, k) }
}

const PUB = ['ctl', 'name', 'alive', 'lord', 'vassal', 'shards', 'hp', 'clvl', 'mode', 'armyN', 'chapter', 'land', 'valor', 'duelDay']
const OWN = ['gold', 'wood', 'stone', 'food', 'pop', 'mood', 'tax', 'gifts', 'inv', 'chest', 'sel', 'crafted', 'hired', 'crystals', 'bosses', 'spec', 'target', 'chopped', 'auto', 'looted']
const pick = (o, keys) => Object.fromEntries(keys.map(k => [k, o[k]]))
const near2 = v => Math.round(v * 100) / 100
function stateFor(i) {
  const own = pick(W.realms[i], OWN)
  for (const k of [...RES, 'mood', 'spec']) own[k] = near2(own[k])
  return { war: W.war, ally: W.ally, ask: W.ask, dare: W.dare, duel: W.duel && [W.duel.a, W.duel.b, near2(W.duel.wait), Math.ceil(W.duel.left)], rel: W.rel, final: W.final, drops: W.drops.map(d => [d.id, d.i, d.n, near2(d.x), near2(d.z)]), own, bar: [Math.ceil(heroOf(i).hp), heroOf(i).max],
    pub: W.realms.map(r => ({ ...pick(r, PUB), hp: Math.ceil(r.hp), wp: weaponOf(r), rest: Math.ceil(heroOf(r.i).down || 0), plots: r.plots.map(p => p.type ? [p.type, p.lvl, Math.ceil(p.hp), p.max] : p.was ? [p.was, p.wasLvl] : 0), wall: r.wall.lvl ? [r.wall.lvl, ...r.wall.seg.map(q => Math.ceil(q.hp))] : 0 })) }
}
function readState(s) {
  Object.assign(W, { war: s.war, ally: s.ally, ask: s.ask, dare: s.dare, duel: s.duel && { a: s.duel[0], b: s.duel[1], wait: s.duel[2], left: s.duel[3] }, rel: s.rel, final: s.final, drops: s.drops.map(([id, i, n, x, z]) => ({ id, i, n, x, z })) })
  s.pub.forEach((p, i) => {
    const r = W.realms[i], { plots, wall, ...rest } = p
    Object.assign(r, rest)
    plots.forEach((q, k) => Object.assign(r.plots[k], !q ? { type: null, lvl: 0, was: null, wasLvl: 0 } : q.length > 2 ? { type: q[0], lvl: q[1], hp: q[2], max: q[3], was: null, wasLvl: 0 } : { type: null, lvl: 0, was: q[0], wasLvl: q[1] }))
    r.wall.lvl = wall ? wall[0] : 0
    r.wall.seg.forEach((q, k) => { q.hp = wall ? wall[k + 1] : 0; q.max = wall ? WALLS[wall[0]].hp : 0 })
  })
  Object.assign(W.realms[me], s.own)
  W.bar = s.bar
  structsOf()
}
const mineEvent = (e, i) => {
  if (e[0] === 'ping') return e[1].includes(i)
  return !['toast', 'sfx', 'float', 'ouch', 'chapter'].includes(e[0]) || e[1] === i || e[1] === -1
}

function flushEvents() {
  if (!W.ev.length) return
  const list = W.ev
  W.ev = []
  if (net.role === 'host') net.ev.push(...list)
  for (const e of list) if (mineEvent(e, me)) onEvent(e)
}
function hostTick() {
  if (++net.tick % 3) return
  const full = net.dirty || ++net.state % 6 === 0, snap = packWorld()
  net.dirty = 0
  for (const l of net.links) {
    if (!l.live || !l.conn.open) continue
    const e = net.ev.filter(e => mineEvent(e, l.role)), lag = (l.conn.dataChannel?.bufferedAmount || 0) > 90000
    if (e.length) l.conn.send(JSON.stringify({ e }))
    if (lag) continue
    if (full) l.conn.send(JSON.stringify({ s: stateFor(l.role) }))
    l.conn.send(snap)
  }
  net.ev = []
}
let sentAt = 0
function predict(dt) {
  const h = W.heroes[me], input = W.input[me]
  if (!h || !W.realms[me].alive) return
  h.cd = Math.max(0, (h.cd || 0) - dt)
  if (W.duel?.wait > 0) W.duel.wait -= dt
  if (!h.down) {
    moveHero(h, W.realms[me], dt, input)
    h.fly = h.ride && me === 1 ? 1 : 0
    resolve(h, true)
    if (h.ride && W.mounts[me]) Object.assign(W.mounts[me], { x: h.x, z: h.z, px: h.x, pz: h.z, dir: h.dir })
  }
  h.px = h.x; h.pz = h.z
  const now = performance.now()
  if (now - sentAt > 60 && net.host?.open) { sentAt = now; net.host.send(JSON.stringify({ i: [input.x, input.z, input.aim, input.atk ? 1 : 0, h.x, h.z].map(near2) })) }
}
function advance(dt) {
  if (net.role === 'client') return predict(dt)
  acc = Math.min(acc + dt, 0.25)
  while (acc >= STEP) {
    acc -= STEP
    for (const u of W.ents) { u.px = u.x; u.pz = u.z }
    stepWorld(STEP)
    if (net.role === 'host') { flushEvents(); hostTick() }
  }
  blend = acc / STEP
}

let ticker = null, tickLast = 0
function keepAwake() {
  if (ticker) return
  try {
    ticker = new Worker(URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 40)'], { type: 'text/javascript' })))
    ticker.onmessage = () => { const n = performance.now(); if (document.hidden && net.role === 'host' && running) { advance(Math.min(0.2, (n - tickLast) / 1000)); flushEvents() } tickLast = n }
  } catch { }
}

const freeRoles = () => [0, 1, 2].filter(i => i !== me && !net.links.some(l => l.live && l.role === i) && (!running || (W.realms[i].alive && W.realms[i].ctl === 'ai')))
function lobbyState() {
  return { hard: net.lobby.hard, started: running, seats: [0, 1, 2].map(i => i === me ? { name: net.lobby.name || ROLES[i].short, host: 1 } : (l => l ? { name: l.name || ROLES[i].short } : null)(net.links.find(l => l.live && l.role === i))) }
}
function tellLobby() {
  const s = lobbyState()
  for (const l of net.links) if (l.live && l.conn.open) l.conn.send(JSON.stringify({ lobby: s, you: l.role }))
  onLobby()
}
function startFor(l) {
  l.conn.send(JSON.stringify({ start: { seed: W.seed, hard: W.hard, you: l.role, dead: W.nature.filter(n => n.hp <= 0).map(n => n.id), off: W.forage.filter(f => !f.on).map(f => f.id), s: stateFor(l.role) } }))
  l.conn.send(packWorld())
}
function dropLink(l) {
  if (!l.live) return
  l.live = false
  l.gone = Date.now()
  if (running && W.realms[l.role]) { W.realms[l.role].ctl = 'ai'; Object.assign(W.input[l.role], { x: 0, z: 0, atk: false }); tell(-1, `${title(W.realms[l.role])} выходит. Замком управляет компьютер`); net.dirty = 1 }
  tellLobby()
}
function seat(l, hi) {
  const old = net.links.find(o => o !== l && o.token === hi.token)
  if (old?.live) dropLink(old)
  l.token = String(hi.token)
  l.name = cleanName(hi.name)
  const free = freeRoles(), want = old && free.includes(old.role) ? old.role : free.includes(hi.role) ? hi.role : free[0]
  net.links = net.links.filter(o => o === l || o.live || o.token !== l.token)
  if (want === undefined) { l.conn.send(JSON.stringify({ no: 'В комнате нет свободных замков' })); return setTimeout(() => l.conn.close(), 400) }
  l.role = want; l.live = true
  if (running) {
    const r = W.realms[want]
    Object.assign(r, { ctl: 'human', name: l.name, mode: 'follow', target: -1 })
    if (!old) for (const o of W.realms) if (o !== r) setWar(want, o.i, false)
    heroOf(want).max = ROLES[want].hp; heroOf(want).hp = Math.min(heroOf(want).hp, ROLES[want].hp)
    startFor(l)
    tell(-1, `${title(r)} в игре`, 'good')
    net.dirty = 1
  }
  tellLobby()
}
function hostHear(l, d) {
  l.heard = Date.now()
  if (typeof d !== 'string' || d.length > 4000) return
  let m
  try { m = JSON.parse(d) } catch { return }
  if (m.hi && !l.live) return seat(l, m.hi)
  if (!l.live) return
  if (Number.isInteger(m.role) && !running && freeRoles().includes(m.role)) { l.role = m.role; return tellLobby() }
  if (!running) return
  if (Array.isArray(m.i) && m.i.length === 6 && m.i.every(Number.isFinite)) {
    const [x, z, aim, atk, px, pz] = m.i, len = Math.max(1, Math.hypot(x, z)), h = heroOf(l.role)
    Object.assign(W.input[l.role], { x: x / len, z: z / len, aim, atk: !!atk })
    if (!h.down && !(h.stun > 0) && Math.hypot(px - h.x, pz - h.z) < 6) { h.x = px; h.z = pz }
  }
  if (Array.isArray(m.c)) { try { command(l.role, m.c[0], Array.isArray(m.c[1]) ? m.c[1] : []) } catch (e) { console.warn(e) } net.dirty = 1 }
}
function openRoom(name, hard, done) {
  leaveRoom()
  net.lobby = { hard, name: cleanName(name) }
  const code = Array.from({ length: 6 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 31)]).join('')
  const p = net.peer = new Peer(PREFIX + code, window.PEER_OPTS)
  net.role = 'host'
  p.on('open', () => { net.code = code; net.status = ''; done() })
  p.on('connection', conn => {
    const l = { conn, live: false, role: -1, name: '', heard: Date.now() }
    net.links.push(l)
    conn.on('data', d => hostHear(l, d))
    conn.on('close', () => dropLink(l))
    conn.on('error', () => dropLink(l))
  })
  p.on('disconnected', () => setTimeout(() => { if (net.peer === p && !p.destroyed) try { p.reconnect() } catch { } }, 2000))
  p.on('error', e => { if (net.peer !== p) return; if (e.type === 'unavailable-id') return openRoom(name, hard, done); if (!net.code) { net.status = 'Не удалось создать комнату: сервер встреч не отвечает. Проверь интернет и попробуй ещё раз'; onLobby() } })
  keepAwake()
}
function joinRoom(code, name, role) {
  leaveRoom()
  Object.assign(net, { role: 'client', code, joined: false, status: 'Соединяюсь…', want: { token: TOKEN, name: cleanName(name), role } })
  const p = net.peer = new Peer(undefined, window.PEER_OPTS)
  p.on('open', dial)
  p.on('disconnected', () => setTimeout(() => { if (net.peer === p && !p.destroyed) try { p.reconnect() } catch { } }, 2000))
  p.on('error', e => { if (net.peer !== p) return; if (net.joined) return retry(); net.status = e.type === 'peer-unavailable' ? 'Комната не найдена. Возможно, создатель закрыл игру' : 'Не получилось соединиться. Попробуй ещё раз или смени сеть'; onLobby() })
}
function dial() {
  if (net.role !== 'client' || !net.peer || net.host?.open) return
  const conn = net.host = net.peer.connect(PREFIX + net.code, { serialization: 'raw', reliable: true })
  if (!conn) return retry()
  const timer = setTimeout(() => { if (net.host === conn && !conn.open) { conn.close(); if (net.joined) retry(); else { net.status = 'Не получилось соединиться напрямую. Помогает другая сеть или мобильный интернет'; onLobby() } } }, 15000)
  conn.on('open', () => { clearTimeout(timer); net.heard = Date.now(); conn.send(JSON.stringify({ hi: net.want })) })
  conn.on('data', d => { if (net.host === conn) clientHear(d) })
  conn.on('close', () => { if (net.host === conn) retry() })
}
function retry() {
  if (net.role !== 'client' || net.wait) return
  if (!net.joined) { net.status ||= 'Связь прервалась'; return onLobby() }
  if (++net.tries > 12) { net.status = 'Создатель комнаты вышел, игра остановлена'; return onLost() }
  onEvent(['toast', me, 'Связь пропала, подключаюсь снова…', 'bad'])
  net.wait = setTimeout(() => { net.wait = 0; net.host = null; dial() }, 2500)
}
async function clientHear(d) {
  net.heard = Date.now()
  if (d instanceof Blob) d = await d.arrayBuffer()
  if (d instanceof ArrayBuffer) { if (running) readWorld(d); return }
  if (ArrayBuffer.isView(d)) { if (running) readWorld(d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength)); return }
  const m = JSON.parse(d)
  if (m.no) { net.status = m.no; net.joined = false; return onLobby() }
  if (m.lobby) { net.lobby = m.lobby; net.status = ''; net.want.role = m.you; if (!running) me = m.you; return onLobby() }
  if (m.start) {
    net.joined = true; net.tries = 0
    me = net.want.role = m.start.you
    newWorld({ seed: m.start.seed, humans: [me], hard: m.start.hard, solo: false })
    W.ents = []; W.input[me].atk = false
    for (const id of m.start.dead) W.nature[id].hp = 0
    for (const id of m.start.off) W.forage[id].on = 0
    readState(m.start.s)
    return onStart()
  }
  if (!running) return
  if (m.s) { readState(m.s); return onState() }
  if (m.e) for (const e of m.e) {
    if (e[0] === 'nat') W.nature[e[1]].hp = e[2]
    if (e[0] === 'for') W.forage[e[1]].on = e[2]
    if (e[0] === 'end') W.over = { win: e[1], day: W.day }
    onEvent(e)
  }
}
function leaveRoom() {
  clearTimeout(net.wait)
  const p = net.peer
  Object.assign(net, { role: 'solo', peer: null, links: [], host: null, code: '', ev: [], joined: false, tries: 0, wait: 0, lobby: null, status: '' })
  p?.destroy()
}
setInterval(() => {
  if (net.role === 'client' && net.host?.open) { net.host.send('{"p":1}'); if (net.joined && Date.now() - net.heard > 9000) { net.host.close(); net.host = null; retry() } }
  if (net.role === 'host') for (const l of net.links) if (l.live && Date.now() - l.heard > 12000) { dropLink(l); l.conn.close() }
}, 1000)
const roomLink = () => `${location.origin}${location.pathname}?room=${net.code}`
