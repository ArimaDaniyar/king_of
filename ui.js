function $(id) { return document.getElementById(id) }
const ICON = {
  gold: '<circle cx="10" cy="10" r="8" fill="#ffc21f"/><circle cx="10" cy="10" r="5" fill="#ffe083"/>',
  wood: '<rect x="1" y="6" width="16" height="8" rx="4" fill="#b9793e"/><circle cx="15" cy="10" r="4" fill="#f0c78e"/><circle cx="15" cy="10" r="1.6" fill="#b9793e"/>',
  stone: '<path d="M2 16 4 7l6-4 7 5 1 8z" fill="#c3c8ce"/><path d="m4 7 6 2 7-1-7-5z" fill="#eef1f4"/>',
  food: '<path d="M10 19V6" stroke="#e5b53a" stroke-width="2"/><path d="M10 7c-1-3 0-5 0-6 1 2 1 4 0 6zm0 4C6 11 5 8 5 6c3 1 5 2 5 5zm0 0c4 0 5-3 5-5-3 1-5 2-5 5zm0 5c-4 0-5-3-5-5 3 1 5 2 5 5zm0 0c4 0 5-3 5-5-3 1-5 2-5 5z" fill="#ffd34d"/>',
  pop: '<circle cx="10" cy="6" r="4.4" fill="#f3c6a0"/><path d="M2 19c0-6 3-8 8-8s8 2 8 8z" fill="#ff7f96"/>',
  mood: '<circle cx="10" cy="10" r="8.5" fill="#b6ea7c"/><circle cx="7" cy="8" r="1.3" fill="#23401a"/><circle cx="13" cy="8" r="1.3" fill="#23401a"/><path d="M6 12c2 3 6 3 8 0" stroke="#23401a" stroke-width="1.6" fill="none"/>'
}
const icon = k => ICON[k] ? `<svg class="ic" viewBox="0 0 20 20" role="img" aria-label="${RNAME[k]}">${ICON[k]}</svg>` : `<img class="ic" src="${iconUrl[k] || ''}" alt="${ITEM[k].name}">`
const mine = () => W.realms[me]
const costHtml = c => `<div class="cost">${Object.entries(c).map(([k, v]) => { const h = Math.floor(haveOf(mine(), k)); return `<em class="${h < v ? 'no' : ''}">${icon(k)}${RES.includes(k) ? v : `${h}/${v}`}</em>` }).join('')}</div>`
const SET = { gfx: 'auto', sfx: 0.8, music: 0.35, sens: 1, shake: true, name: '', role: 0, hard: 1 }
try { Object.assign(SET, JSON.parse(localStorage.getItem('three-hills-set') || '{}')) } catch { }
const keepSet = () => { try { localStorage.setItem('three-hills-set', JSON.stringify(SET)) } catch { } }
const SAVE = 'three-hills-crown-save'
const loadStored = () => { try { const d = JSON.parse(localStorage.getItem(SAVE)); return d?.v === 3 ? d : null } catch { return null } }
const store = () => { try { localStorage.setItem(SAVE, JSON.stringify(saveWorld())) } catch { } }
let soloRun = false
const storeNow = () => { if (running && soloRun && net.role === 'solo' && !W.over && !isNight() && W.realms[me]?.alive) store() }
const dropSave = () => { try { localStorage.removeItem(SAVE) } catch { } }

const input = { x: 0, z: 0 }
let touchPlay = matchMedia('(pointer: coarse)').matches, attackHeld = false, over = false, storyT = 0

function toast(text, cls = '') {
  if (!running) return
  const d = document.createElement('div')
  d.textContent = text
  d.className = cls
  $('toasts').append(d)
  while ($('toasts').children.length > 3) $('toasts').firstChild.remove()
  setTimeout(() => d.remove(), 5000)
}
const floats = []
const FLOAT = { gold: '#ffd34d', wood: '#f0c78e', stone: '#e4e9ee', food: '#c8f08a', item: '#9fe8ff' }
function floatText(x, z, text, color) {
  if (floats.length > 16 || dist({ x, z }, camera.position) > 60) return
  const e = document.createElement('span')
  e.textContent = text
  e.style.color = color
  $('floats').append(e)
  floats.push({ e, x, y: hAt(x, z) + 2.4, z, t: 0 })
}
const tags = [0, 1, 2].map(() => { const e = document.createElement('span'); e.className = 'tag'; e.hidden = true; return e })
function place(e, x, y, z) {
  tmpV.set(x, y, z).project(camera)
  const ok = tmpV.z < 1
  e.hidden = !ok
  if (ok) e.style.transform = `translate(${(tmpV.x + 1) / 2 * innerWidth}px,${(1 - tmpV.y) / 2 * innerHeight}px) translate(-50%,-100%)`
}
function drawFloats(dt) {
  for (let i = floats.length - 1; i >= 0; i--) {
    const f = floats[i]
    f.t += dt
    if (f.t > 1.1) { f.e.remove(); floats.splice(i, 1); continue }
    place(f.e, f.x, f.y + f.t * 1.4, f.z)
    f.e.style.opacity = 1.5 - f.t * 1.4
  }
  tags.forEach((e, i) => {
    const h = W.heroes[i], o = h && objs.get(h.id)
    if (!running || !o || o.y === null || (i === me && !h.down) || !o.mesh.visible || dist(o, camera.position) > 70) { e.hidden = true; return }
    place(e, o.x, o.y + (h.down ? 1.3 : 2.05 * o.scale + 0.5), o.z)
    const r = W.realms[i]
    setText(e, h.down ? `${r.name || ROLES[i].short}: нужна помощь` : r.name || ROLES[i].short)
  })
}

let audio = null, busS = null, busM = null, noteAt = 0, noteN = 0
const SOUND = {
  chop: [[180, 0.07, 'square', 0.05]], stone: [[520, 0.05, 'triangle', 0.09]], hit: [[260, 0.06, 'sawtooth', 0.05]], hurt: [[110, 0.14, 'sawtooth', 0.08]], swish: [[340, 0.09, 'triangle', 0.04]],
  slam: [[90, 0.16, 'sawtooth', 0.12], [60, 0.2, 'triangle', 0.12]], bow: [[520, 0.05, 'triangle', 0.07], [300, 0.05, 'triangle', 0.04]], cast: [[660, 0.09, 'sine', 0.08], [990, 0.14, 'sine', 0.06]], blast: [[120, 0.22, 'sawtooth', 0.1], [70, 0.25, 'triangle', 0.1]],
  pick: [[660, 0.06, 'triangle', 0.08], [880, 0.09, 'triangle', 0.08]], whistle: [[1100, 0.12, 'sine', 0.05], [1500, 0.2, 'sine', 0.05]], cave: [[130, 0.3, 'sine', 0.12], [98, 0.5, 'sine', 0.12]], boss: [[73, 0.5, 'sawtooth', 0.09], [69, 0.7, 'sawtooth', 0.09]], ping: [[880, 0.1, 'sine', 0.08], [1174, 0.2, 'sine', 0.07]],
  spin: [[300, 0.12, 'sawtooth', 0.06], [480, 0.16, 'sawtooth', 0.05]], horn: [[147, 0.35, 'sawtooth', 0.06], [196, 0.5, 'sawtooth', 0.06]],
  dawn: [[392, 0.15, 'triangle', 0.08], [523, 0.15, 'triangle', 0.08], [659, 0.3, 'triangle', 0.08]], build: [[220, 0.08, 'square', 0.06], [330, 0.1, 'square', 0.06]],
  win: [[392, 0.18, 'triangle', 0.1], [523, 0.18, 'triangle', 0.1], [659, 0.18, 'triangle', 0.1], [784, 0.5, 'triangle', 0.1]], lose: [[294, 0.3, 'triangle', 0.1], [233, 0.3, 'triangle', 0.1], [175, 0.7, 'triangle', 0.1]]
}
function wakeAudio() {
  try {
    if (!audio) { audio = new AudioContext(); busS = audio.createGain(); busM = audio.createGain(); busS.connect(audio.destination); busM.connect(audio.destination) }
    audio.resume()
    volume()
  } catch { }
}
function volume() { if (audio) { busS.gain.value = SET.sfx; busM.gain.value = SET.music } }
function tone(f, t, d, type, v, bus, fall) {
  const o = audio.createOscillator(), g = audio.createGain()
  o.type = type
  o.frequency.setValueAtTime(f, t)
  if (fall) o.frequency.exponentialRampToValueAtTime(f / 2, t + d)
  g.gain.setValueAtTime(v, t)
  g.gain.exponentialRampToValueAtTime(0.0005, t + d)
  o.connect(g).connect(bus)
  o.start(t); o.stop(t + d)
}
const heard = {}
function sfx(name, x = 0, z = 0) {
  if (!audio || !SET.sfx || !SOUND[name]) return
  let k = 1
  if (x || z) { k = 1 - Math.hypot(x - camera.position.x, z - camera.position.z) / 55; if (k <= 0.05) return }
  let t = audio.currentTime
  if (t - (heard[name] || -1) < 0.06) return
  heard[name] = t
  for (const [f, d, type, v] of SOUND[name]) { tone(f, t, d, type, v * k, busS, ['chop', 'hit', 'slam', 'blast'].includes(name)); t += d * 0.8 }
}
function music() {
  if (!audio || !SET.music || audio.state !== 'running') return
  const now = audio.currentTime
  if (noteAt < now) noteAt = now + 0.2
  if (noteAt > now + 0.4) return
  const place = running ? zoneOf(heroOf(me)) : 0, dark = running && (place === 1 || (!place && isNight())), scale = dark ? [146.8, 174.6, 196, 220, 261.6] : [[293.7, 329.6, 392, 440, 523.3], [261.6, 293.7, 349.2, 392, 466.2], [220, 261.6, 293.7, 329.6, 392]][running ? me : menuCam.role]
  if (noteN % 16 === 0) for (const m of [0.5, 0.75]) tone(scale[0] * m, noteAt, 5.5, 'sine', 0.05, busM)
  if (Math.random() < (dark ? 0.3 : 0.6)) { const f = scale[Math.floor(Math.random() * 5)] * (Math.random() < 0.25 ? 2 : 1); tone(f, noteAt, 1.6, 'triangle', 0.055, busM); tone(f * 2, noteAt, 0.5, 'sine', 0.02, busM) }
  noteN++
  noteAt += dark ? 0.62 : 0.42
}

