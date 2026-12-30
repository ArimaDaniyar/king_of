const look = { yaw: 0, pitch: 0.24, idle: 9 }
const QUALITY = [
  { name: 'Низкая', pr: 1, px: 1e6, grass: 0.16, wide: 1.75, shadow: 1024, msaa: 0, aniso: 1, bloom: false, far: 130, near: 40, crowd: 8 },
  { name: 'Средняя', pr: 1.25, px: 1.9e6, grass: 0.45, wide: 1.35, shadow: 1536, msaa: 2, aniso: 2, bloom: true, far: 190, near: 64, crowd: 15 },
  { name: 'Высокая', pr: 1.75, px: 3.6e6, grass: 1, wide: 1.1, shadow: 2048, msaa: 4, aniso: 4, bloom: true, far: 270, near: 88, crowd: 24 }
]
const LADDER = [[0, 0.45], [0, 0.6], [0, 0.75], [0, 0.9], [0, 1], [1, 0.8], [1, 1], [2, 0.8], [2, 1]]
const gfx = { level: 1, scale: 1, step: 5, card: '', soft: false, fps: 60, times: [], wait: 0, calm: 0, first: 0, best: 0, tried: {}, cap: 0, from: 5 }
let renderer, scene, camera, sun, hemi, torch, gate, flash, barsBg, barsFg, ring
let running = false, menuCam = { role: 0, close: false }, zoom = 1, shake = 0, boom2 = 7, firstFrame = true, smoke = 0, frameNo = 0
const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
const dummy = window.THREE && new THREE.Object3D(), tmpV = window.THREE && new THREE.Vector3(), tmpC = window.THREE && new THREE.Color(), tc = window.THREE && new THREE.Color()

function setQuality(l) {
  gfx.level = l
  const q = QUALITY[l]
  POST.bloom = q.bloom
  POST.samples(q.msaa)
  U.uWide.value = q.wide
  if (U.uNoise.value.anisotropy !== q.aniso) { U.uNoise.value.anisotropy = q.aniso; U.uNoise.value.needsUpdate = true }
  grass.geometry.instanceCount = Math.round(grass.userData.max * q.grass)
  flowers.geometry.instanceCount = Math.round(flowers.userData.max * q.grass)
  if (sun.shadow.mapSize.x !== q.shadow) { sun.shadow.mapSize.set(q.shadow, q.shadow); sun.shadow.map?.dispose(); sun.shadow.map = null }
  fit()
}
function guessCard() {
  const gl = renderer.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info'), name = String(x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER))
  gfx.card = name.replace(/^ANGLE \(/, '').replace(/\)$/, '')
  gfx.soft = /swiftshader|llvmpipe|software|basic render/i.test(name)
  if (gfx.soft) return 0
  if (/RTX|RX \d{4}|GTX 1[06]\d\d|Apple M\d|Radeon Pro|Arc/i.test(name)) return 8
  if (/GTX|GeForce|Radeon R[579X]|Quadro|Apple GPU|Adreno \(TM\) [78]\d\d/i.test(name)) return 5
  if (/Intel|Mali|Adreno|PowerVR|Radeon|Vega/i.test(name)) return 3
  return 5
}
function climb(i) {
  gfx.step = clamp(i, 0, LADDER.length - 1)
  gfx.scale = LADDER[gfx.step][1]
  setQuality(LADDER[gfx.step][0])
  gfx.times.length = 0; gfx.wait = 0.8; gfx.calm = 0
}
function applyGfx() {
  gfx.tried = {}; gfx.first = gfx.cap = 0
  if (SET.gfx === 'auto') return climb(SET.step ?? guessCard())
  gfx.scale = 1
  setQuality(+SET.gfx)
}
function fit() {
  const q = QUALITY[gfx.level], dpr = devicePixelRatio || 1, ratio = Math.min(dpr, q.pr, Math.sqrt(q.px / (innerWidth * innerHeight)))
  const pr = ratio * gfx.scale, canvas = `${innerWidth}:${innerHeight}:${pr}`
  if (gfx.canvas !== canvas) { gfx.canvas = canvas; renderer.setPixelRatio(pr); renderer.setSize(innerWidth, innerHeight, false) }
  const s = renderer.getDrawingBufferSize(new THREE.Vector2())
  POST.size(s.x, s.y)
  motes.material.uniforms.uScale.value = parts.material.uniforms.uScale.value = s.y
  camera.aspect = innerWidth / innerHeight
  camera.updateProjectionMatrix()
}
function adapt(dt) {
  if (dt > 0 && dt < 0.4) gfx.fps = mix(gfx.fps, 1 / dt, 0.05)
  if (SET.gfx !== 'auto' || document.hidden || dt > 0.6 || !dt) return
  if ((gfx.wait -= dt) > 0) return
  gfx.times.push(dt)
  const span = gfx.times.reduce((a, b) => a + b, 0)
  if (gfx.times.length < 75 && (span < 1.6 || gfx.times.length < 5)) return
  const ms = [...gfx.times].sort((a, b) => a - b)[gfx.times.length >> 1] * 1000
  gfx.times.length = 0
  if (ms > 21.5) {
    if (gfx.cap && ms < gfx.cap * 1.12) return
    if (!gfx.first) { gfx.first = ms; gfx.from = gfx.step }
    if (gfx.step === 0) { if (ms > gfx.first * 0.88 && gfx.from > 0 && ms < 45) { gfx.cap = ms; climb(gfx.from) } return }
    gfx.tried[gfx.step] = (gfx.tried[gfx.step] || 0) + 1
    climb(gfx.step - (ms > 60 ? 3 : ms > 34 ? 2 : 1))
  } else {
    gfx.first = 0; gfx.calm += span
    const next = gfx.step + 1
    if (gfx.calm > 6) SET.step !== gfx.step && (SET.step = gfx.step, keepSet())
    if (ms < 18.5 && next < LADDER.length && gfx.calm > 8 * Math.pow(4, gfx.tried[next] || 0)) climb(next)
  }
}