const setText = (e, t) => { if (e.textContent !== t) e.textContent = t }
const setHtml = (e, t) => { if (e._h !== t) { e._h = t; e.innerHTML = t } }

function onEvent(e) {
  const [k, a, b, c, d] = e
  if (k === 'toast') toast(b, c)
  else if (k === 'sfx') sfx(d, b, c)
  else if (k === 'float') floatText(b, c, d, FLOAT[e[5]])
  else if (k === 'ouch') { shake = 0.18; sfx('hurt') }
  else if (k === 'puff') { puff(a, b, ['#e8d6a0', '#3a2a5a', '#b5a58a'][c], c === 2 ? 22 : 7, c === 2 ? 2.4 : 1); if (c === 2) sfx('blast', a, b) }
  else if (k === 'chop') { const n = W.nature[a]; n.wob = 0.3; fallSet.add(n); if (dist(n, camera.position) < 45) { sfx(n.kind === 'rock' ? 'stone' : 'chop', n.x, n.z); if (n.kind === 'rock') sparks(n.x, hAt(n.x, n.z) + 1, n.z, '#d9d2c4', 3, 3, 0.1, 1) } }
  else if (k === 'nat') { const n = W.nature[a]; n.fall = 0; fallSet.add(n) }
  else if (k === 'for') forageAt = 0
  else if (k === 'built') { puff(a, b, '#e8d6a0', 18, 2.2); sfx('build', a, b) }
  else if (k === 'shot') addShot(a, b, c, d, e[5], e[6], e[7], e[8], e[9])
  else if (k === 'boom') {
    const col = { fire: '#ff8a2a', frost: '#bfeaff', dark: '#9a3cff', quake: '#e8c890', stars: '#bfe0ff', bomb: '#ffb04a' }[d] || '#ffb04a'
    wave(a, b, c * 1.15, col); light(a, b, col, 70); puff(a, b, d === 'quake' ? '#b5a07a' : col, 14, c * 0.4, 0.5, 2); sparks(a, hAt(a, b) + 0.6, b, col, 16, 8, 0.16)
    sfx('blast', a, b); if (Math.hypot(a - camera.position.x, b - camera.position.z) < 25) shake = 0.25
  }
  else if (k === 'spark') { const y = hAt(a, b) + 1.2; sparks(a, y, b, '#ffd9a0', 7, 4, 0.1); puff(a, b, '#ffffff', 2, 0.6, 1.2) }
  else if (k === 'stars') { wave(a, b, 6.8, '#8fb8ff', 0.8); for (let i = 0; i < 9; i++) { const q = i * 2.4, r = Math.sqrt(i) * 2.1, x = a + Math.cos(q) * r, z = b + Math.sin(q) * r; addShot('stars', x - 7, z - 4, 0, x, z, 0, 0.42, 0.3, 0.12 + i * 0.09, hAt(a, b) + 24) } }
  else if (k === 'quake' || k === 'spin') { wave(a, b, k === 'spin' ? 5.4 : 7.4, k === 'spin' ? '#ffe9b0' : '#ffb060'); if (k === 'spin') { const o = objs.get(c); if (o) o.spin = 0.45 } else { puff(a, b, '#b5a07a', 16, 2, 0.3, 1.4); shake = 0.35 } }
  else if (k === 'heal') for (let i = 0; i < 16; i++) emit(a + rnd(-0.7, 0.7), hAt(a, b) + rnd(0, 1.8), b + rnd(-0.7, 0.7), '#8fff9a', 0.16, 1, 0, 1.3, 0, 0, 3, 0.9, 0)
  else if (k === 'mend') { const y = hAt(a, b), l = Math.hypot(a - c, b - d); for (let i = 0; i < 12; i++) emit(a + rnd(-0.5, 0.5), y + rnd(0, 1.7), b + rnd(-0.5, 0.5), '#ffe58a', 0.14, 0.9, 0, 1.2, 0, 0, 3, 0.9, 0); for (let i = 0; i < l * 2; i++) { const q = i / (l * 2); emit(mix(c, a, q), mix(hAt(c, d) + 2, y + 1.2, q), mix(d, b, q), '#ffe58a', 0.09, 0.4, 0, 0.3, 0, 0, 3, 0.8, 0) } }
  else if (k === 'chest') { const y = hAt(a, b) + 0.7, col = ['#ffcf4a', '#9fe0ff', '#ffb0a0'][c]; for (let i = 0; i < 26 + c * 14; i++) emit(a, y, b, i % 3 ? '#ffd76a' : col, 0.13, 1.3, rnd(-1.6, 1.6), rnd(2, 5), rnd(-1.6, 1.6), 5, 3.4, 0.9, 0); light(a, b, '#ffc24a', 50); sfx('win', a, b); forageAt = 0 }
  else if (k === 'door') { if (a === me) { closePanel(); look.yaw = b ? 0 : HILLS[me].face + Math.PI; look.pitch = 0.16 } }
  else if (k === 'duel') { if (a === me || b === me) { closePanel(); look.yaw = a === me ? -Math.PI / 2 : Math.PI / 2; look.pitch = 0.14; $('story').hidden = true; storyT = 0 } }
  else if (k === 'duelend') { if (a === me || b === me) { sfx(a === me ? 'win' : 'lose'); look.yaw = HILLS[me].face + Math.PI; story(a === me ? 'Победа в Вальхалле' : 'Поражение в Вальхалле', a === me ? 'Залы павших запомнят твой удар.' : 'Валькирии вернули тебя домой. Завтра можно попробовать снова.') } }
  else if (k === 'chapter') { story(CHAPTERS[b].name, STORY[me][b]); sfx('win') }
  else if (k === 'ping') { addPing(b, c, d); sfx('ping') }
  else if (k === 'morning') { if (net.role === 'solo' && running) store(); mapImg = null }
  else if (k === 'end') showEnd(a)
}
function story(name, text) {
  if (!text) return
  $('story').firstElementChild.textContent = name
  $('story').lastElementChild.textContent = text
  $('story').hidden = false
  storyT = 10
}

function hud() {
  const r = mine(), h = heroOf(me), k = rates(r), bag = (n, low) => low ? 'low' : ''
  if (r.alive) {
    const chip = j => { const d = Math.round(k[j] * DAY); return `<div class="${bag(0, k[j] < 0 && r[j] < 25)}">${icon(j)}${Math.floor(r[j])}<small>${d >= 0 ? '+' : ''}${d} в день</small></div>` }
    setHtml($('res'), RES.map(chip).join('') + `<div class="${bag(0, freeHands(r) < 1)}">${icon('pop')}${r.pop}/${popCap(r)}<small>${r.pop < workNeed(r) ? 'не хватает рук' : 'свободны ' + freeHands(r)}</small></div><div class="${bag(0, r.mood < 35)}">${icon('mood')}${Math.round(r.mood)}<small>${r.mood < 26 ? 'бунт' : r.mood < 45 ? 'ропщут' : 'довольны'}</small></div>`)
  } else setHtml($('res'), '<div>Твой холм пал. Ты смотришь за игрой</div>')
  setText($('dayname'), `${SEASONS[season()]}, день ${W.day}`)
  $('daybar').firstElementChild.style.left = `calc(${W.t * 100}% - 2px)`
  const w = daysToWinter()
  setText($('winter'), isNight() ? (W.day % 5 ? 'Ночь, держи оборону' : 'Ночь босса') : w ? `До зимы: ${w} дн.` : 'Зима, береги дерево')
  const c = CHAPTERS[Math.min(r.chapter, CHAPTERS.length - 1)]
  $('goal').hidden = !r.alive
  setHtml($('goal'), `<small>${c.name}</small>${r.chapter === 0 && r.chopped < 4 ? `Подойди к дереву и ${touchPlay ? 'нажми «Рубить»' : 'нажми E'}, топор у тебя в сумке` : c.goal}${r.chapter === 3 ? `. Нанято: ${r.hired}` : r.chapter === 6 ? `. Есть: ${r.shards}` : ''}`)
  const [hp, max] = net.role === 'client' ? W.bar || [1, 1] : [Math.ceil(h.hp), h.max]
  $('low').hidden = $('acts').hidden = !r.alive
  $('life').querySelector('i').style.transform = `scaleX(${clamp(hp / max, 0, 1)})`
  setText($('life').firstElementChild, h.down ? `Без сил, замок через ${Math.ceil(net.role === 'client' ? r.rest || 0 : h.down)} с` : `${ROLES[me].short}: ${Math.max(0, hp)} из ${max}`)
  setHtml($('belt'), r.inv.map((q, i) => `<button type="button" data-i="${i}" class="cell${i === r.sel ? ' on' : ''}" aria-label="${q ? ITEM[q.i].name : 'Пусто'}, ячейка ${i + 1}">${q ? `<img src="${iconUrl[q.i]}" alt="">${q.n > 1 ? `<b>${q.n}</b>` : ''}` : ''}<i>${i + 1}</i></button>`).join('') + '<button type="button" id="bpack">Сумка<kbd>I</kbd></button>')
  setHtml($('bmode'), (r.mode === 'follow' ? 'Войско за мной' : 'Войско у замка') + '<kbd>F</kbd>')
  $('bmode').hidden = !r.armyN || zoneOf(h) > 1
  setHtml($('bspin'), (r.spec > 0 ? Math.ceil(r.spec) + ' с' : ROLES[me].special) + '<kbd>Пробел</kbd>')
  $('bspin').disabled = r.spec > 0
  const m = W.mounts[me], close = m && dist(m, h) < 4.2
  $('bride').hidden = !!h.down || away(h)
  setHtml($('bride'), (h.ride ? 'Слезть' : close ? 'Сесть верхом' : 'Позвать зверя') + '<kbd>H</kbd>')
  const t = nearThing(), b = $('buse')
  b.hidden = !t
  ring.visible = !!t
  if (t) {
    setHtml(b, t.label + '<kbd>E</kbd>')
    ring.position.set(t.o.x, hAt(t.o.x, t.o.z) + 0.16, t.o.z)
    ring.scale.setScalar(t.r)
  }
  const boss = W.ents.find(u => MOB[u.k].boss && u.hp > 0 && dist(u, h) < 60)
  const fight = W.duel && (W.duel.a === me || W.duel.b === me) ? W.duel : null
  $('boss').hidden = !boss && !fight
  if (fight) $('goal').hidden = true
  if (fight) {
    const j = fight.a === me ? fight.b : fight.a, g = heroOf(j)
    setText($('boss').firstElementChild, fight.wait > 0 ? `Бой через ${Math.ceil(fight.wait)}` : `${W.realms[j].name || ROLES[j].short}, осталось ${Math.ceil(fight.left)} с`)
    $('boss').querySelector('i').style.transform = `scaleX(${clamp(g.hp / g.max, 0, 1)})`
  } else if (boss) { setText($('boss').firstElementChild, MOB[boss.k].name); $('boss').querySelector('i').style.transform = `scaleX(${clamp(boss.hp / boss.max, 0, 1)})` }
  drawMini()
}
function nearThing() {
  const h = heroOf(me), r = mine()
  if (!r.alive || h.down || h.hp <= 0) return null
  let best = null, bd = 3.4
  const test = (o, rad, label, run) => { const d = dist(h, o) - rad; if (d < bd) { bd = d; best = { o, r: rad + 0.9, label, run } } }
  for (const o of W.heroes) if (o !== h && o.down && W.realms[o.team].alive) test(o, 0.6, 'Поднять на ноги', () => send('revive', o.team))
  if (best) return best
  const zone = zoneOf(h)
  if (zone === 3) return null
  if (zone === 2) {
    const spot = (k, label, run) => { const [x, z, rad] = HALL_SPOT[k]; test({ x: HALL(me).x + x, z }, rad, label, run) }
    bd = 1.6
    spot('exit', 'Выйти из замка', () => send('enter'))
    spot('throne', 'Править', openCastle(0))
    spot('forge', 'Мастерская', () => openPanel(panelPack))
    spot('chest', 'Сундук замка', () => openPanel(panelPack))
    spot('army', 'Нанять бойцов', openCastle(1))
    spot('portal', 'Врата Вальхаллы', () => openPanel(panelDuel))
    spot('feast', 'Устроить пир', () => { if (r.mood >= 100) toast('Народ и так счастлив'); else if (!canPay(r, FEAST)) toast('На пир нужно 30 еды и 15 золота', 'bad'); else { send('feast'); toast('Пир удался, настроение +20', 'good') } })
    return best
  }
  if (zone === 1) test({ x: CAVE.x - 1, z: CAVE.z }, 2.5, 'Выйти наружу', () => send('cave'))
  else {
    test(CAVE_IN, 2.6, 'Спуститься в пещеру', () => send('cave'))
    const open = openPlots(r)
    for (const p of r.plots) {
      if (p.type) test(p, 3, BUILD[p.type].name, () => openPanel(panelBuilding(p)))
      else if (p.was) test(p, 3, `Руины: ${BUILD[p.was].name}`, () => openPanel(panelRuin(p)))
      else if (p.k < open) test(p, 3, 'Строить', () => openPanel(panelBuild(p)))
      else if (p.k < open + 4) test(p, 3, 'Купить землю', openCastle(2))
    }
    for (const q of r.wall.seg) if (isGate(q) || (q.hp < q.max && dist(h, q) < 6)) test(q, 2.4, !r.wall.lvl ? 'Построить стены' : q.hp < q.max ? 'Чинить стены' : WALLS[r.wall.lvl].names[me], openCastle(2))
    test(front(me, CASTLE_R), 2.4, 'Войти в замок', () => send('enter'))
    test(HILLS[me], CASTLE_R, 'Мой замок', openCastle(0))
    for (const o of W.realms) if (o !== r && o.alive) test(HILLS[o.i], CASTLE_R, ROLES[o.i].castle, () => openPanel(panelRealm(o.i)))
  }
  if (best) return best
  bd = 3.4
  for (const f of W.forage) if (f.on) test(f, f.k === 'chest' ? 0.9 : 0.4, f.k === 'chest' ? `Открыть: ${LOOT[f.tier].name.toLowerCase()}` : FORAGE[f.k].name, () => { heroOf(me).atk++; send('gather', f.id) })
  if (best || zone) return best
  bd = 0.3
  for (const n of W.nature) if (n.hp > 0) test(n, reachOf(n), GAIN[n.kind].act, () => { send('work', n.id); if (net.role === 'client' && n.kind !== 'bush' && axeAt(r) >= 0) r.sel = axeAt(r) })
  if (best) best.r = 1.9
  return best
}

let mapImg = null
function landData(n) {
  const out = new Float32Array(n * n * 5)
  for (let j = 0, v = 0; j < n; j++) for (let i = 0; i < n; i++, v += 5) {
    const x = (i / n - 0.5) * 420, z = (j / n - 0.5) * 420, h = hAt(x, z)
    out.set([h, clamp(1 + (h - hAt(x - 2, z - 2)) * 0.16, 0.6, 1.35), gridAt(x, z, 2), gridAt(x, z, 3), gridAt(x, z, 1)], v)
  }
  return out
}
function mapImage() {
  if (mapImg) return mapImg
  const n = 420, c = document.createElement('canvas'), x = c.getContext('2d'), im = x.createImageData(n, n), s = season(), land = cached('land', () => landData(n)), base = [[104, 150, 62], [92, 138, 52], [164, 122, 58], [206, 216, 224]][s]
  c.width = c.height = n
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const v = (j * n + i) * 5, h = land[v], sh = land[v + 1], b1 = land[v + 2], b2 = land[v + 3], road = land[v + 4], k = (j * n + i) * 4
    let q = [mix(mix(base[0], 92, b1 * 0.5), 168, b2 * 0.4), mix(mix(base[1], 150, b1 * 0.5), 128, b2 * 0.4), mix(mix(base[2], 150, b1 * 0.5), 60, b2 * 0.4)]
    if (h < WATER_Y) q = s === 3 ? [178, 208, 226] : [58, 128, 160]
    else if (road > 0.3) q = [206, 176, 128]
    if (h > 22) q = [150, 146, 150]
    if (h > 46) q = [226, 230, 238]
    for (let t = 0; t < 3; t++) im.data[k + t] = q[t] * sh
    im.data[k + 3] = 255
  }
  x.putImageData(im, 0, 0)
  const dot = (o, r, col) => { x.fillStyle = col; x.beginPath(); x.arc((o.x / 420 + 0.5) * n, (o.z / 420 + 0.5) * n, r, 0, 7); x.fill() }
  for (const o of W.nature) if (o.kind === 'tree' && o.hp > 0) dot(o, 2.3, s === 3 ? '#8fa7b0' : ['#3d6b2a', '#4d7a33', '#2f5c3a'][o.v])
  for (const o of W.nature) if (o.kind === 'rock') dot(o, 1.6, '#c9c4bc')
  dot({ x: 0, z: 0 }, 9, '#4b3a66'); dot({ x: 0, z: 0 }, 4, '#9a5cff')
  return mapImg = c
}
function drawBlips(c, put, k, full) {
  const dot = (o, r, col, line) => { const [x, y] = put(o); c.fillStyle = col; c.beginPath(); c.arc(x, y, r * k, 0, 7); c.fill(); if (line) { c.lineWidth = 2 * k; c.strokeStyle = line; c.stroke() } }
  dot(CAVE_IN, 3.4, '#15101f', '#62d5ff')
  for (const r of W.realms) if (r.wall.lvl) {
    const [x, y] = put(HILLS[r.i]), R = Math.abs(put({ x: HILLS[r.i].x + WALL_R, z: 0 })[0] - x)
    c.strokeStyle = TEAM[r.i]; c.lineWidth = (1.2 + r.wall.lvl * 0.7) * k
    for (const q of r.wall.seg) if (q.hp > 0) { c.beginPath(); c.arc(x, y, R, Math.PI / 2 - q.a - ARC * 0.92, Math.PI / 2 - q.a + ARC * 0.92); c.stroke() }
  }
  for (const r of W.realms) { const own = ownerOf(r.i); dot(HILLS[r.i], 7, own < 0 ? '#2a2440' : TEAM[own], '#fff7ee') }
  for (const u of W.ents) {
    if (u.dead || u.hid || away(u) || u.k === 'worker' || (u.k === 'mount' && (u.team !== me || heroOf(me).ride))) continue
    if (u.k === 'hero') { if (u.team !== me && W.realms[u.team].alive) dot(u, 4, TEAM[u.team], u.down ? '#ff5a4a' : '#ffd34d'); continue }
    if (MOB[u.k].boss) dot(u, 5, '#7a1030', '#ff5a4a')
    else if (u.k === 'mount') dot(u, 2.4, '#ffd34d')
    else if (u.team < 3 ? (u.team === me || full) : dist(u, heroOf(me)) < 75) dot(u, 2, u.team === me ? '#ffffff' : u.team < 3 ? TEAM[u.team] : '#ff4a3a')
  }
  for (const p of pings) { const [x, y] = put(p); c.strokeStyle = '#fff'; c.lineWidth = 2.5 * k; c.beginPath(); c.arc(x, y, (5 + (p.t * 9) % 9) * k, 0, 7); c.stroke(); dot(p, 3, TEAM[p.team], '#fff') }
  for (const d of W.drops) if (d.i === 'shard') dot(d, 4, '#ffd34d', '#fff')
}
function meArrow(c, x, y, k) {
  c.save(); c.translate(x, y); c.rotate(-look.yaw); c.beginPath(); c.moveTo(0, -9 * k); c.lineTo(6 * k, 7 * k); c.lineTo(0, 3.5 * k); c.lineTo(-6 * k, 7 * k); c.closePath()
  c.fillStyle = '#ffd34d'; c.strokeStyle = '#390819'; c.lineWidth = 2.4 * k; c.stroke(); c.fill(); c.restore()
}
const mapSpot = h => [h, CAVE_IN, HILLS[hallOf(h.x)], HILLS[me]][zoneOf(h)]
const caveMap = () => cached('cavemap', () => {
  const c = document.createElement('canvas'), x = c.getContext('2d'), im = x.createImageData(280, 260)
  for (let j = 0, k = 0; j < 260; j++) for (let i = 0; i < 280; i++, k += 4) {
    const d = caveEdge(CAVE.x - 16 + i / 2, CAVE.z - 56 + j / 2), q = d < 0 ? [112, 104, 150] : d < 1.2 ? [58, 50, 88] : [24, 18, 38]
    im.data.set([...q, 255], k)
  }
  c.width = 280; c.height = 260
  x.putImageData(im, 0, 0)
  return c
})
function drawCave(c, h) {
  const s = 2.4, dot = (o, r, col, line) => { c.fillStyle = col; c.beginPath(); c.arc(104 + (o.x - h.x) * s, 104 + (o.z - h.z) * s, r, 0, 7); c.fill(); if (line) { c.lineWidth = 3; c.strokeStyle = line; c.stroke() } }
  c.fillStyle = '#181226'; c.fillRect(0, 0, 208, 208)
  c.drawImage(caveMap(), 104 + (CAVE.x - 16 - h.x) * s, 104 + (CAVE.z - 56 - h.z) * s, 140 * s, 130 * s)
  dot(CAVE, 9, '#6d9a4a', '#fff7ee')
  for (const f of W.forage) if (f.on && f.x > 500 && dist(f, h) < 42) dot(f, f.k === 'chest' ? 7 : 4, f.k === 'chest' ? ['#c98a4a', '#cfd8e2', '#ffd34d'][f.tier] : f.k === 'crystal' ? '#62d5ff' : '#b9a08a', f.k === 'chest' ? '#390819' : '')
  for (const u of W.ents) if (!u.dead && !u.hid && u.team !== me && inCave(u) && dist(u, h) < 42) dot(u, 5, u.team < 3 ? TEAM[u.team] : '#ff4a3a')
  meArrow(c, 104, 104, 1.8)
}
function drawMini() {
  const c = $('map').getContext('2d'), at = heroOf(focusRealm()), h = mapSpot(at), r = 72, s = 208 / (r * 2)
  if (inCave(at)) return drawCave(c, at)
  c.fillStyle = '#6d6a70'; c.fillRect(0, 0, 208, 208)
  c.drawImage(mapImage(), 104 - (h.x + 210) * s, 104 - (h.z + 210) * s, 420 * s, 420 * s)
  drawBlips(c, o => [104 + (o.x - h.x) * s, 104 + (o.z - h.z) * s], 1.7)
  c.font = '800 26px "Alegreya Sans",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'
  for (const q of W.realms) { const o = HILLS[q.i], d = dist(o, h); if (d < r) continue; const a = Math.atan2(o.x - h.x, o.z - h.z), x = 104 + Math.sin(a) * 88, y = 104 + Math.cos(a) * 88; c.fillStyle = TEAM[ownerOf(q.i)] || '#2a2440'; c.beginPath(); c.arc(x, y, 10, 0, 7); c.fill(); c.lineWidth = 3; c.strokeStyle = '#fff7ee'; c.stroke() }
  meArrow(c, 104, 104, 1.8)
}
function drawBig() {
  const e = $('bigmap')
  if (!e) return
  const n = e.width, c = e.getContext('2d'), s = n / 420, put = o => [(o.x + 210) * s, (o.z + 210) * s], k = n / 620
  c.drawImage(mapImage(), 0, 0, n, n)
  drawBlips(c, put, k, true)
  c.textAlign = 'center'; c.textBaseline = 'middle'
  const say = (o, t, dy, size = 17) => { const [x, y] = put(o); c.font = `800 ${size * k}px "Alegreya Sans",sans-serif`; c.lineWidth = 4 * k; c.strokeStyle = '#390819'; c.lineJoin = 'round'; c.strokeText(t, x, y + dy * k); c.fillStyle = '#fff7ee'; c.fillText(t, x, y + dy * k) }
  for (const r of W.realms) { const rel = r.i === me ? '' : !r.alive || r.vassal ? '' : W.war[me][r.i] ? ', война' : W.ally[me][r.i] ? ', союз' : ', мир'; say(HILLS[r.i], ROLES[r.i].castle, 19); say(HILLS[r.i], (r.name || ROLES[r.i].short) + rel, 36, 15) }
  say({ x: 0, z: 0 }, 'Разлом', 22); say(CAVE_IN, 'Пещера', -16, 15); say(LAKE, 'Озеро', 4, 15)
  const h = mapSpot(heroOf(focusRealm())), [x, y] = put(h)
  meArrow(c, x, y, 1.2 * k)
}