const PN = 700
let parts, partAt = 0, lightK = 1
const pt = { p: new Float32Array(PN * 3), c: new Float32Array(PN * 4), s: new Float32Array(PN), v: new Float32Array(PN * 3), t: new Float32Array(PN), life: new Float32Array(PN), size: new Float32Array(PN), grow: new Float32Array(PN), g: new Float32Array(PN), al: new Float32Array(PN) }
function initParts() {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pt.p, 3)); g.setAttribute('aC', new THREE.BufferAttribute(pt.c, 4)); g.setAttribute('aS', new THREE.BufferAttribute(pt.s, 1))
  parts = new THREE.Points(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uTex: { value: dust }, uScale: { value: 600 } },
    vertexShader: 'attribute vec4 aC; attribute float aS; uniform float uScale; varying vec4 vC; void main(){ vC = aC; vec4 mv = viewMatrix * vec4(position, 1.); gl_PointSize = aS * uScale / max(.1, -mv.z); gl_Position = aS > 0. ? projectionMatrix * mv : vec4(2., 2., 2., 1.); }',
    fragmentShader: `uniform sampler2D uTex; varying vec4 vC; void main(){ float a = texture2D(uTex, gl_PointCoord).a * vC.a; if (a < .01) discard; gl_FragColor = vec4(vC.rgb, a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
  }))
  parts.frustumCulled = false
  parts.renderOrder = 4
  scene.add(parts)
}
function emit(x, y, z, color, size = 0.5, life = 0.8, vx = 0, vy = 0, vz = 0, grav = 0, glow = 1, alpha = 0.6, grow = 1.4) {
  const i = partAt = (partAt + 1) % PN
  tmpC.set(color).multiplyScalar(glow === 1 ? lightK : glow)
  pt.p.set([x, y, z], i * 3); pt.v.set([vx, vy, vz], i * 3); pt.c.set([tmpC.r, tmpC.g, tmpC.b, alpha], i * 4)
  pt.t[i] = 0; pt.life[i] = life; pt.size[i] = size; pt.g[i] = grav; pt.al[i] = alpha; pt.grow[i] = grow
}
function stepParts(dt) {
  for (let i = 0; i < PN; i++) {
    if (pt.life[i] <= 0) { pt.s[i] = 0; continue }
    pt.t[i] += dt
    const k = pt.t[i] / pt.life[i]
    if (k >= 1) { pt.life[i] = 0; pt.s[i] = 0; continue }
    pt.v[i * 3 + 1] -= pt.g[i] * dt
    for (let j = 0; j < 3; j++) pt.p[i * 3 + j] += pt.v[i * 3 + j] * dt
    pt.s[i] = pt.size[i] * (1 + k * pt.grow[i]) * 1.6
    pt.c[i * 4 + 3] = pt.al[i] * (1 - k)
  }
  for (const k of ['position', 'aC', 'aS']) parts.geometry.attributes[k].needsUpdate = true
}
function puff(x, z, color, n = 6, size = 1, y = 1, rise = 0.8) {
  const h = hAt(x, z) + y
  for (let i = 0; i < n; i++) emit(x + rnd(-0.4, 0.4) * size, h + rnd(-0.3, 0.5) * size, z + rnd(-0.4, 0.4) * size, color, size * 0.6, rnd(0.6, 1.1), rnd(-1, 1) * size, rnd(0.4, 1.2) * rise, rnd(-1, 1) * size)
}
function sparks(x, y, z, color, n = 8, sp = 5, size = 0.12, glow = 4) { for (let i = 0; i < n; i++) emit(x, y, z, color, size, rnd(0.25, 0.55), rnd(-1, 1) * sp, rnd(0, 1) * sp, rnd(-1, 1) * sp, 12, glow, 1, 0) }
const waves = []
function wave(x, z, r, color, life = 0.5) {
  let w = waves.find(w => w.t >= 1)
  if (!w) {
    if (waves.length > 10) return
    w = { m: new THREE.Mesh(cached('wave', () => new THREE.RingGeometry(0.72, 1, 48).rotateX(-Math.PI / 2)), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false })) }
    waves.push(w); scene.add(w.m)
  }
  w.t = 0; w.life = life; w.r = r
  w.m.material.color.set(color).multiplyScalar(2)
  w.m.position.set(x, hAt(x, z) + 0.35, z)
}

function initScene() {
  renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: false, stencil: false, powerPreference: 'high-performance' })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  renderer.shadowMap.autoUpdate = false
  POST.raw = !renderer.extensions.has('EXT_color_buffer_float') && !renderer.extensions.has('EXT_color_buffer_half_float')
  renderer.debug.checkShaderErrors = false
  tuneShaders()
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.05
  scene = new THREE.Scene()
  scene.fog = new THREE.Fog('#bcdcf0', 60, 330)
  camera = new THREE.PerspectiveCamera(55, 1, 0.3, 700)
  hemi = new THREE.HemisphereLight('#cfe4ff', '#6b6238', 1)
  sun = new THREE.DirectionalLight('#fff0cf', 3)
  sun.castShadow = true
  Object.assign(sun.shadow.camera, { left: -36, right: 36, top: 36, bottom: -36, near: 1, far: 190 })
  sun.shadow.bias = -0.0004
  sun.shadow.normalBias = 0.06
  torch = new THREE.PointLight('#ffbf80', 0, 24, 1.5)
  gate = new THREE.PointLight('#ffb870', 0, 26, 1.5)
  flash = new THREE.PointLight('#ffb870', 0, 30, 1.4)
  scene.add(hemi, sun, sun.target, torch, gate, flash)
  buildGrid()
  initMaterials()
  initSky(scene)
  const env = new THREE.Scene(), dome = sky.clone()
  env.add(dome)
  const pm = new THREE.PMREMGenerator(renderer)
  scene.environment = pm.fromScene(env, 0.02, 1, 900).texture
  initTerrain(scene)
  initGrass(scene)
  initWater(scene)
  initMotes(scene)
  initPost()
  initParts()
  initCave()
  initStorm()
  const quad = new THREE.PlaneGeometry(1, 1)
  const bar = c => { const m = new THREE.InstancedMesh(quad, new THREE.MeshBasicMaterial({ color: c, depthTest: false, transparent: true, toneMapped: false, fog: false }), 140); m.frustumCulled = false; return m }
  barsBg = bar('#22060f'); barsFg = bar('#ffffff')
  barsBg.renderOrder = 5; barsFg.renderOrder = 6
  for (let i = 0; i < 140; i++) barsFg.setColorAt(i, C('#fff'))
  scene.add(barsBg, barsFg)
  ring = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 56).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffd34d', transparent: true, opacity: 0.85 }))
  scene.add(ring)
  const mouth = makeProp('mouth'), rift = makeProp('rift')
  mouth.position.set(CAVE_IN.x + 1.6, hAt(CAVE_IN.x, CAVE_IN.z) - 0.1, CAVE_IN.z + 1.4); mouth.rotation.y = Math.atan2(-CAVE_IN.x, -CAVE_IN.z)
  rift.position.set(0, hAt(0, 0) + 0.05, 0)
  scene.add(mouth, rift)
  dressShadows()
}
let caveGroup
function initCave() {
  caveGroup = new THREE.Group()
  const layer = (fn, flip) => {
    const w = 146, d = 122, g = new THREE.PlaneGeometry(w, d, w, d).rotateX(-Math.PI / 2).translate(CAVE.x + 54, 0, 8), p = g.attributes.position, keep = []
    const e = new Float32Array(p.count)
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); e[i] = caveEdge(x, z); p.setY(i, fn(x, z)) }
    const ix = g.index.array
    for (let i = 0; i < ix.length; i += 3) if (Math.min(e[ix[i]], e[ix[i + 1]], e[ix[i + 2]]) < 6) keep.push(ix[i], flip ? ix[i + 2] : ix[i + 1], flip ? ix[i + 1] : ix[i + 2])
    g.setIndex(keep)
    g.computeVertexNormals()
    const m = new THREE.Mesh(g, MATS.cave)
    m.receiveShadow = true
    caveGroup.add(m)
  }
  layer(caveFloor); layer(caveCeil, true)
  const { add, done } = kit(), R = seeded(5)
  for (let i = 0; i < 66; i++) {
    const [cx, cz, r] = ROOMS[i % ROOMS.length], a = R() * TAU, q = r * (0.55 + R() * 0.45), x = cx + Math.sin(a) * q, z = cz + Math.cos(a) * q, wx = CAVE.x + x, wz = CAVE.z + z
    if (caveEdge(wx, wz) > -0.8) continue
    const h = 0.7 + R() * 2.4
    if (i % 3) add('rock', lathe([[0, -h * 1.2], [h * 0.12, -h * 0.5], [h * 0.3, 0.2]], 9), '#7b7f95', x, caveCeil(wx, wz), z)
    else if (caveEdge(wx, wz) > -3) add('rock', lathe([[h * 0.34, -0.2], [h * 0.14, h * 0.4], [0, h * 0.95]], 9), '#858aa0', x, caveFloor(wx, wz), z)
    if (i % 4 === 1) for (let j = 0; j < 4; j++) add('crystal', crystalGeo(0.12, 0.5 + R() * 0.7).rotateX(R() - 0.5), i % 8 === 1 ? '#62d5ff' : '#b07dff', x + R() - 0.5, caveFloor(wx, wz), z + R() - 0.5)
  }
  const deco = assemble(done()), door = makeProp('mouth')
  deco.position.set(CAVE.x, 0, CAVE.z)
  door.position.set(CAVE.x - 6.5, caveFloor(CAVE.x - 5, 0) - 0.3, CAVE.z); door.rotation.y = Math.PI / 2
  caveGroup.add(deco, door)
  caveGroup.traverse(o => { o.castShadow = false })
  scene.add(caveGroup)
}

const CELL = 76
const zones = [null, null, null, null]
function zoneGroup(z) {
  if (z === 1) return caveGroup
  const key = z === 2 ? 'hall' + me : 'arena', old = zones[z]
  if (old?.key === key) return old.g
  if (old) scene.remove(old.g)
  const g = z === 2 ? makeHall(me) : makeArena(), at = z === 2 ? HALL(me) : VAL
  g.position.set(at.x, 0, at.z)
  g.visible = false
  scene.add(g)
  zones[z] = { key, g }
  return g
}
let natureGroup = null, cells = [], fallSet = new Set(), forageMesh = {}, forageAt = 0
const natGeo = () => cached('natgeo', () => {
  const rocks = kit()
  const pebbles = kit()
  for (const [k, big, small] of [[rocks, 3, 1], [pebbles, 1, 0]]) { k.add('rock', boulder(1, big).scale(1.15, 1.1, 0.95), '#a9a49c', 0, 0.45, 0); k.add('rock', boulder(5, small).scale(0.6, 0.55, 0.6), '#96918a', 1.05, 0.2, 0.5); k.add('rock', boulder(9, small).scale(0.42, 0.4, 0.45), '#a39d94', -0.85, 0.14, 0.75) }
  const bk = kit()
  for (let i = 0; i < 26; i++) { const a = i * 2.4, y = 0.25 + (i / 26) * 1.05, r = Math.sqrt(Math.max(0.05, 1 - Math.pow((y - 0.6) / 0.85, 2))) * 0.98; bk.add('plain', berry(0.072, 0, 0, 0), i % 3 ? '#c8102e' : '#e8344a', Math.cos(a) * r, y, Math.sin(a) * r) }
  const b0 = [[0, 4.3, 0, 1.5], [1.2, 3.6, 0.5, 1.15], [-1.1, 3.7, 0.7, 1.15], [0.1, 3.5, -1.2, 1.15], [0.2, 5.2, 0.1, 1.05]], b1 = [[0, 5.4, 0, 1], [0.3, 4.4, 0.2, 1.15], [-0.3, 3.5, -0.2, 1], [0, 6.3, 0, 0.65]]
  const t0 = trunkGeo(3.6, 0.24, '#7d6046', [[1.9, 0.4, 1.3, 1.1], [2.2, 2.6, 1.3, 1], [2.5, 4.6, 1.1, 1]]), t1 = trunkGeo(4.6, 0.15, '#d9d4c6', [[2.6, 1, 0.8, 1], [3.1, 3.4, 0.7, 0.9]]), t2 = trunkGeo(6, 0.2, '#64452e', []), s0 = trunkGeo(3.6, 0.24, '#7d6046'), s1 = trunkGeo(4.6, 0.15, '#d9d4c6'), s2 = trunkGeo(6, 0.2, '#64452e'), pine = pineGeo(), bush = crownGeo([[0, 0.6, 0, 0.75], [0.45, 0.45, 0.25, 0.5], [-0.4, 0.45, -0.25, 0.5]], 60, 0.7, 0)
  const rock = rocks.done()[0][1], far = pebbles.done()[0][1]
  return {
    tree0: [[t0, s0, 'trunkwood'], [crownGeo(b0, 140, 1.27, 2.4), crownGeo(b0, 34, 2.3, 2.4), 'leaf', 0.8, 1.12]],
    tree1: [[t1, s1, 'trunkplaster'], [crownGeo(b1, 100, 1, 2.6), crownGeo(b1, 26, 1.8, 2.6), 'leaf', 0.95, 1.3]],
    tree2: [[t2, s2, 'trunkwood'], [pine, pine, 'pine', 0.75, 1.15]],
    rock0: [[rock, far, 'rock']],
    bush0: [[bush, crownGeo([[0, 0.55, 0, 0.8]], 12, 1.3, 0), 'bush', 0.75, 1], [bk.done()[0][1], null, 'plain']]
  }
})
function initNature() {
  if (natureGroup) { natureGroup.traverse(m => m.isInstancedMesh && m.dispose()); scene.remove(natureGroup) }
  natureGroup = new THREE.Group()
  cells = []; fallSet.clear()
  const geos = natGeo(), map = new Map()
  for (const o of W.nature) { const k = Math.floor(o.x / CELL) + ':' + Math.floor(o.z / CELL); if (!map.has(k)) map.set(k, []); map.get(k).push(o); o.inst = []; o.fall = o.hp <= 0 ? 1 : 0; o.wob = 0 }
  for (const list of map.values()) {
    const c = { x: 0, z: 0, hi: new THREE.Group(), lo: new THREE.Group() }
    for (const o of list) { c.x += o.x / list.length; c.z += o.z / list.length }
    for (const type in geos) {
      const own = list.filter(o => o.kind + o.v === type)
      if (!own.length) continue
      for (const [hi, lo, mat, a, b] of geos[type]) {
        const m = new THREE.InstancedMesh(hi, MATS[mat], own.length)
        m.castShadow = m.receiveShadow = true
        if (a) for (let i = 0; i < own.length; i++) m.setColorAt(i, tmpC.set('#fff').multiplyScalar(a + hash2(own[i].id, 3) * (b - a)))
        own.forEach((o, i) => o.inst.push([m, i, mat === 'plain']))
        c.hi.add(m)
        if (!lo) continue
        const l = new THREE.InstancedMesh(lo, MATS[mat], own.length)
        l.instanceMatrix = m.instanceMatrix; l.instanceColor = m.instanceColor
        l.castShadow = l.receiveShadow = true
        c.lo.add(l)
      }
    }
    cells.push(c)
    natureGroup.add(c.hi, c.lo)
  }
  W.nature.forEach(placeNature)
  scene.add(natureGroup)
}
function placeNature(o) {
  const gone = o.hp <= 0
  dummy.position.set(o.x, hAt(o.x, o.z) - 0.05, o.z)
  dummy.rotation.set(0, o.r, 0)
  if (o.kind === 'tree' && gone) dummy.rotateX(o.fall * o.fall * 1.5)
  else if (o.wob > 0) dummy.rotateX(Math.sin(o.wob * 34) * 0.025)
  for (const [m, i, berry] of o.inst) {
    dummy.scale.setScalar((o.kind === 'bush' ? gone && berry : gone && o.fall >= 1) ? 0.0001 : o.s)
    dummy.updateMatrix()
    m.setMatrixAt(i, dummy.matrix)
    m.instanceMatrix.needsUpdate = true
  }
}
const forageSet = k => forageMesh[k] ||= cached('prop' + k, PROPS[k]).map(([m, g]) => { const i = new THREE.InstancedMesh(g.low ||= thin(g, 0.065), MATS[m], 60); i.castShadow = true; i.frustumCulled = false; scene.add(i); return i })
function stepNature(dt) {
  for (const o of fallSet) {
    if (o.hp <= 0 && o.fall < 1) o.fall = Math.min(1, o.fall + dt * (o.kind === 'tree' ? 1.1 : 4))
    if (o.wob > 0) o.wob -= dt
    placeNature(o)
    if (o.wob <= 0 && (o.hp > 0 || o.fall >= 1)) fallSet.delete(o)
  }
  const far = QUALITY[gfx.level].far
  for (const c of cells) { const d = Math.hypot(camera.position.x - c.x, camera.position.z - c.z), hi = d < QUALITY[gfx.level].near; c.hi.visible = hi; c.lo.visible = !hi && d < far + 70 }
  for (const t of terrain.children) { const u = t.userData, d = Math.max(Math.abs(camera.position.x - u.x), Math.abs(camera.position.z - u.z)) - 32, g = u.fine[d < QUALITY[gfx.level].near * 0.8 ? 0 : d < 110 || u.far ? 1 : 2]; if (t.geometry !== g) t.geometry = g }
  forageAt -= dt
  if (forageAt > 0) return
  forageAt = 0.4
  const by = {}
  for (const f of W.forage) if ((f.on || f.k === 'chest') && Math.hypot(f.x - camera.position.x, f.z - camera.position.z) < 85) (by[f.k === 'chest' ? (f.on ? 'chest' : 'open') + f.tier : f.k] ||= []).push(f)
  for (const d of W.drops) (by[d.i === 'shard' ? 'shard' : 'bag'] ||= []).push(d)
  for (const k of PROP_KINDS) {
    const list = by[k] || [], set = forageSet(k)
    list.length = Math.min(60, list.length)
    list.forEach((f, i) => { dummy.position.set(f.x, hAt(f.x, f.z) + (k === 'shard' ? 0.6 : f.tier >= 0 ? -0.04 : 0), f.z); dummy.rotation.set(0, f.r || f.id, 0); dummy.scale.setScalar(k === 'bag' ? 1.3 : 1.25); dummy.updateMatrix(); for (const m of set) m.setMatrixAt(i, dummy.matrix) })
    for (const m of set) { m.count = list.length; m.visible = list.length > 0; m.instanceMatrix.needsUpdate = true }
  }
}

const objs = new Map(), pool = {}, sites = {}
function clearViews() {
  for (const [id, o] of objs) dropView(id, o)
  for (const k in sites) { scene.remove(sites[k].g); delete sites[k] }
  shots.length = 0
}
function viewOf(u) {
  let o = objs.get(u.id)
  const l = lookOf(u.k, u.team, u.sub), key = l + (l === 'worker' ? u.team : '')
  if (o && o.key !== key) { dropView(u.id, o); o = null }
  if (o) return o
  o = (pool[key] ||= []).pop()
  if (!o) { o = makeUnit(l, u.team); o.key = key; o.scale = LOOK[l] }
  Object.assign(o, { x: u.x, z: u.z, y: null, dir: u.dir || 0, speed: 0, run: 0, walk: rnd(0, 6), swing: 0, combo: 0, phase: rnd(0, 6), atk: u.atk, spin: 0, fall: 0, hero: u.k === 'hero' })
  if (o.item) { o.R.foreR.remove(o.item); o.item = null; o.itemId = '' }
  objs.set(u.id, o)
  scene.add(o.mesh)
  return o
}
function dropView(id, o) { scene.remove(o.mesh); objs.delete(id); pool[o.key].push(o) }
const heldBy = u => { const r = W.realms[u.team]; return net.role === 'client' && u.team !== me ? r.wp : weaponOf(r) }
function hold(o, id) {
  if (o.itemId === id) return
  if (o.item) o.R.foreR.remove(o.item)
  o.itemId = id
  o.item = id ? makeItem(id) : null
  if (!o.item) return
  const b = BONES[4]
  if (o.grip) o.item.position.copy(o.grip); else o.item.position.set(HAND[0] - b[2], HAND[1] - b[3], HAND[2] - b[4] + 0.02)
  o.R.foreR.add(o.item)
}
const STORM = { staff: '#4fd8ff', fire: '#ff7a26', frost: '#bfe8ff' }, ARC_MAX = 260
let storm = null, arcN = 0
function initStorm() {
  const g = new THREE.BufferGeometry(), idx = []
  for (let i = 0; i < ARC_MAX; i++) idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2)
  for (const [n, k] of [['position', 3], ['color', 3], ['uv', 2]]) g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(ARC_MAX * 4 * k), k).setUsage(THREE.DynamicDrawUsage))
  g.setIndex(idx)
  const add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }
  const bolts = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ ...add, vertexColors: true, side: THREE.DoubleSide, map: canvasTex(32, (x, n) => { const q = x.createLinearGradient(0, 0, 0, n); q.addColorStop(0, '#000'); q.addColorStop(0.36, '#3a3a3a'); q.addColorStop(0.5, '#fff'); q.addColorStop(0.64, '#3a3a3a'); q.addColorStop(1, '#000'); x.fillStyle = q; x.fillRect(0, 0, n, n) }) }))
  bolts.frustumCulled = false; bolts.renderOrder = 3
  const crack = canvasTex(512, (x, n) => {
    const R = seeded(23), c = n / 2
    x.fillStyle = '#000'; x.fillRect(0, 0, n, n)
    const halo = x.createRadialGradient(c, c, n * 0.08, c, c, n * 0.48); halo.addColorStop(0, '#15323c'); halo.addColorStop(0.6, '#0b1c24'); halo.addColorStop(1, '#000'); x.fillStyle = halo; x.fillRect(0, 0, n, n)
    const vein = (px, py, a, len, w) => {
      const pts = [[px, py]]
      for (let i = 0; i < len; i++) { a += (R() - 0.5) * 1.1; px += Math.cos(a) * 15; py += Math.sin(a) * 15; pts.push([px, py]); if (w > 1.4 && R() < 0.3) vein(px, py, a + (R() < 0.5 ? -0.9 : 0.9), len * 0.5, w * 0.55) }
      for (const [k, s] of [[5.5, '#0c3a4c'], [2.4, '#2aa8d8'], [0.8, '#e8ffff']]) { x.lineCap = x.lineJoin = 'round'; pts.forEach((p, i) => { if (!i) return; x.strokeStyle = s; x.lineWidth = w * k * (1 - i / pts.length * 0.85); x.beginPath(); x.moveTo(...pts[i - 1]); x.lineTo(...p); x.stroke() }) }
    }
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + R() * 0.4; vein(c + Math.cos(a) * 26, c + Math.sin(a) * 26, a, 9 + R() * 5, 2 + R()) }
    const fade = x.createRadialGradient(c, c, n * 0.3, c, c, n * 0.5); fade.addColorStop(0, 'rgba(0,0,0,0)'); fade.addColorStop(1, '#000'); x.fillStyle = fade; x.fillRect(0, 0, n, n)
  })
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 3.6, 8, 8).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ ...add, map: crack, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }))
  ground.renderOrder = 2; ground.frustumCulled = false
  const glow = glowTex(), halo = () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ ...add, map: glow })); s.renderOrder = 3; return s }
  storm = { bolts, ground, gem: halo(), palm: halo(), at: new Float32Array(2) }
  scene.add(bolts, ground, storm.gem, storm.palm)
}
const arcA = new THREE.Vector3(), arcB = new THREE.Vector3(), arcD = new THREE.Vector3(), arcS = new THREE.Vector3(), arcE = new THREE.Vector3()
function arc(a, b, wide, jag, seed, color, power, n = 7) {
  const P = storm.bolts.geometry.attributes, len = arcD.copy(b).sub(a).length()
  let px = a.x, py = a.y, pz = a.z
  arcS.crossVectors(arcD, arcE.copy(camera.position).sub(a)).normalize()
  for (let i = 1; i <= n && arcN < ARC_MAX; i++) {
    const t = i / n, k = i === n ? 0 : jag * len, x = a.x + arcD.x * t + (hash2(seed, i) - 0.5) * k, y = a.y + arcD.y * t + (hash2(seed + 7, i) - 0.5) * k, z = a.z + arcD.z * t + (hash2(seed + 13, i) - 0.5) * k, q = arcN * 4, w0 = wide * (1.1 - (i - 1) / n * 0.8), w1 = wide * (1.1 - t * 0.8)
    P.position.array.set([px + arcS.x * w0, py + arcS.y * w0, pz + arcS.z * w0, px - arcS.x * w0, py - arcS.y * w0, pz - arcS.z * w0, x + arcS.x * w1, y + arcS.y * w1, z + arcS.z * w1, x - arcS.x * w1, y - arcS.y * w1, z - arcS.z * w1], q * 3)
    for (let j = 0; j < 4; j++) { P.color.array.set([color.r * power, color.g * power, color.b * power], (q + j) * 3); P.uv.array.set([0.5, j % 2], (q + j) * 2) }
    px = x; py = y; pz = z; arcN++
  }
}
const stormC = new THREE.Color()
function drawStorm(o, dt, now) {
  const near = o && o.mesh.visible && camera.position.distanceToSquared(o.mesh.position) < 2500, hot = near && STORM[o.itemId]
  arcN = 0
  storm.still = mix(storm.still || 0, near && hot && o.run < 0.3 && !o.sit && !o.lift && o.fall < 0.1 ? 1 : 0, Math.min(1, dt * 3))
  storm.ground.visible = !!near && storm.still > 0.03
  storm.gem.visible = !!hot; storm.palm.visible = !!near && o.fall < 0.5
  if (near) {
    const col = stormC.set(hot || STORM.staff), beat = Math.floor(now * 13), k = 0.75 + 0.25 * Math.sin(now * 9) * Math.sin(now * 5.3), lots = gfx.level > 0, s = o.scale
    o.mesh.updateMatrixWorld(true)
    const claw = o.R.foreL.localToWorld(arcB.set(0.05, -0.5, 0.05)).clone()
    storm.palm.position.copy(claw); storm.palm.scale.setScalar(0.62 * s * k); storm.palm.material.color.set(STORM.staff).multiplyScalar(0.55)
    if (hot) {
      const tip = o.item.localToWorld(new THREE.Vector3(0, 1.0, 0))
      storm.gem.position.copy(tip); storm.gem.scale.setScalar(1.25 * s * k); storm.gem.material.color.copy(col).multiplyScalar(0.36 + (o.swing > 0 ? 0.6 : 0))
      if (lots) for (let i = 0; i < 3; i++) {
        const g = hash2(beat, i) * TAU, h = 0.72 + hash2(beat, i + 5) * 0.4
        if (hash2(beat, i + 9) < 0.3) continue
        arc(o.item.localToWorld(arcA.set(0, h, 0)), o.item.localToWorld(arcB.set(Math.sin(g) * 0.24, h + 0.12 + hash2(beat, i + 3) * 0.2, Math.cos(g) * 0.24)), 0.03 * s, 0.55, beat + i * 31, col, 1.5, 6)
      }
      if (lots && beat % 5 < 3) for (let i = 0, g = beat * 0.7; i < 4; i++) arc(o.item.localToWorld(arcA.set(Math.sin(g + i * 1.5) * 0.09, 0.62 - i * 0.2, Math.cos(g + i * 1.5) * 0.09)), o.item.localToWorld(arcB.set(Math.sin(g + i * 1.5 + 1.5) * 0.09, 0.42 - i * 0.2, Math.cos(g + i * 1.5 + 1.5) * 0.09)), 0.022 * s, 0.4, beat + i * 17, col, 1.2, 4)
    }
    col.set(STORM.staff)
    if (lots && o.fall < 0.5) for (let i = 0; i < 4; i++) {
      if (hash2(beat, i + 20) < 0.25) continue
      const f = (i - 1.5) * 0.03
      arc(o.R.foreL.localToWorld(arcA.set(0.03 + hash2(beat, i) * 0.03, -0.5, 0.05 + f)), o.R.foreL.localToWorld(arcB.set((hash2(beat, i + 2) - 0.4) * 0.3, -0.68 - hash2(beat, i + 4) * 0.16, 0.05 + f * 3)), 0.022 * s, 0.5, beat + 50 + i * 23, col, 1.4, 5)
    }
    if (storm.ground.visible) {
      const p = o.mesh.position, G = storm.ground, a = G.geometry.attributes.position
      if (Math.hypot(storm.at[0] - p.x, storm.at[1] - p.z) > 0.15) { storm.at[0] = p.x; storm.at[1] = p.z; G.position.set(p.x, 0, p.z); for (let i = 0; i < a.count; i++) a.setY(i, hAt(p.x + a.getX(i), p.z + a.getZ(i)) + 0.05); a.needsUpdate = true }
      G.material.color.setScalar(storm.still * (0.7 + 0.3 * k))
      if (lots) for (let i = 0; i < 3; i++) { if (hash2(beat, i + 40) < 0.55) continue; const g = hash2(beat, i + 41) * TAU, r = 0.35 + hash2(beat, i + 42) * 0.7, q = r + 0.35; arc(arcA.set(p.x + Math.sin(g) * r, hAt(p.x + Math.sin(g) * r, p.z + Math.cos(g) * r) + 0.06, p.z + Math.cos(g) * r), arcB.set(p.x + Math.sin(g + 0.4) * q, hAt(p.x + Math.sin(g + 0.4) * q, p.z + Math.cos(g + 0.4) * q) + 0.12 + hash2(beat, i + 43) * 0.35, p.z + Math.cos(g + 0.4) * q), 0.026 * s, 0.5, beat + 90 + i * 11, col, 1.1 * storm.still, 5) }
    }
  }
  const g = storm.bolts.geometry
  g.setDrawRange(0, arcN * 6)
  storm.bolts.visible = arcN > 0
  for (const n in g.attributes) { const a = g.attributes[n]; a.clearUpdateRanges(); a.addUpdateRange(0, arcN * 4 * a.itemSize); a.needsUpdate = arcN > 0 }
}
function restItem(o) {
  const a = o.R.armR.rotation.x + o.R.foreR.rotation.x + o.R.chest.rotation.x + o.R.hips.rotation.x, q = o.item.rotation
  q.y = q.z = 0
  if (o.cast) q.x = -a + (o.swing > 0 ? Math.sin(o.swing * Math.PI) * 0.7 : 0.04 + o.run * 0.12)
  else if (o.aim) q.x = o.swing > 0 ? -a : 0.2
  else if (o.swing > 0) q.x = 0.35
  else if (o.itemId === 'torch') q.x = -a - 0.5
  else if (o.look === 'ogre') { q.x = -a - mix(1.5, 1.32, o.run); q.y = mix(-0.03, -0.3, o.run) }
  else { q.x = -a + mix(0.62, 0.3, o.run); q.y = -0.42 }
}
const SADDLE = { horse: 1.5, griffin: 1.58, boar: 1.5 }
function seatOf(u, o) {
  const s = u.ride && W.mounts[u.team], steed = s && !s.dead && viewOf(s)
  if (!steed || steed.y === null) return null
  return steed.y + (SADDLE[steed.look] + steed.R.body.position.y - 1.15) * steed.scale - (o.hipY || 0.92) * o.scale
}
function drawUnits(dt, now) {
  frameNo++
  const far = Math.min(150, QUALITY[gfx.level].far)
  for (const u of W.ents) if (u.k === 'mount') drawUnit(u, dt, now, far)
  for (const u of W.ents) if (u.k !== 'mount') drawUnit(u, dt, now, far)
  for (const [id, o] of objs) if (o.seen !== frameNo) dropView(id, o)
}
function drawUnit(u, dt, now, far) {
  if (u.dead) return
  const o = viewOf(u), p = seen(u), m = o.mesh
  o.seen = frameNo
  const v = dt > 0 ? Math.min(20, Math.hypot(p.x - o.x, p.z - o.z) / dt) : 0
  o.speed = mix(o.speed, v, Math.min(1, dt * 14))
  o.x = p.x; o.z = p.z
  const d = Math.hypot(p.x - camera.position.x, p.z - camera.position.z), own = u.k === 'hero' && (u.team === me || !running)
  m.visible = !u.hid && d < far && !(d < 1.2)
  if (u.atk !== o.atk) { o.atk = u.atk; o.swing = 1; o.combo++ }
  o.swing = Math.max(0, o.swing - dt * (o.hero ? (o.look === 'ogre' ? 1.7 : 2.5) : 2))
  const turn = Math.atan2(Math.sin((u.dir || 0) - o.dir), Math.cos((u.dir || 0) - o.dir))
  o.dir += turn * Math.min(1, dt * 12)
  if (!m.visible) { o.y = null; return }
  const gy = hAt(p.x, p.z), wet = p.x < 500 && gy < WATER_Y ? WATER_Y - 0.25 : gy, flying = u.k === 'mount' ? heroOf(u.team)?.fly && heroOf(u.team)?.ride : u.fly
  let y = wet + (o.look === 'shade' || o.look === 'faceless' ? 0.2 + Math.sin(now * 3 + o.phase) * 0.12 : 0)
  o.lift = mix(o.lift || 0, flying ? 0.5 + Math.min(1.9, o.speed * 0.16) : 0, Math.min(1, dt * 4))
  const seat = seatOf(u, o)
  o.y = seat ?? (o.y === null ? y + o.lift : mix(o.y, y + o.lift, Math.min(1, dt * 16)))
  if (o.spin > 0) o.spin -= dt
  o.fall = mix(o.fall, u.down ? 1 : 0, Math.min(1, dt * 6))
  m.position.set(p.x, o.y + o.fall * 0.25, p.z)
  m.rotation.set(-1.45 * o.fall, o.dir + (o.spin > 0 ? o.spin / 0.45 * TAU : 0), 0, 'YXZ')
  m.castShadow = d < 40
  if (o.item) o.item.castShadow = d < 26
  if (d > 70 && (frameNo + u.id) % 3) return
  if (o.hero) {
    const id = u.down ? null : heldBy(u), w = id && ITEM[id].w
    hold(o, id)
    o.sit = u.ride ? Math.min(1, o.speed / 8) + 0.01 : 0
    o.aim = id === 'bow' || id === 'crossbow'; o.cast = ['staff', 'fire', 'frost'].includes(id)
    if (o.sit) o.speed = 0
    if (!w) o.aim = o.cast = 0
  } else { o.aim = o.look === 'archer0'; o.cast = o.look === 'archer1' || o.look === 'cleric'  }
  o.laden = u.k === 'mount' && !!heroOf(u.team)?.ride
  pose(o, now, d > 70 ? dt * 3 : dt)
  { const q = QUALITY[gfx.level], g = d > q.crowd * (o.hero ? 1.6 : 1) ? o.far : d > 14 || gfx.level === 0 || !own ? o.rough : o.fine; if (m.geometry !== g) m.geometry = g; if (o.item) o.item.geometry = d > q.crowd ? o.item.low : o.item.fine }
  if (o.spin > 0) { o.R.armR.rotation.set(-1.5, 0, -0.9); o.R.cape1.rotation.x = 1 }
  if (o.item) restItem(o)
  if (d < 60) {
    if (u.burn > 0 && Math.random() < dt * 14) emit(p.x + rnd(-0.3, 0.3), o.y + rnd(0.5, 1.8), p.z + rnd(-0.3, 0.3), '#ff8a2a', 0.3, 0.5, 0, 1.6, 0, 0, 3, 0.8, -0.6)
    if (u.slow > 0 && Math.random() < dt * 8) emit(p.x + rnd(-0.4, 0.4), o.y + rnd(0.3, 1.8), p.z + rnd(-0.4, 0.4), '#a8e8ff', 0.14, 0.7, 0, -0.4, 0, 0, 2, 0.9, 0)
    if (o.look === 'spirit' && Math.random() < dt * 26) emit(p.x + rnd(-0.25, 0.25), o.y + rnd(0.3, 2), p.z + rnd(-0.25, 0.25), '#ff8a2a', 0.26, 0.5, 0, 1.8, 0, 0, 2.6, 0.7, -0.6)
    if (u.stun > 0 && Math.random() < dt * 8) { const a = now * 6 + u.id; emit(p.x + Math.cos(a) * 0.5, o.y + 1.9 * o.scale, p.z + Math.sin(a) * 0.5, '#ffe27a', 0.16, 0.4, 0, 0, 0, 0, 3, 1, 0) }
    if (o.itemId === 'torch' && Math.random() < dt * 20) { o.item.getWorldPosition(tmpV); emit(tmpV.x + Math.sin(o.dir) * 0.3, tmpV.y + 0.75, tmpV.z + Math.cos(o.dir) * 0.3, '#ff9a2a', 0.22, 0.4, 0, 1.6, 0, 0, 3, 0.8, -0.5) }
    if (o.speed > 9 && !flying && Math.random() < dt * 12) puff(p.x, p.z, '#c9b48a', 1, 0.5, 0.2, 0.5)
  }
}

const shadowSwap = []
function lodSite(g, at, near) {
  const d = Math.hypot(camera.position.x - at.x, camera.position.z - at.z), q = QUALITY[gfx.level]
  g.visible = d < q.far + 60
  if (g.userData.low === (g.userData.low = d > near * (0.6 + gfx.level * 0.3))) return
  g.traverse(o => { if (o.low) o.geometry = g.userData.low ? o.low : o.fine })
}
function dressShadows() {
  const draw = renderer.shadowMap.render
  renderer.shadowMap.render = (...a) => {
    if (!renderer.shadowMap.needsUpdate) return
    const swap = (o, g) => { if (o.geometry !== g) { shadowSwap.push(o, o.geometry); o.geometry = g } }
    for (const o of objs.values()) if (o.mesh.visible && o.mesh.castShadow) { swap(o.mesh, o.far); if (o.item) swap(o.item, o.item.low) }
    for (const k in sites) if (sites[k].g.visible) sites[k].g.traverse(o => { if (o.low) swap(o, o.low) })
    for (const c of cells) if (c.hi.visible) { c.hi.visible = false; c.lo.visible = true; c.turn = true }
    draw.apply(renderer.shadowMap, a)
    for (let i = 0; i < shadowSwap.length; i += 2) shadowSwap[i].geometry = shadowSwap[i + 1]
    shadowSwap.length = 0
    for (const c of cells) if (c.turn) { c.hi.visible = true; c.lo.visible = false; c.turn = false }
  }
}
function drawSites(now) {
  const put = (key, sig, make, x, z, ry = 0) => {
    const s = sites[key]
    if (s?.sig === sig) return s.g
    if (s) scene.remove(s.g)
    const g = make()
    if (!g) { delete sites[key]; return null }
    g.position.set(x, hAt(x, z), z); g.rotation.y = ry
    scene.add(g)
    sites[key] = { sig, g }
    return g
  }
  const drop = key => { if (sites[key]) { scene.remove(sites[key].g); delete sites[key] } }
  for (const r of W.realms) {
    const h = HILLS[r.i], own = ownerOf(r.i), team = own < 0 ? 3 : own, g = put('c' + r.i, `${team}|${r.clvl}`, () => makeCastle(team, r.clvl, r.i), h.x, h.z, h.face)
    const f = g.getObjectByName('flag'), k = g.getObjectByName('ring'), s = g.getObjectByName('sky')
    if (f) f.rotation.y = Math.sin(now * 0.5 + r.i) * 0.3 - 0.3
    if (k) { k.rotation.y = now * 0.35; k.position.y += (Math.sin(now * 0.8) * 0.004) }
    if (s) s.position.y = Math.sin(now * 0.5) * 0.35
    lodSite(g, h, 58)
    const show = running && r.i === me && r.alive
    for (const p of r.plots) {
      const a = Math.atan2(p.x - h.x, p.z - h.z)
      if (p.type) lodSite(put(`p${r.i}${p.k}`, p.type + p.lvl, () => makeBuilding(p.type, p.lvl, r.i), p.x, p.z, a), p, 34)
      else if (p.was) lodSite(put(`p${r.i}${p.k}`, 'ruin' + p.was, () => makeRuin(p.was, r.i), p.x, p.z, a), p, 30)
      else if (show && p.k < openPlots(r)) put(`p${r.i}${p.k}`, 'plot', makePlot, p.x, p.z, a)
      else if (show && r.i === me && r.land < LAND_COST.length && p.k < openPlots(r) + 4) put(`p${r.i}${p.k}`, 'lot', makeLot, p.x, p.z, a)
      else drop(`p${r.i}${p.k}`)
    }
    for (const s of r.wall.seg) {
      const key = `w${r.i}:${s.k}`, lvl = r.wall.lvl, gated = isGate(s)
      if (!lvl) { drop(key); drop(key + 'd'); continue }
      const cut = s.hp <= 0 ? 1 : 0
      lodSite(put(key, `${lvl}${cut}`, () => makeWall(r.i, lvl, gated ? 1 : 0, cut, lvl > 2 ? 1 : 0), h.x, h.z, s.a), s, 40)
      if (!gated) continue
      if (cut) { drop(key + 'd'); continue }
      const d = put(key + 'd', 'door', () => makeDoor(r.i), h.x, h.z, s.a), near = Math.hypot(camera.position.x - s.x, camera.position.z - s.z)
      d.visible = near < 90
      if (near > 60) continue
      if (!((s.look = (s.look || 0) - 1) > 0)) { s.look = 8; s.open = W.ents.some(u => !u.dead && !u.hid && u.team < 3 && !hostile(u.team, r.i) && Math.abs(u.x - s.x) < 5 && Math.abs(u.z - s.z) < 5) }
      s.lift = mix(s.lift || 0, s.open ? 1 : 0, 0.12)
      d.position.y = hAt(h.x, h.z) - s.lift * 3.3
    }
  }
}

const shots = [], shotPool = {}
const SHOT = { arrow: null, bolt: ['#7fd8ff', 0.16], fire: ['#ff7a1a', 0.24], frost: ['#d8f6ff', 0.2], dark: ['#9a3cff', 0.32], stars: ['#bfe8ff', 0.3], rock: ['#8d8474', 0.22, 1], bomb: ['#2b2a33', 0.24, 1] }
function shotMesh(kind) {
  const free = (shotPool[kind] ||= []).pop()
  if (free) return free
  if (kind === 'arrow') return assemble(cached('arrow', () => { const { add, done } = kit(); add('wood', rod(V(0, 0, -0.55), V(0, 0, 0.45), 0.028, 0.028, 6), '#8a5a34'); add('gold', lathe([[0.06, 0], [0, 0.22]], 6).rotateX(Math.PI / 2).translate(0, 0, 0.45), '#c9d2dc'); for (const a of [0, 1.57]) add('plain', rbox(0.18, 0.012, 0.24, 0.004).rotateZ(a).translate(0, 0, -0.45), '#f3efe6'); return done() }))
  const [c, r, dull] = SHOT[kind]
  const m = new THREE.Mesh(cached('shotball', () => ball(1, 1, 1, 12)), dull ? new THREE.MeshStandardMaterial({ color: c, roughness: 0.9 }) : new THREE.MeshBasicMaterial({ color: C(c).multiplyScalar(3) }))
  m.scale.setScalar(r)
  return m
}
function addShot(kind, x, z, h, tx, tz, id, d, ty, delay = 0, y0 = null) {
  if (shots.length > 90) return
  const m = shotMesh(kind)
  m.visible = false
  scene.add(m)
  shots.push({ kind, m, x, z, y: y0 ?? hAt(x, z) + h, tx, tz, ty, id, d, t: -delay / d })
}
function drawShots(dt) {
  for (let i = shots.length - 1; i >= 0; i--) {
    const s = shots[i], o = s.id && objs.get(s.id)
    s.t += dt / s.d
    if (s.t < 0) continue
    if (o) { s.tx = o.x; s.tz = o.z }
    const f = Math.min(1, s.t), arc = { arrow: 0.07, rock: 0.14, bomb: 0.2, stars: 0 }[s.kind] ?? 0.03, len = Math.hypot(s.tx - s.x, s.tz - s.z)
    tmpV.set(mix(s.x, s.tx, f), mix(s.y, hAt(s.tx, s.tz) + s.ty, f) + Math.sin(f * Math.PI) * len * arc, mix(s.z, s.tz, f))
    if (s.kind === 'arrow' && s.m.visible) s.m.lookAt(tmpV.clone().multiplyScalar(2).sub(s.m.position))
    s.m.position.copy(tmpV); s.m.visible = true
    const c = SHOT[s.kind]
    if (c && !c[2] && Math.random() < dt * 60) emit(tmpV.x, tmpV.y, tmpV.z, c[0], c[1] * 1.6, 0.35, rnd(-0.4, 0.4), rnd(-0.4, 0.4), rnd(-0.4, 0.4), 0, 2.4, 0.7, -0.7)
    if (s.t < 1) continue
    if (c && !c[2]) sparks(tmpV.x, tmpV.y, tmpV.z, c[0], 5, 3)
    s.m.visible = false; scene.remove(s.m); shotPool[s.kind].push(s.m); shots.splice(i, 1)
  }
}
let flashT = 0
function light(x, z, color, power = 60) { flash.position.set(x, hAt(x, z) + 2.5, z); flash.color.set(color); flashT = power }

const pings = [], pingMat = team => new THREE.MeshBasicMaterial({ color: C(TEAM[team]).multiplyScalar(2.6), transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false })
function addPing(x, z, team) {
  const m = new THREE.Mesh(cached('beam', () => new THREE.CylinderGeometry(0.35, 0.35, 26, 12, 1, true).translate(0, 13, 0)), pingMat(team))
  m.position.set(x, hAt(x, z), z)
  scene.add(m)
  pings.push({ m, x, z, team, t: 0 })
}

const pal = a => a.map(c => window.THREE && C(c))
const GA = pal(['#477a22', '#3f6d1c', '#8a6a22', '#6d7350']), GB = pal(['#86ac36', '#7a9a30', '#b58a35', '#94966e'])
const LEAF = pal(['#6fa838', '#3f7d28', '#d9691a', '#d3dbe2']), LEAF2 = pal(['#6fa838', '#4c8230', '#a8742a', '#c3cdd3']), PINE = pal(['#4f8a52', '#467d50', '#4f7f4c', '#a9c2c6'])
const SKYS = window.THREE && { top: pal(['#2f78d0', '#2569c8', '#4a83bd', '#7f9fbd']), hor: pal(['#bfe0f2', '#c2dcf0', '#ead6ba', '#d5dfe8']), duskT: C('#4a5a9c'), duskH: C('#f59a5c'), nightT: C('#050b22'), nightH: C('#1c2c52') }
const camPos = window.THREE && new THREE.Vector3(0, 30, 80), camLook = window.THREE && new THREE.Vector3(0, 6, 42)
const focusRealm = () => W.realms[me].alive ? me : (W.realms[me].lord >= 0 && W.realms[W.realms[me].lord].alive ? W.realms[me].lord : Math.max(0, W.realms.findIndex(r => r.alive)))
const focusView = () => objs.get(heroOf(focusRealm())?.id)

function blockedAt(p) {
  const zone = zoneOf(p)
  if (zone === 2) { const c = HALL(hallOf(p.x)), x = p.x - c.x, z = p.z - c.z; return Math.abs(x) > 12.7 || z < -16.4 || z > 16.4 || p.y > 11 - Math.abs(x) * 0.25 || p.y < hAt(p.x, p.z) + 0.4 || HALL_SOLID.some(([u, v, r], i) => i < 8 && Math.hypot(x - u, z - v) < r + 0.15) }
  if (zone === 3) return p.y < 0.4 || Math.hypot(p.x - VAL.x, p.z - VAL.z) > 16.5
  if (zone === 1) return caveEdge(p.x, p.z) > -0.3 || p.y < hAt(p.x, p.z) + 0.5 || p.y > caveCeil(p.x, p.z) - 0.4
  if (p.y < hAt(p.x, p.z) + 0.35) return true
  for (const s of W.structs) {
    const d = Math.hypot(p.x - s.x, p.z - s.z), big = s.castle
    if (!big && !s.type) continue
    if (d < (big ? 9.6 : s.r * 0.8) && p.y < hAt(s.x, s.z) + (big ? (d < 6 ? 17 : 9) : 4.2)) return true
  }
  for (const r of W.realms) if (r.wall.lvl) { const h = HILLS[r.i]; if (Math.abs(Math.hypot(p.x - h.x, p.z - h.z) - WALL_R) < 0.8 && segAt(r, p).hp > 0 && p.y < h.h + [0, 3, 4, 5.4][r.wall.lvl]) return true }
  return false
}
function moveCamera(dt, now) {
  const tall = camera.aspect < 0.8 ? 1.25 : 1, k = firstFrame ? 1 : Math.min(1, dt * 14)
  if (!running) {
    const i = menuCam.role, h = HILLS[i], wide = camera.aspect > 1, soft = firstFrame ? 1 : Math.min(1, dt * 3)
    let tx, ty, tz, lx, ly, lz
    if (menuCam.close) {
      const s = LOOK[HEROES[i]], c = front(i, 17), e = front(i, 17 + 4.3 * s * tall, 1.4), y = hAt(c.x, c.z)
      const off = wide ? -1.35 * s : 0, side = front(i, 17, off)
      tx = e.x; tz = e.z; ty = y + 1.75 * s; lx = side.x; lz = side.z; ly = y + (wide ? 1.35 : 0.35) * s
    } else {
      const a = h.face + 0.5 + (calm ? 0 : Math.sin(now * 0.05) * 0.3), y = hAt(h.x, h.z), r = 37 * tall, off = wide ? 11 : 0
      tx = h.x + Math.sin(a) * r; tz = h.z + Math.cos(a) * r; ty = y + 8
      lx = h.x - Math.cos(a) * off; lz = h.z + Math.sin(a) * off; ly = y + (wide ? 8 : 3)
    }
    if (Math.hypot(tx - camPos.x, tz - camPos.z) > 60) { camPos.set(tx, ty, tz); camLook.set(lx, ly, lz) }
    camPos.lerp(tmpV.set(tx, ty, tz), soft); camLook.lerp(tmpV.set(lx, ly, lz), soft)
  } else {
    const o = focusView(), h = heroOf(focusRealm())
    look.idle += dt
    if (touchPlay && look.idle > 0.9 && o && o.speed > 0.6) look.yaw += clamp(-input.x, -1, 1) * 1.1 * dt
    const x = o ? o.x : HILLS[me].x, z = o ? o.z : HILLS[me].z, hy = (o?.y ?? hAt(x, z)), up = (me === 2 ? 2.5 : 2.2) + (h?.ride ? 0.5 : 0)
    if (Math.hypot(camLook.x - x, camLook.z - z) > 25) { camLook.set(x, hy + up, z); firstFrame = true; forageAt = 0 }
    camLook.x = x; camLook.z = z
    camLook.y = mix(camLook.y, hy + up, firstFrame ? 1 : Math.min(1, dt * 9))
    const cp = Math.cos(look.pitch), dir = tmpV.set(Math.sin(look.yaw) * cp, Math.sin(look.pitch), Math.cos(look.yaw) * cp), max = (me === 2 ? 8.2 : 7.2) * (h?.ride ? 1.35 : 1) * zoom * tall
    let far = max
    const rocks = nearRocks(x, z, max + 2)
    for (let d = 1; d <= max; d += 0.35) if (blockedAt(camPos.copy(camLook).addScaledVector(dir, d)) || rocks.some(o => dist(o, camPos) < 1.5 * o.s && camPos.y < hAt(o.x, o.z) + 1.6 * o.s)) { far = Math.max(1.4, d - 0.5); break }
    boom2 = far < boom2 ? mix(boom2, far, k) : mix(boom2, far, Math.min(1, dt * 4))
    camPos.copy(camLook).addScaledVector(dir, boom2)
    camPos.y = Math.max(camPos.y, hAt(camPos.x, camPos.z) + 0.4)
  }
  camera.position.copy(camPos)
  if (shake > 0) { shake -= dt; if (SET.shake && !calm) { camera.position.x += rnd(-0.08, 0.08); camera.position.y += rnd(-0.08, 0.08) } }
  camera.lookAt(camLook)
}
let rockCache = { x: 1e9, z: 0, list: [] }
function nearRocks(x, z, r) {
  if (Math.hypot(x - rockCache.x, z - rockCache.z) > 6) rockCache = { x, z, list: W.nature.filter(o => o.kind === 'rock' && Math.hypot(o.x - x, o.z - z) < 28) }
  return rockCache.list.filter(o => o.hp > 0)
}

function render(dt, now) {
  const s = season(), k = firstFrame ? 1 : Math.min(1, dt * 1.2), t = W.t < NIGHT ? W.t / NIGHT * 0.7 : 0.7 + (W.t - NIGHT) / (1 - NIGHT) * 0.3, hero = focusView(), zone = running && hero ? zoneOf(hero) : 0, cave = zone === 1, hall = zone === 2, arena = zone === 3
  U.uTime.value = now
  U.uA.value.lerp(GA[s], k); U.uB.value.lerp(GB[s], k)
  U.uSnow.value = mix(U.uSnow.value, s === 3 ? 1 : 0, k * 0.8)
  U.uFlower.value = mix(U.uFlower.value, s < 2 ? 1 : 0, k)
  MATS.leaf.color.lerp(LEAF[s], k); MATS.bush.color.lerp(LEAF2[s], k); MATS.pine.color.lerp(PINE[s], k)
  const night = cave ? 1 : hall ? 0.35 : arena ? 0 : smooth(0.64, 0.74, t) * (1 - smooth(0.95, 1, t))
  lightK = mix(1, 0.3, night)
  U.uAmb.value = mix(0.38, 0.05, night)
  U.uCut.value = running ? boom2 - 0.6 : 3
  MATS.leaf.alphaTest = s === 3 ? 0.62 : 0.42
  const dusk = cave || hall ? 0 : arena ? 0.75 : Math.max(smooth(0.5, 0.62, t) * (1 - smooth(0.66, 0.73, t)), 1 - smooth(0.0, 0.07, t), smooth(0.96, 1, t))
  const day = zone ? (arena ? 1 : 0) : (1 - smooth(0.65, 0.695, t)) * smooth(-0.02, 0.05, t), moon = zone ? 0 : smooth(0.705, 0.76, t) * (1 - smooth(0.95, 0.99, t))
  SKY_U.uTop.value.copy(SKYS.top[s]).lerp(SKYS.duskT, dusk * 0.6).lerp(SKYS.nightT, night)
  SKY_U.uHor.value.copy(SKYS.hor[s]).lerp(SKYS.duskH, dusk * 0.85).lerp(SKYS.nightH, night)
  SKY_U.uCloud.value.set('#ffffff').lerp(tc.set('#ffb98a'), dusk * 0.8).lerp(tc.set('#27355e'), night)
  SKY_U.uNight.value = night
  const sd = SKY_U.uSun.value
  if (arena) sd.set(0.55, 0.5, -0.65)
  else if (hall) sd.set(0.42, 1, 0.34)
  else if (t < 0.7) { const a = mix(0.35, Math.PI - 0.3, t / 0.7); sd.set(Math.cos(a), Math.sin(a) * 0.85 + 0.04, 0.62) } else sd.set(-0.5, 0.75, 0.5)
  sd.normalize()
  SKY_U.uSunC.value.set('#fff1d0').lerp(tc.set('#ff9a50'), dusk).multiplyScalar(Math.max(day, 0.02)).add(tc.set('#a9c4ff').multiplyScalar(moon * 0.6))
  const far = QUALITY[gfx.level].far
  if (cave) { scene.fog.color.set('#141a30'); scene.fog.near = 9; scene.fog.far = 58 } else if (hall) { scene.fog.color.set(['#5a4030', '#2f2a66', '#4a3420'][me]); scene.fog.near = 22; scene.fog.far = 90 } else if (arena) { scene.fog.near = 70; scene.fog.far = 260; scene.fog.color.copy(SKY_U.uHor.value) } else { scene.fog.color.copy(SKY_U.uHor.value); scene.fog.near = s === 3 ? 30 : 55; scene.fog.far = s === 3 ? Math.min(210, far) : far + 40 }
  sun.color.set('#fff0d2').lerp(tc.set('#ff9c55'), dusk).lerp(tc.set('#86a8ff'), night)
  sun.intensity = cave ? 0 : hall ? 1.7 : day * 3.5 + moon * 0.95
  if (hall) sun.color.set(['#ffd9a0', '#f2e6ff', '#ffc890'][me])
  hemi.intensity = cave ? 0.75 : hall ? 0.95 : mix(0.95, 0.42, night)
  hemi.color.set(hall ? ['#ffe6c4', '#ece2f4', '#ffdcb4'][me] : '#cfe4ff').lerp(tc.set('#6f8cff'), hall ? 0 : night)
  for (const m of lit) MATS[m].envMapIntensity = mix(0.6, 0.12, night)
  U.uSky.value.set(0.3, 0.36, 0.42).multiplyScalar(mix(0.42, 0.14, night))
  MATS.cave.envMapIntensity = 0.1
  const flick = 1 + Math.sin(now * 11) * 0.05 + Math.sin(now * 17) * 0.05
  torch.intensity = hall ? 14 * flick : night * (cave ? 34 : 26) * flick
  MATS.glow.color.set('#3a3138').lerp(tc.set('#ffb546').multiplyScalar(2.6), hall || arena ? 1 : Math.max(night, dusk * 0.8))
  if (hall && me === 1) MATS.glow.color.set('#9fd0ff').multiplyScalar(1.8)
  for (const g of [terrain, water, natureGroup, grass, flowers]) g.visible = !zone
  sky.visible = !cave && !hall
  caveGroup.visible = cave
  for (const z of [2, 3]) if (zone === z) zoneGroup(z).visible = true; else if (zones[z]) zones[z].g.visible = false

  stepNature(dt)
  drawUnits(dt, now)
  drawStorm(objs.get(heroOf(1)?.id), dt, now)
  drawSites(now)
  drawShots(dt)
  for (const w of waves) if (w.t < 1) { w.t += dt / w.life; const q = w.r * (0.25 + 0.75 * Math.sqrt(Math.min(1, w.t))); w.m.scale.set(q, 1, q); w.m.material.opacity = Math.max(0, 1 - w.t); w.m.visible = w.t < 1 }
  flashT = Math.max(0, flashT - dt * 160); flash.intensity = flashT
  for (let i = pings.length - 1; i >= 0; i--) { const p = pings[i]; p.t += dt; p.m.material.opacity = 0.5 * (1 - p.t / 12) * (0.7 + 0.3 * Math.sin(now * 5)); if (p.t > 12) { scene.remove(p.m); p.m.material.dispose(); pings.splice(i, 1) } }
  smoke -= dt
  if (smoke <= 0) {
    smoke = 0.5
    const c = camera.position
    for (const r of W.realms) if (Math.hypot(HILLS[r.i].x - c.x, HILLS[r.i].z - c.z) < 75) {
      for (const p of r.plots) if (p.was && Math.random() < 0.35) puff(p.x, p.z, '#4c4744', 1, 0.6, 1, 1.3); else if (p.type === 'house') puff(p.x + 0.7, p.z - 0.4, night > 0.5 ? '#3a4260' : '#c9c6c2', 1, 0.7, 4.8, 1.6)
      if (r.i === 2 && r.alive) puff(front(2, -3, 3).x, front(2, -3, 3).z, night > 0.5 ? '#4a4260' : '#b9b2a8', 2, 1.3, 13 + r.clvl * 2, 2)
    }
    if (arena) for (let i = 0; i < 3; i++) emit(VAL.x + rnd(-17, 17), rnd(0, 7), VAL.z + rnd(-17, 17), '#ffd76a', 0.09, 3.4, rnd(-0.3, 0.3), 0.35, rnd(-0.3, 0.3), 0, 2.4, 0.9, 0)
    if (W.final && !zone && Math.hypot(c.x, c.z) < 110) for (let i = 0; i < 5; i++) emit(rnd(-9, 9), hAt(0, 0) + 0.3, rnd(-9, 9), '#8a3cff', 0.5, 3, 0, 2.4, 0, 0, 2, 0.6, 0.4)
  }
  stepParts(dt)
  moveCamera(dt, now)
  const fr = running ? { x: hero ? hero.x : HILLS[me].x, z: hero ? hero.z : HILLS[me].z } : front(menuCam.role, 8), c = camera.position, ahead = running ? 2.6 : 1
  const fy = hAt(fr.x, fr.z), px = Math.round(c.x + (fr.x - c.x) * ahead), pz = Math.round(c.z + (fr.z - c.z) * ahead)
  sun.target.position.set(px, fy, pz)
  sun.position.set(px + sd.x * 95, fy + sd.y * 95, pz + sd.z * 95)
  const crystal = STORM[running && hero ? objs.get(heroOf(me)?.id)?.itemId : ''], cx = camera.position.x - fr.x, cz = camera.position.z - fr.z, cl = Math.hypot(cx, cz) || 1
  torch.position.set(fr.x + cx / cl * 1.1, fy + 3.5, fr.z + cz / cl * 1.1)
  torch.color.set(crystal ? '#ffffff' : cave ? '#ffd2a0' : '#ffbf80')
  if (crystal) torch.color.lerp(tc.set(crystal), hall ? 0.12 : 0.42)
  if (hall) {
    const q = Math.hypot(fr.x - HALL(me).x, fr.z + 13) < 12 ? [0, 4.5, -10.5] : [fr.x < HALL(me).x ? -10.5 : 10, 3, fr.z < -1 ? -6 : fr.z < 7 ? 3 : 10]
    gate.color.set(['#ffb060', '#d8b8ff', '#ff9440'][me]); gate.intensity = 30 * flick; gate.position.set(HALL(me).x + q[0], q[1], q[2])
  } else if (arena) { gate.color.set('#ffb050'); gate.intensity = 40; gate.position.set(VAL.x, 5, VAL.z - 14) } else if (cave) {
    let best = null, bd = 30
    for (const f of W.forage) if (f.on && f.k === 'crystal') { const d = Math.hypot(f.x - fr.x, f.z - fr.z); if (d < bd) { bd = d; best = f } }
    gate.color.set('#6fb8ff'); gate.intensity = best ? 30 : 0
    if (best) gate.position.set(best.x, hAt(best.x, best.z) + 1.6, best.z)
  } else {
    const i = [0, 1, 2].sort((a, b) => dist(HILLS[a], c) - dist(HILLS[b], c))[0], g = front(i, 12)
    gate.color.set(['#ffb870', '#7fc8ff', '#ff9a4a'][i]); gate.intensity = night * 46 * flick
    gate.position.set(g.x, hAt(g.x, g.z) + 4, g.z)
  }
  U.uF.value.set(c.x + (fr.x - c.x) * (running ? 3 : 0.9), c.z + (fr.z - c.z) * (running ? 3 : 0.9))
  U.uKing.value.set(fr.x, fy, fr.z)
  sky.position.copy(c)
  const mu = motes.material.uniforms
  mu.uC.value.set(c.x, fy, c.z)
  mu.uKind.value = s === 3 ? 0 : s === 2 && night < 0.5 ? 1 : 2
  motes.visible = !zone && (s === 3 || s === 2 || night > 0.5)
  drawBars()
  if (!cave && (gfx.level > 1 || frameNo % 2 || firstFrame)) renderer.shadowMap.needsUpdate = true
  POST.render(renderer, scene, camera)
  firstFrame = false
}

function drawBars() {
  let n = 0
  const put = (x, y, z, w, f, color) => {
    if (n >= 140 || camera.position.distanceToSquared(tmpV.set(x, y, z)) > 3600) return
    dummy.quaternion.copy(camera.quaternion)
    dummy.position.set(x, y, z); dummy.scale.set(w + 0.08, 0.17, 1); dummy.updateMatrix(); barsBg.setMatrixAt(n, dummy.matrix)
    tmpV.set(-w * (1 - f) / 2, 0, 0).applyQuaternion(camera.quaternion)
    dummy.position.add(tmpV); dummy.scale.set(Math.max(0.01, w * f), 0.1, 1); dummy.updateMatrix(); barsFg.setMatrixAt(n, dummy.matrix)
    barsFg.setColorAt(n, tmpC.set(color))
    n++
  }
  const col = t => t === me ? '#8fe05a' : t < 3 && W.ally[me][t] ? '#7fd0ff' : t < 3 && !W.war[me][t] ? '#ffd34d' : '#ff5a4a'
  if (running) {
    for (const u of W.ents) if (!(u.k === 'hero' && u.team === me) && !u.down && !u.hid && u.k !== 'mount' && u.hp > 0 && u.hp < u.max) { const o = objs.get(u.id); if (o?.mesh.visible && o.y !== null) put(o.x, o.y + (o.fine ? 2.35 : 1.95) * o.scale + 0.35, o.z, MOB[u.k].boss ? 3 : 1, u.hp / u.max, col(u.team)) }
    for (const s of W.structs) {
      if (!s.castle && !s.type) continue
      const r = W.realms[s.realm], hp = structHp(s), max = s.castle ? CASTLE_HP[r.clvl] : s.max, f = s.castle ? front(s.realm, 10) : s
      if (hp > 0 && hp < max) put(f.x, hAt(s.x, s.z) + (s.castle ? 9 : 5.5), f.z, s.castle ? 5 : 2.4, hp / max, col(s.realm))
    }
  }
  if (running) for (const r of W.realms) if (r.wall.lvl) for (const s of r.wall.seg) if (s.hp > 0 && s.hp < s.max) put(s.x, hAt(s.x, s.z) + [0, 4.4, 5, 6.6][r.wall.lvl], s.z, 2.4, s.hp / s.max, col(r.i))
  barsBg.count = barsFg.count = n
  barsBg.instanceMatrix.needsUpdate = barsFg.instanceMatrix.needsUpdate = true
  if (barsFg.instanceColor) barsFg.instanceColor.needsUpdate = true
}

const pause = () => new Promise(r => setTimeout(r))
const PROP_KINDS = ['flax', 'herb', 'iron', 'crystal', 'bag', 'shard', 'chest0', 'chest1', 'chest2', 'open0', 'open1', 'open2']
async function warm(tell) {
  cached('land', () => landData(420))
  const stage = new THREE.Group(), units = [], total = Object.keys(LOOK).length + 15
  let done = 0
  const step = async () => { tell(Math.min(1, ++done / total)); await pause() }
  const put = m => { stage.add(m); return m }
  for (const l in LOOK) {
    for (let t = 0; t < (l === 'worker' ? 3 : 1); t++) { const o = makeUnit(l, t); o.key = l + (l === 'worker' ? t : ''); o.scale = LOOK[l]; units.push(o); put(o.mesh) }
    await step()
  }
  for (const id in ITEM) put(makeItem(id))
  await step()
  for (let i = 0; i < 3; i++) { for (let l = 1; l < 4; l++) put(makeCastle(i, l, i)); await step() }
  for (const t in BUILD_KIT) for (let i = 0; i < 3; i++) for (const l of [1, 3]) put(makeBuilding(t, l, i))
  put(makePlot()); put(makeLot())
  await step()
  for (let i = 0; i < 3; i++) { for (const l of [1, 2, 3]) put(makeWall(i, l, 1, 0, l > 2 ? 1 : 0)); put(makeDoor(i)); put(makeRuin('tower', i)); put(makeRuin('house', i)) }
  await step()
  const spare = Object.keys(SHOT).map(k => [k, put(shotMesh(k))])
  put(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), pingMat(0)))
  const chip = natGeo().rock0[0][1], solid = m => { const o = put(new THREE.Mesh(chip, MATS[m])); o.castShadow = true }, many = m => { const o = put(new THREE.InstancedMesh(chip, MATS[m], 1)); o.castShadow = true }
  for (const m of ['stone', 'plain', 'stone']) { solid(m); many(m); put(makeUnit('wolf', 0).mesh) }
  scene.add(stage)
  firstFrame = true
  wave(0, 0, 1, '#fff')
  render(0.016, 0)
  await step()
  const shown = [], front = camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(30).add(camera.position)
  stage.children.forEach(o => o.position.copy(front))
  for (const k of PROP_KINDS) for (const m of forageSet(k)) m.count = 1
  scene.traverse(o => { if (o.isMesh || o.isPoints || o.isSprite || o.isGroup) shown.push([o, o.visible, o.frustumCulled]) })
  const pose = far => { for (const o of units) o.mesh.geometry = far ? o.far : o.fine; stage.traverse(o => { if (o.low) o.geometry = far ? o.low : o.fine }) }
  for (const [o] of shown) { o.visible = true; if (o.isMesh) o.frustumCulled = false }
  POST.size(32, 32)
  if (!POST.raw) renderer.setRenderTarget(POST.main)
  await Promise.race([renderer.compileAsync(scene, camera), new Promise(r => setTimeout(r, 20000))])
  await step()
  const bloom = POST.bloom
  POST.bloom = true
  for (const far of [false, true]) { pose(far); renderer.shadowMap.needsUpdate = true; POST.render(renderer, scene, camera); await step() }
  POST.bloom = bloom
  pose(false)
  for (const [o, v, c] of shown) { o.visible = v; o.frustumCulled = c }
  for (const o of units) pool[o.key] = [...(pool[o.key] || []), o]
  for (const [k, m] of spare) (shotPool[k] ||= []).push(m)
  stage.clear(); scene.remove(stage)
  fit()
  firstFrame = true
  tell(1)
}
function buildAhead() {
  const jobs = [], next = window.requestIdleCallback ? f => requestIdleCallback(f, { timeout: 4000 }) : f => setTimeout(f, 120)
  for (const t in BUILD_KIT) jobs.push(() => makeBuilding(t, 2, me), () => makeRuin(t, me))
  for (const g of [0, 1]) for (const l of [1, 2, 3]) for (const c of [0, 1]) jobs.push(() => makeWall(me, l, g, c, l > 2 ? 1 : 0))
  jobs.push(() => zoneGroup(2), () => zoneGroup(3))
  const go = () => { jobs.shift()?.(); if (jobs.length) next(go) }
  next(go)
}