let panelFn = null, acts = {}, panelHtml = '', pressing = false
const paused = () => net.role === 'solo' && (!!panelFn || !running)
function openPanel(fn) {
  panelFn = fn
  input.x = input.z = 0
  keys.clear(); endStick(); attackHeld = false
  if (document.pointerLockElement) { freed = true; document.exitPointerLock() }
  $('panel').hidden = false
  $('pclose').hidden = false
  $('pbox').className = fn.wide || ''
  $('pbox').scrollTop = 0
  panelHtml = ''
  drawPanel()
  $('pclose').focus()
}
function drawPanel() {
  if (!panelFn) return
  acts = {}
  const [name, html] = panelFn()
  if (!panelFn) return
  setText($('ptitle'), name)
  if (html !== panelHtml && !pressing) {
    const id = document.activeElement?.id
    panelHtml = html
    $('pbody').innerHTML = html
    if (id && $(id)) $(id).focus()
  }
  if ($('bigmap')) drawBig()
}
function closePanel() {
  if (over) return
  $('panel').hidden = true
  panelFn = null
}
const btn = (id, text, ok, fn, extra = '') => { acts[id] = fn; return `<button type="button" id="${id}" ${ok ? '' : 'disabled'} ${extra}>${text}</button>` }
const row = (name, info, cost, button, pic = '') => `<div class="row">${pic}<div><b>${name}</b><span>${info}</span>${cost ? costHtml(cost) : ''}</div>${button}</div>`
const act = (...a) => () => send(...a)

const panelBuild = p => () => {
  const r = mine()
  if (p.type || p.was || p.k >= openPlots(r)) { setTimeout(closePanel); return ['', ''] }
  return ['Что построить?', `<p>Свободных рук: ${freeHands(r)} из ${r.pop}. Ферме, лесопилке, каменоломне и рынку нужно по 2 работника. Без лесопилки и каменоломни дерево и камень добываешь ты сам своим топором.</p><div class="list">${Object.entries(BUILD).map(([k, b]) => row(b.name, b.info, b.cost, btn('b-' + k, 'Строить', canPay(r, b.cost), act('build', p.k, k)))).join('')}</div>`]
}
const panelBuilding = p => () => {
  if (!p.type) { setTimeout(closePanel); return ['', ''] }
  const r = mine(), b = BUILD[p.type], c = upCost(p), rep = { wood: Math.ceil((p.max - p.hp) / 7) }
  return [`${b.name}, уровень ${p.lvl}`, `<p>${b.info} Прочность ${Math.ceil(p.hp)} из ${p.max}.</p><div class="list">${p.lvl < 3 ? row('Улучшить', `Уровень ${p.lvl + 1}: отдача больше, стены крепче.`, c, btn('b-up', 'Улучшить', canPay(r, c), act('up', p.k))) : row('Высший уровень', 'Лучше уже не бывает.', null, '')}${p.hp < p.max ? row('Починить', 'Вернуть полную прочность.', rep, btn('b-rep', 'Починить', canPay(r, rep), act('fix', p.k))) : ''}${row('Снести', 'Останутся руины. Их можно восстановить на том же уровне или расчистить.', null, btn('b-del', 'Снести', true, act('raze', p.k)))}</div>`]
}
const panelRuin = p => () => {
  if (!p.was) { setTimeout(closePanel); return ['', ''] }
  const r = mine(), c = ruinCost(p)
  return [`Руины: ${BUILD[p.was].name}`, `<p>Здесь стояла постройка ${p.wasLvl} уровня. Восстановить её вдвое дешевле, чем строить заново.</p><div class="list">${row('Восстановить', `Сразу вернётся ${p.wasLvl} уровень с полной прочностью.`, c, btn('u-back', 'Восстановить', canPay(r, c), act('restore', p.k)))}${row('Расчистить', 'Участок станет пустым, можно строить другое.', null, btn('u-clear', 'Расчистить', true, act('clear', p.k)))}</div>`]
}
const FEAST = { food: 30, gold: 15 }
let castleTab = 0
const openCastle = t => () => { castleTab = t; openPanel(panelCastle) }
const CASTLE_TABS = [
  r => {
    const rep = { stone: 20 }, max = CASTLE_HP[r.clvl], cc = castleCost(r), far = zoneOf(heroOf(me)) !== 2
    return `<p>Прочность ${Math.ceil(r.hp)} из ${max}. Настроение ${Math.round(r.mood)}, стремится к ${clamp(Math.round(moodTarget(r)), 0, 100)}. Ниже 26 начнётся бунт, при 0 тебя свергнут.</p>
<h3>Налоги</h3><div class="seg">${['Низкие', 'Обычные', 'Высокие'].map((t, i) => btn('t-' + i, t, true, act('tax', i), `aria-pressed="${r.tax === i}"`)).join('')}</div>
<h3>Дела замка</h3><div class="list">${far ? row('Войти внутрь', 'Тронный зал, кузня, сундук и врата Вальхаллы.', null, btn('c-in', 'Войти', dist(heroOf(me), HILLS[me]) < CASTLE_R + 6, act('enter'))) : ''}${row('Мастерская и сундук', 'Оружие, доспехи, зелья и хранение вещей.', null, btn('c-pack', 'Открыть', true, () => openPanel(panelPack)))}${row('Пир для народа', 'Настроение +20 сразу.', FEAST, btn('c-feast', 'Устроить', canPay(r, FEAST) && r.mood < 100, act('feast')))}${r.clvl < 3 ? row(`Замок ${r.clvl + 1} уровня`, `Крепче стены, сильнее залпы, +4 места для жителей. Новый боец: ${TROOPS[ROSTER[me].find(k => TROOPS[k].lvl === r.clvl + 1)].names[me].toLowerCase()}.`, cc, btn('c-up', 'Улучшить', canPay(r, cc), act('castle'))) : ''}${r.hp < max ? row('Починить замок', 'Прочность +150.', rep, btn('c-rep', 'Починить', canPay(r, rep), act('repair'))) : ''}</div>`
  },
  r => {
    const cap = armyCap(r), n = armyUse(r), why = !cap ? 'Сначала построй казарму.' : n >= cap ? 'Казармы полны: улучши или построй ещё.' : r.pop <= 2 ? 'Слишком мало жителей.' : 'Каждый боец уходит из числа жителей.'
    const auto = [['', 'Выключена'], ['same', 'Таких же'], ['mix', 'Пополам'], ...ROSTER[me].filter(k => TROOPS[k].lvl <= r.clvl).map(k => [k, TROOPS[k].names[me]])]
    return `<h3>Занято мест: ${n} из ${cap}</h3><p>${why}</p><div class="list">${ROSTER[me].map(k => { const t = TROOPS[k], shut = t.lvl > r.clvl; return row(t.names[me], `${t.info[me]}${t.size > 1 ? ' Занимает 2 места.' : ''}`, t.cost, btn('h-' + k, shut ? `Замок ${t.lvl} ур.` : 'Нанять', mayHire(r, k) && canPay(r, t.cost), act('hire', k))) }).join('')}</div>
<h3>Автопокупка после боя</h3><p>Когда бой стихнет, казарма сама наймёт замену павшим за обычную цену. Кого брать?</p><div class="seg">${auto.map(([k, t]) => btn('a-' + (k || 'off'), t, true, act('auto', k), `aria-pressed="${(r.auto || '') === k}"`)).join('')}</div>`
  },
  r => {
    const lvl = r.wall.lvl, next = WALLS[lvl + 1], whole = r.wall.seg.filter(q => q.hp > 0).length, fix = lvl && wallMissing(r) > 0 ? wallFix(r) : null, land = LAND_COST[r.land], ruins = r.plots.filter(p => p.was)
    return `<h3>Стены${lvl ? `: ${WALLS[lvl].names[me].toLowerCase()}, уровень ${lvl} из 3` : ''}</h3>${lvl ? `<p>Целых участков: ${whole} из ${WALL_N}. Ворота сами открываются своим и союзникам.</p>` : '<p>Стена окружит весь город. В ней четверо ворот, они открываются только своим и союзникам.</p>'}<div class="list">${next ? row(next.names[me], next.info, next.cost, btn('w-up', lvl ? 'Улучшить' : 'Построить', canPay(r, next.cost), act('wall'))) : row('Высший уровень', 'Крепче стен на холмах нет.', null, '')}${fix ? row('Починить стены', 'Закрыть проломы и вернуть полную прочность.', fix, btn('w-fix', 'Починить', canPay(r, fix), act('wallfix'))) : ''}</div>
<h3>Земля: участков ${openPlots(r)} из ${PLOTS}</h3><div class="list">${land ? row('Купить землю', 'Ещё 4 участка под постройки вокруг города.', land, btn('l-buy', 'Купить', canPay(r, land), act('land'))) : row('Вся земля твоя', 'Дальше начинаются дикие места.', null, '')}</div>${ruins.length ? `<h3>Руины</h3><div class="list">${ruins.map(p => row(`${BUILD[p.was].name}, уровень ${p.wasLvl}`, 'Вернётся на прежний уровень.', ruinCost(p), btn('q-' + p.k, 'Восстановить', canPay(r, ruinCost(p)), act('restore', p.k)))).join('')}</div>` : ''}`
  }
]
function panelCastle() {
  const r = mine()
  return [`${ROLES[me].castle}, уровень ${r.clvl}`, `<div class="seg tabs">${['Замок', 'Войско', 'Стены и земля'].map((t, i) => btn('c-tab' + i, t, true, () => { castleTab = i; $('pbox').scrollTop = 0 }, `aria-pressed="${castleTab === i}"`)).join('')}</div>${CASTLE_TABS[castleTab](r)}`]
}
const duelRow = j => {
  const r = mine(), o = W.realms[j], bar = duelBar(r, o), asked = W.dare[j][me], sent = W.dare[me][j]
  return row(asked ? 'Принять вызов' : `Дуэль: ${o.name || ROLES[j].short}`, bar || (asked ? 'Соперник ждёт тебя в Вальхалле.' : sent ? 'Вызов отправлен, ждём ответа.' : `Победитель берёт до ${DUEL.gold} золота${r.valor < DUEL.valor ? ` и +${DUEL.hp} здоровья навсегда` : ''}.`), null, btn('v-duel' + j, asked ? 'Принять' : 'Вызвать', !bar && (asked || !sent), act('duel', j)), `<span class="seal" style="background:${TEAM[j]}"></span>`)
}
function panelDuel() {
  const r = mine()
  return ['Вальхалла', `<p>Зал павших открыт днём. Вы бьётесь один на один, без войска и зверей, раз в день. Проигравший не погибает, а возвращается домой.</p><p>Твоих побед: ${r.valor} из ${DUEL.valor}, здоровье от них +${r.valor * DUEL.hp}.</p><div class="list one">${W.realms.filter(o => o !== r && o.alive).map(o => duelRow(o.i)).join('') || '<p>Соперников не осталось.</p>'}</div>`]
}
const itemInfo = id => { const t = ITEM[id]; return t.w ? `${t.w.chop ? t.info + '. ' : ''}Урон ${t.w.dmg}${t.w.shot ? ', издалека' : ''}${t.w.burn ? ', поджигает' : ''}${t.w.slow ? ', замедляет' : ''}${t.w.stun ? ', оглушает' : ''}${t.w.splash ? ', по площади' : ''}${t.w.crush ? ', крушит стены' : ''}` : t.info }
let packAt = 0
function panelPack() {
  const r = mine(), home = atHome(r), c = r.inv[packAt], t = c && ITEM[c.i]
  const cell = (q, id, fn, on, label) => { acts[id] = fn; return `<button type="button" id="${id}" class="cell${on ? ' on' : ''}" aria-label="${label}: ${q ? ITEM[q.i].name : 'пусто'}">${q ? `<img src="${iconUrl[q.i]}" alt="">${q.n > 1 ? `<b>${q.n}</b>` : ''}` : ''}</button>` }
  const use = !c ? '' : `<div class="row pick"><div><b>${t.name}</b><span>${itemInfo(c.i)}</span></div><div class="two">${t.w ? btn('i-use', r.sel === packAt ? 'В руках' : 'Взять в руки', r.sel !== packAt, act('sel', packAt)) : t.use ? btn('i-use', c.i === 'bomb' ? 'Бросить' : 'Выпить', true, act('use', packAt)) : ''}${btn('i-box', 'В сундук', home, act('stash', packAt))}${btn('i-drop', 'Выбросить', true, act('toss', packAt))}</div></div>`
  return ['Сумка и мастерская', `<div class="cells six">${r.inv.map((q, i) => cell(q, 'v-' + i, () => { packAt = i }, i === packAt, `Ячейка ${i + 1}`)).join('')}</div>${use || '<p>Выбери ячейку с вещью. Клавиши 1–6 берут вещь в руки или применяют её.</p>'}
<h3>Сундук замка</h3>${home ? `<div class="cells">${r.chest.map((q, i) => cell(q, 'x-' + i, act('fetch', i), false, `Сундук ${i + 1}`)).join('')}</div><p class="dim">Нажми на вещь, чтобы переложить её в сумку.</p>` : '<p>Сундук и мастерская работают внутри замка и в городе вокруг него.</p>'}
<h3>Рецепты</h3><div class="list">${RECIPES.filter(([id]) => ITEM[id].role === undefined || ITEM[id].role === me).map(([id, cost]) => row(ITEM[id].name, itemInfo(id), cost, btn('r-' + id, 'Сделать', home && canPay(r, cost), act('craft', id)), `<img class="pic" src="${iconUrl[id]}" alt="">`)).join('')}</div>
<h3>Где искать</h3><div class="list">${Object.entries(ITEM).filter(([, t]) => t.mat).map(([id, t]) => row(t.name, t.info, null, `<strong class="have">${matCount(r, id)}</strong>`, `<img class="pic" src="${iconUrl[id]}" alt="">`)).join('')}</div>`]
}
function panelRealms() {
  return ['Соседи', `<p>Победа: собери три осколка Короны и одолей Безликого Короля у Разлома. Осколок можно взять штурмом замка или получить от союзника по присяге.</p><div class="list one">${W.realms.map(o => {
    const s = !o.alive ? 'Замок пал' : o.vassal ? 'Присягнул соседу' : o.i === me ? 'Это ты' : W.war[me][o.i] ? 'Война' : W.ally[me][o.i] ? 'Союз' : 'Мир'
    return row(`${o.name || ROLES[o.i].name}`, `${ROLES[o.i].castle}. ${o.ctl === 'human' ? 'Игрок' : 'Компьютер'}. ${s}. Осколков: ${o.shards}. Войско: ${o.armyN}`, null, o.i === me || !o.alive ? '' : btn('n-' + o.i, 'Говорить', mine().alive, () => openPanel(panelRealm(o.i))), `<span class="seal" style="background:${TEAM[o.i]}"></span>`)
  }).join('')}</div>`]
}
const panelRealm = j => () => {
  const r = mine(), o = W.realms[j]
  if (!o.alive || !r.alive) { setTimeout(closePanel); return ['', ''] }
  const war = W.war[me][j], ally = W.ally[me][j], rel = Math.round(W.rel[me][j]), asked = W.ask[j][me], mineAsk = W.ask[me][j]
  const gifts = `<h3>Вальхалла</h3><div class="list one">${duelRow(j)}</div><h3>Послать обоз</h3><div class="seg four">${RES.map(k => btn('s-' + k, `${icon(k)} 20`, r[k] >= 20, act('dip', j, 'send', k, 20), `aria-label="Послать 20: ${RNAME[k]}"`)).join('')}</div>`
  const warRow = war ? '' : row('Объявить войну', o.ctl === 'human' && W.day < 3 ? 'Первые два дня между игроками перемирие.' : `Войско соседа: ${o.armyN}. Веди своих бойцов с собой.`, null, btn('k-war', 'Война', !(o.ctl === 'human' && W.day < 3), act('dip', j, 'war')))
  if (o.ctl === 'human') {
    const offer = (k, name, info) => row(name, asked === k ? 'Сосед уже предложил, осталось согласиться.' : mineAsk === k ? 'Ждём ответа соседа.' : info, null, btn('k-' + k, asked === k ? 'Согласиться' : 'Предложить', mineAsk !== k || asked === k, act('dip', j, k)))
    return [title(o), `<p>${war ? 'Идёт война.' : ally ? 'Вы союзники.' : 'Мир.'} За этот замок играет человек, договор вступает в силу, когда согласны оба.</p><div class="list">${war ? offer('peace', 'Мир', 'Бойцы перестанут драться.') : ally ? '' : offer('ally', 'Союз', 'Общие метки на карте и помощь в бою с тенями.')}${warRow}</div>${gifts}`]
  }
  const gift = { gold: giftCost(r, j) }, can = !war && rel >= 0
  if (o.vassal) return [ROLES[j].name, `<p>${o.lord === me ? 'Присягнул тебе и платит дань каждый день.' : 'Присягнул другому.'}</p>${gifts}`]
  return [ROLES[j].name, `<p>${war ? 'Идёт война.' : ally ? 'Вы союзники.' : rel >= 60 ? 'Тебя уважают.' : rel >= 10 ? 'Настороженный мир.' : 'Готовится к набегам.'} Отношение: ${rel} из 100.</p><div class="list">${war ? row('Заключить мир', 'Набеги прекратятся.', { gold: 60 }, btn('k-peace', 'Мир', canPay(r, { gold: 60 }), act('dip', j, 'peace')))
    : row('Подарить золото', 'Отношение +18. Каждый новый подарок дороже.', gift, btn('k-gift', 'Подарить', canPay(r, gift) && rel < 100, act('dip', j, 'gift'))) + (!ally ? row('Союз', 'Нужно отношение 60. Набегов не будет.', { gold: 50 }, btn('k-ally', 'Союз', rel >= 60 && canPay(r, { gold: 50 }), act('dip', j, 'ally'))) : row('Принять присягу', 'Нужны отношение 90 и твой замок 3 уровня. Осколок станет твоим без боя.', { gold: 200 }, btn('k-oath', 'Присяга', rel >= 90 && r.clvl >= 3 && o.shards > 0 && canPay(r, { gold: 200 }), act('dip', j, 'oath'))))}${warRow}</div><h3>Вальхалла</h3><div class="list one">${duelRow(j)}</div><h3>Торговля</h3>${can ? '' : '<p>Торгуют только в мире и при отношении от 0.</p>'}<div class="list">${DEALS.map(([t, c, g, a], i) => row(t, `Получишь: ${RNAME[g].toLowerCase()} ${a}`, c, btn('d-' + i, 'Обмен', can && canPay(r, c), act('dip', j, 'trade', i)))).join('')}</div>`]
}
const keyRow = (c, line, t) => `<div class="key"><i style="background:${c};border-color:${line}"></i>${t}</div>`
const panelMap = () => ['Карта', `<div class="chart"><div class="side"><b>Карта</b><p>Нажми на любое место, чтобы поставить метку. Её увидишь ты и твои союзники.</p>${W.realms.map(r => keyRow(TEAM[ownerOf(r.i)] || '#2a2440', '#fff7ee', r.name || ROLES[r.i].name)).join('')}${keyRow('#ffd34d', '#390819', 'Ты')}${keyRow('#ffffff', '#390819', 'Твои бойцы')}${keyRow('#ff4a3a', '#390819', 'Враги рядом с тобой')}${keyRow('#7a1030', '#ff5a4a', 'Босс')}${keyRow('#15101f', '#62d5ff', 'Вход в пещеру')}${keyRow('transparent', TEAM[me], 'Стены')}</div><canvas id="bigmap" width="1240" height="1240" role="img" aria-label="Карта всего мира"></canvas></div>`]
panelMap.wide = 'mapbox'

function showEnd(win) {
  over = true
  dropSave()
  sfx(win === me ? 'win' : 'lose')
  const who = win >= 0 ? W.realms[win] : null
  openPanel(() => [win === me ? 'Корона снова цела' : who ? 'Корону собрал другой' : 'Холм пал', `<p>${who ? ENDINGS[win] : mine().hp > 0 ? 'Все замки пали, и ночь стала вечной.' : 'Осколок достался врагу, а люди разошлись. Но Корона всё ещё ждёт того, кто её соберёт.'}</p>${who ? `<p>Победа: ${title(who)}.</p>` : ''}<p>Прожито дней: ${W.day}. Повержено врагов: ${mine().kills || 0}. Боссов: ${mine().bosses}.</p>${btn('e-new', 'В главное меню', true, toMenu)}`])
  $('pclose').hidden = true
}
const slider = (k, name, max) => `<label class="slide"><span>${name}</span><input type="range" data-set="${k}" min="0" max="${max}" step="0.05" value="${SET[k]}"></label>`
const softNote = () => gfx.soft ? '<p class="warn">Браузер рисует без видеокарты, поэтому игра тормозит. Включи аппаратное ускорение в настройках браузера и перезапусти его.</p>' : ''
const settingsHtml = () => `<h3>Графика</h3>${softNote()}<div class="seg four">${[['auto', 'Авто'], ['0', 'Низкая'], ['1', 'Средняя'], ['2', 'Высокая']].map(([m, t]) => btn('g-' + m, t, true, () => { SET.gfx = m; keepSet(); applyGfx() }, `aria-pressed="${SET.gfx === m}"`)).join('')}</div>
<h3>Звук</h3>${slider('sfx', 'Звуки', 1)}${slider('music', 'Музыка', 1)}
<h3>Управление</h3>${slider('sens', 'Чувствительность камеры', 2.5)}<div class="seg">${btn('g-shake', SET.shake ? 'Тряска камеры: да' : 'Тряска камеры: нет', true, () => { SET.shake = !SET.shake; keepSet() }, `aria-pressed="${SET.shake}"`)}</div>`
const HELP = `<h3>Клавиши</h3><p class="keys"><b>WASD</b> идти, <b>мышь</b> смотреть, <b>ЛКМ</b> или <b>Q</b> удар, <b>Пробел</b> особый приём, <b>E</b> рубить, добывать, строить, <b>H</b> сесть на зверя или слезть, <b>1–6</b> ячейки, <b>I</b> сумка и мастерская, <b>M</b> карта, <b>T</b> метка, <b>F</b> войско, <b>N</b> соседи и дуэли, <b>C</b> дела замка, если ты в своём городе.</p><p>На телефоне левая половина экрана ходит, правая вращает камеру.</p>`
function panelPause() {
  const solo = net.role === 'solo'
  return ['Меню', `${solo ? '' : `<p>${net.role === 'host' ? `Ссылка для друзей: <b class="sel">${roomLink()}</b>` : 'Ты в комнате друга.'} В совместной игре время не останавливается.</p>${net.role === 'host' ? btn('p-copy', copied ? 'Скопировано' : 'Скопировать ссылку', true, copyLink) : ''}`}${settingsHtml()}${HELP}<div class="list">${row('Выйти в главное меню', solo ? 'Днём игра сохранится сейчас, ночью останется сохранение с утра.' : net.role === 'host' ? 'Игра закроется у всех.' : 'Замком займётся компьютер. По той же ссылке можно вернуться.', null, btn('p-exit', 'Выйти', true, toMenu))}</div>`]
}

let screen = 'main', copied = false, roomAsk = new URLSearchParams(location.search).get('room')?.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6) || ''
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
function copyLink() {
  const link = roomLink()
  const done = () => { copied = true; redraw(); setTimeout(() => { copied = false; redraw() }, 2000) }
  if (touchPlay && navigator.share) navigator.share({ title: 'Король трёх холмов', url: link }).catch(() => { })
  navigator.clipboard?.writeText(link).then(done, () => { })
}
const redraw = () => running ? drawPanel() : drawMenu()
const roleCard = () => {
  const r = ROLES[menuCam.role]
  return `<div class="seg" role="group" aria-label="Роль">${ROLES.map((q, i) => btn('m-role' + i, q.role, !net.lobby || net.role === 'solo' || i === me || !net.lobby.seats?.[i], () => chooseRole(i), `aria-pressed="${i === menuCam.role}"`)).join('')}</div>
<h2>${r.name}</h2><p class="stats"><b>${r.castle}</b>, ${r.arms}, здоровье ${r.hp}, зверь: ${r.mountName}</p>${r.lore.map(t => `<p>${t}</p>`).join('')}<p class="stats"><b>${r.special}:</b> ${r.specialInfo.toLowerCase()}. ${r.perk}.</p>`
}
function chooseRole(i) {
  menuCam.role = i; SET.role = i; keepSet()
  if (net.role === 'client' && net.host?.open) net.host.send(JSON.stringify({ role: i }))
  if (net.role === 'host') { if (net.links.some(l => l.live && l.role === i)) { menuCam.role = me; return } me = i; tellLobby() }
}
const hardSeg = () => `<h3>Сложность</h3><div class="seg">${HARD.map((h, i) => btn('m-hard' + i, h.name, net.role !== 'client', () => { SET.hard = i; keepSet(); if (net.role === 'host') { net.lobby.hard = i; tellLobby() } }, `aria-pressed="${(net.role === 'client' ? net.lobby?.hard : SET.hard) === i}"`)).join('')}</div>`
const nameField = () => `<label class="field"><span>Имя</span><input id="m-name" data-set="name" maxlength="14" autocomplete="nickname" placeholder="${ROLES[menuCam.role].short}" value="${esc(SET.name)}"></label>`
const seats = () => `<h3>Замки</h3><div class="list one">${ROLES.map((q, i) => { const s = net.lobby?.seats?.[i]; return row(s ? esc(s.name) : 'Свободно', `${q.role}. ${s ? (s.host ? 'Создатель комнаты' : 'Готов') : 'Играет компьютер'}`, null, i === me ? '<strong class="have">Ты</strong>' : '', `<span class="seal" style="background:${TEAM[i]}"></span>`) }).join('')}</div>`
const SCREENS = {
  main() {
    const s = loadStored()
    return `<h1>Король трёх холмов</h1><p>Корона Рассвета расколота на три части, и с тех пор из леса идут тени. Собери осколки и закрой Разлом.</p>${softNote()}<div class="stack">${s ? btn('m-cont', `Продолжить, день ${s.day}`, true, () => begin('load', s)) : ''}${btn('m-solo', 'Одиночная игра', true, () => go('solo'))}${btn('m-coop', 'Совместная игра', true, () => go('coop'), 'class="alt"')}${btn('m-set', 'Настройки', true, () => go('set'), 'class="alt"')}</div>`
  },
  solo: () => `${roleCard()}${hardSeg()}<div class="stack two">${btn('m-start', 'Начать', true, () => begin('new'))}${btn('m-back', 'Назад', true, () => go('main'), 'class="alt"')}</div>`,
  coop: () => {
    const why = onlineOk() ? '' : 'Эта страница не разрешает прямое соединение. Совместная игра заработает, когда игра лежит на твоём сайте.'
    return `<h2>Совместная игра</h2><p>До трёх игроков, у каждого свой замок. Свободные замки ведёт компьютер. Играете друг против друга, а от теней отбиваются все.</p>${why ? `<p class="warn">${why}</p>` : ''}${nameField()}<div class="stack">${btn('m-make', 'Создать комнату', !why, () => { openRoom(SET.name, SET.hard, () => { me = menuCam.role; tellLobby() }); me = menuCam.role; go('room') })}</div><h3>Есть код друга?</h3><div class="joinrow"><input id="m-code" maxlength="6" autocomplete="off" aria-label="Код комнаты" placeholder="Код" value="${esc(roomAsk)}">${btn('m-join', 'Войти', !why, () => { roomAsk = $('m-code').value.toUpperCase().replace(/[^A-Z0-9]/g, ''); if (roomAsk) { joinRoom(roomAsk, SET.name, menuCam.role); go('room') } })}</div><div class="stack">${btn('m-back', 'Назад', true, () => go('main'), 'class="alt"')}</div>`
  },
  invite: () => `<h2>Тебя зовут в игру</h2><p>Комната <b>${esc(roomAsk)}</b>. Выбери, как тебя назвать, и заходи. Роль можно сменить внутри.</p>${nameField()}<div class="stack">${btn('m-join', 'Войти в комнату', onlineOk(), () => { joinRoom(roomAsk, SET.name, menuCam.role); go('room') })}${btn('m-back', 'В главное меню', true, () => go('main'), 'class="alt"')}</div>`,
  room() {
    const host = net.role === 'host', live = net.lobby?.seats
    const top = net.status ? `<p class="warn">${net.status}</p>` : host ? (net.code ? `<p>Отправь друзьям ссылку или код <b>${net.code}</b>. Не закрывай эту вкладку: мир живёт в твоём браузере.</p><p class="link sel">${roomLink()}</p>${btn('m-copy', copied ? 'Скопировано' : 'Скопировать ссылку', true, copyLink)}` : '<p>Создаю комнату…</p>') : live ? '<p>Ты в комнате. Выбери свободный замок и жди начала.</p>' : '<p>Соединяюсь…</p>'
    return `<h2>Комната</h2>${top}${live && !net.status ? seats() + roleCard() + hardSeg() : ''}<div class="stack two">${host && net.code ? btn('m-start', 'Начать игру', true, () => begin('host')) : ''}${btn('m-back', 'Выйти из комнаты', true, () => { leaveRoom(); go('main') }, 'class="alt"')}</div>`
  },
  set: () => `<h2>Настройки</h2>${settingsHtml()}${HELP}<div class="stack">${btn('m-back', 'Готово', true, () => go('main'))}</div>`
}
let menuHtml = ''
function go(s) { screen = s; menuCam.close = s === 'solo' || s === 'room'; menuHtml = ''; drawMenu(); $('mbox').scrollTop = 0; $('mbox').querySelector('button:not(:disabled)')?.focus({ preventScroll: true }) }
function drawMenu() {
  if (running) return
  acts = {}
  const html = SCREENS[screen]()
  if (html === menuHtml || pressing) return
  const f = document.activeElement, id = f?.id, pos = f?.selectionStart, y = $('mbox').scrollTop
  menuHtml = html
  $('mbox').innerHTML = html
  $('mbox').scrollTop = y
  if (id && $(id)) { $(id).focus({ preventScroll: true }); if (pos != null && $(id).setSelectionRange && $(id).type === 'text') $(id).setSelectionRange(pos, pos) }
}
function onLobby() {
  if (running) { if (panelFn) drawPanel(); return }
  if (net.role !== 'solo' && net.lobby?.seats && screen === 'room') menuCam.role = me
  if (net.role === 'host') net.lobby.seats = lobbyState().seats
  if (net.role === 'host') menuCam.role = me
  if (screen === 'room') drawMenu()
}
function onState() { if (panelFn) drawPanel() }
function onLost() { if (running) { const t = net.status; toMenu(); $('mbox').insertAdjacentHTML('afterbegin', `<p class="warn">${t}</p>`) } }

const keys = new Set()
const KEYMAP = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], KeyD: [1, 0] }
function readKeys() {
  let x = 0, z = 0
  for (const k of keys) { x += KEYMAP[k][0]; z += KEYMAP[k][1] }
  const l = Math.hypot(x, z) || 1
  input.x = x / l; input.z = z / l
}
function steer() {
  const w = W.input[me], s = Math.sin(look.yaw), c = Math.cos(look.yaw), h = heroOf(me)
  w.x = panelFn ? 0 : input.x * c + input.z * s
  w.z = panelFn ? 0 : -input.x * s + input.z * c
  w.atk = attackHeld && !panelFn
  w.aim = look.yaw + Math.PI
  if (touchPlay) { const f = nearestFoe(h, me, ITEM[weaponOf(mine())]?.w.range || 4); if (f) w.aim = Math.atan2(f.x - h.x, f.z - h.z) }
  if (net.role === 'client' && w.atk && h.cd <= 0) { h.cd = (ITEM[weaponOf(mine())]?.w || fists).cd; h.dir = w.aim }
}
const busy = () => !running || !!panelFn
function use() { const t = !busy() && nearThing(); if (t) { t.run(); hud() } }
function strikeNow() { if (!busy()) attackHeld = true }
function pressSpecial() { if (!busy()) send('special') }
function pingHere() { const h = heroOf(me), d = 26; send('ping', h.x - Math.sin(look.yaw) * d, h.z - Math.cos(look.yaw) * d) }
function useCell(i) { const c = mine().inv[i]; if (!c) return; if (ITEM[c.i].use) send('use', i); else send('sel', i); if (net.role === 'client' && ITEM[c.i].w) mine().sel = i; hud() }
let stick = null, turn = null, freed = false
const spinKeys = { ArrowLeft: 0, ArrowRight: 0 }
function endStick() { stick = null; $('stick').hidden = true; input.x = input.z = 0 }
function rotate(dx, dy, k) {
  look.yaw -= dx * k * SET.sens
  look.pitch = clamp(look.pitch + dy * k * 0.75 * SET.sens, -0.12, 1.15)
  look.idle = 0
}
function lock() { try { const p = $('view').requestPointerLock?.(); p?.catch?.(() => { }) } catch { } }
const toggle = fn => { if (panelFn === fn) closePanel(); else if (!panelFn) openPanel(fn) }
function bind() {
  const KEYS = { KeyE: use, Enter: use, Space: pressSpecial, KeyF: () => send('mode'), KeyH: () => send('ride'), KeyT: pingHere }
  const WIN = { KeyI: panelPack, Tab: panelPack, KeyM: panelMap, KeyN: panelRealms, KeyC: panelCastle }
  addEventListener('keydown', e => {
    if (!running || e.target.tagName === 'INPUT') return
    if (e.code === 'Escape') { if (panelFn) closePanel(); else openPanel(panelPause); return }
    if (WIN[e.code] && !e.repeat && !over && mine().alive) { if (e.code === 'Tab' && panelFn && panelFn !== panelPack) return; e.preventDefault(); if (e.code === 'KeyC' && panelFn !== panelCastle && !atHome(mine())) return toast('До замка далеко, вернись в свой город'); return toggle(WIN[e.code]) }
    if (panelFn) return
    if (e.code in spinKeys) { spinKeys[e.code] = 1; e.preventDefault() }
    else if (KEYMAP[e.code]) { keys.add(e.code); readKeys(); e.preventDefault() }
    else if (e.repeat) { if (e.code === 'Space') e.preventDefault() }
    else if (KEYS[e.code]) { e.preventDefault(); KEYS[e.code]() }
    else if (e.code === 'KeyQ') attackHeld = true
    else if (/^Digit[1-6]$/.test(e.code)) useCell(+e.code[5] - 1)
  })
  addEventListener('keyup', e => { if (e.code === 'Space' && !busy()) e.preventDefault(); if (e.code === 'KeyQ') attackHeld = false; if (e.code in spinKeys) spinKeys[e.code] = 0; if (keys.delete(e.code)) readKeys() })
  addEventListener('blur', () => { keys.clear(); endStick(); turn = null; attackHeld = false; spinKeys.ArrowLeft = spinKeys.ArrowRight = 0 })
  const v = $('view')
  v.addEventListener('contextmenu', e => e.preventDefault())
  v.addEventListener('pointerdown', e => {
    if (busy()) return
    if (e.pointerType === 'mouse') {
      touchPlay = false
      if (document.pointerLockElement) { if (e.button === 0) attackHeld = true; else if (e.button === 2) pressSpecial(); return }
      turn = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0, mouse: true }
      v.setPointerCapture(e.pointerId)
      if (e.button === 0) lock()
      return
    }
    touchPlay = true
    v.setPointerCapture(e.pointerId)
    if (!stick && e.clientX < innerWidth * 0.5) {
      stick = { id: e.pointerId, x: e.clientX, y: e.clientY }
      Object.assign($('stick').style, { left: e.clientX + 'px', top: e.clientY + 'px' })
      $('stick').firstElementChild.style.transform = ''
      $('stick').hidden = false
    } else if (!turn) turn = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0 }
  })
  v.addEventListener('pointermove', e => {
    if (busy()) return
    if (document.pointerLockElement) { rotate(clamp(e.movementX, -120, 120), clamp(e.movementY, -120, 120), 0.0026); return }
    if (turn?.id === e.pointerId) {
      const dx = e.clientX - turn.x, dy = e.clientY - turn.y
      turn.x = e.clientX; turn.y = e.clientY; turn.moved += Math.abs(dx) + Math.abs(dy)
      rotate(dx, dy, turn.mouse ? 0.005 : 0.0075)
      return
    }
    if (stick?.id !== e.pointerId) return
    const dx = e.clientX - stick.x, dy = e.clientY - stick.y, l = Math.hypot(dx, dy), m = Math.min(1, l / 50)
    input.x = l ? dx / l * m : 0; input.z = l ? dy / l * m : 0
    $('stick').firstElementChild.style.transform = `translate(${input.x * 40}px,${input.z * 40}px)`
  })
  for (const t of ['pointerup', 'pointercancel']) v.addEventListener(t, e => {
    if (e.pointerType === 'mouse') attackHeld = false
    if (stick?.id === e.pointerId) endStick()
    if (turn?.id === e.pointerId) { if (turn.mouse && turn.moved < 6 && e.button === 0) { attackHeld = true; setTimeout(() => { attackHeld = false }, 90) } turn = null }
  })
  document.addEventListener('pointerlockchange', () => {
    if (document.pointerLockElement) { if (busy()) { freed = true; document.exitPointerLock() } turn = null; return }
    attackHeld = false
    if (!freed && running && !panelFn) openPanel(panelPause)
    freed = false
  })
  v.addEventListener('wheel', e => { zoom = clamp(zoom + Math.sign(e.deltaY) * 0.08, 0.55, 1.9) }, { passive: true })
  const tap = (id, fn) => { $(id).onclick = () => { fn(); if (!panelFn) $(id).blur() } }
  tap('buse', use); tap('bspin', pressSpecial); tap('bmode', () => send('mode')); tap('bride', () => send('ride')); tap('bpause', () => openPanel(panelPause)); tap('bmap', () => openPanel(panelMap)); tap('brealm', () => openPanel(panelRealms)); tap('map', () => openPanel(panelMap))
  $('belt').addEventListener('pointerdown', e => { const b = e.target.closest('button'); if (!b) return; e.preventDefault(); if (b.id === 'bpack') openPanel(panelPack); else useCell(+b.dataset.i) })
  $('belt').addEventListener('click', e => { if (e.detail) return; const b = e.target.closest('button'); if (b?.id === 'bpack') openPanel(panelPack); else if (b) useCell(+b.dataset.i) })
  const hit = $('bhit')
  hit.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') touchPlay = true; strikeNow(); try { hit.setPointerCapture(e.pointerId) } catch { } })
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) hit.addEventListener(t, () => { setTimeout(() => { attackHeld = false }, 60) })
  hit.onclick = e => { if (e.detail === 0) { strikeNow(); setTimeout(() => { attackHeld = false }, 90) } hit.blur() }
  for (const box of [$('pbody'), $('mbox')]) {
    box.addEventListener('pointerdown', () => { pressing = true })
    box.addEventListener('click', e => {
      pressing = false
      const m = e.target.closest('#bigmap')
      if (m) { const q = m.getBoundingClientRect(); send('ping', ((e.clientX - q.left) / q.width - 0.5) * 420, ((e.clientY - q.top) / q.height - 0.5) * 420); flushEvents(); return drawBig() }
      const b = e.target.closest('button')
      if (!b || b.disabled || !acts[b.id]) return
      wakeAudio()
      sfx('build')
      acts[b.id]()
      flushEvents()
      if (running) { drawPanel(); hud() } else drawMenu()
    })
    box.addEventListener('input', e => { const k = e.target.dataset.set; if (!k) return; SET[k] = e.target.type === 'range' ? +e.target.value : cleanName(e.target.value); keepSet(); volume() })
    box.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); const b = $('m-join') || $('m-make'); if (b && !b.disabled) b.click() } })
  }
  addEventListener('pointerup', () => { setTimeout(() => { pressing = false }, 0) })
  $('pclose').onclick = closePanel
  $('panel').addEventListener('pointerdown', e => { if (e.target === $('panel')) closePanel() })
  addEventListener('resize', fit)
  document.addEventListener('visibilitychange', () => { if (document.hidden && running && !panelFn && net.role === 'solo') openPanel(panelPause) })
}

function onStart() {
  over = false; running = true; acc = 0; storyT = 0
  $('toasts').replaceChildren()
  $('story').hidden = true
  for (const p of pings) scene.remove(p.m)
  pings.length = 0
  clearViews(); initNature(); mapImg = null; forageAt = 0
  look.yaw = HILLS[me].face; look.pitch = 0.24; firstFrame = true; zoom = 1
  $('menu').hidden = true
  $('hud').hidden = false
  closePanel()
  panelFn = null
  $('panel').hidden = true
  hud()
  buildAhead()
}
function begin(kind, save) {
  soloRun = kind !== 'host'
  wakeAudio()
  if (kind === 'load') { loadWorld(save); me = save.me }
  else if (kind === 'host') {
    const live = net.links.filter(l => l.live), names = []
    names[me] = net.lobby.name
    for (const l of live) names[l.role] = l.name
    newWorld({ humans: [me, ...live.map(l => l.role)], hard: SET.hard, solo: false, names })
  } else { me = menuCam.role; newWorld({ humans: [me], hard: SET.hard }) }
  onStart()
  if (kind === 'host') { for (const l of net.links) if (l.live) startFor(l) }
  if (kind !== 'load') story(ROLES[me].name, ROLES[me].lore[2])
}
function toMenu() {
  storeNow()
  soloRun = false
  leaveRoom()
  over = false; running = false; panelFn = null
  $('panel').hidden = true; $('hud').hidden = true; $('menu').hidden = false
  for (const e of tags) e.hidden = true
  menuWorld()
  go('main')
}
function menuWorld() {
  newWorld({ seed: 7, humans: [], hard: 1 })
  W.t = 0.42; W.ev = []
  me = 0
  W.realms.forEach(r => { r.clvl = 2; const p = front(r.i, 17.5, 3.1); Object.assign(W.mounts[r.i], { x: p.x, z: p.z, dir: HILLS[r.i].face - 0.7 }) })
  clearViews(); initNature(); mapImg = null; firstFrame = true
}

let last = 0, hudT = 0, wasZone = 0
function veil() {
  const z = running ? zoneOf(heroOf(focusRealm())) : 0, f = $('fade')
  if (z === wasZone) return
  wasZone = z
  f.className = ''
  void f.offsetWidth
  f.className = 'go'
}
function frame(ms) {
  requestAnimationFrame(frame)
  const raw = (ms - last) / 1000 || 0, dt = Math.min(0.1, raw)
  last = ms
  if (running) {
    const kt = spinKeys.ArrowRight - spinKeys.ArrowLeft
    if (kt && !panelFn) rotate(kt * dt * 60, 0, 0.035)
    steer()
    if (!paused()) advance(net.role === 'host' ? Math.min(0.25, raw) : dt)
    flushEvents()
  }
  if (!running && panelFn === null && gfx.level === undefined) return
  adapt(raw)
  veil()
  render(dt, ms / 1000)
  drawFloats(dt)
  music()
  if (storyT > 0 && !paused() && (storyT -= dt) <= 0) $('story').hidden = true
  hudT -= dt
  if (running && hudT <= 0) { hudT = 0.12; hud(); if (panelFn && net.role !== 'solo') drawPanel(); else if ($('bigmap')) drawBig() }
}
addEventListener('pagehide', storeNow)
async function boot(data) {
  const fail = t => { $('mbox').innerHTML = `<h1>Король трёх холмов</h1><p class="warn">${t}</p>` }
  if (!window.THREE) return fail('Не загрузилась 3D-графика, обнови страницу')
  const mbox = $('mbox'), tell = k => { mbox.innerHTML = `<h1>Король трёх холмов</h1><p>Загрузка мира, ${Math.round(k * 100)}%</p><div class="bar load"><i style="transform:scaleX(${k})"></i></div>` }
  tell(0)
  await pause(); await pause()
  try { initScene() } catch (e) { console.error(e); return fail('Браузер не поддерживает 3D-графику') }
  $('floats').append(...tags)
  menuCam.role = [0, 1, 2].includes(SET.role) ? SET.role : 0
  menuWorld()
  applyGfx()
  await warm(tell).catch(e => console.error(e))
  bind()
  go(roomAsk ? 'invite' : 'main')
  if (data?.save) { begin('load', data.save); openPanel(panelPause) }
  requestAnimationFrame(frame)
  window.claude?.hot?.snapshot(() => running && !over && net.role === 'solo' ? { save: saveWorld() } : {})
}
if (window.claude?.hot?.ready) window.claude.hot.ready(boot)
else boot(window.claude?.hot?.data ?? {})
