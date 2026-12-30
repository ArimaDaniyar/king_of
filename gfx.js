const C = h => new THREE.Color(h)
const U = {
  uTime: { value: 0 }, uA: { value: null }, uB: { value: null }, uSnow: { value: 0 }, uMask: { value: null }, uNoise: { value: null },
  uF: { value: null }, uKing: { value: null }, uFlower: { value: 1 }, uAmb: { value: 0.3 }, uCut: { value: 0 }, uWide: { value: 1 }, uSky: { value: null }
}
const MATS = {}

function dataTex(data, w, srgb) {
  const t = new THREE.DataTexture(data, w, w, THREE.RGBAFormat, THREE.UnsignedByteType)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.magFilter = THREE.LinearFilter
  t.minFilter = THREE.LinearMipmapLinearFilter
  t.generateMipmaps = true
  t.anisotropy = 4
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  t.needsUpdate = true
  return t
}
function surface(fn, depth, n = 256) {
  const hs = new Float32Array(n * n), col = new Uint8Array(n * n * 4), nor = new Uint8Array(n * n * 4)
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const [h, s] = fn(x / n, y / n), k = y * n + x, v = Math.max(0, Math.min(255, s * 255))
    hs[k] = h
    col[k * 4] = col[k * 4 + 1] = col[k * 4 + 2] = v
    col[k * 4 + 3] = 255
  }
  const at = (x, y) => hs[((y + n) % n) * n + (x + n) % n]
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const dx = (at(x - 1, y) - at(x + 1, y)) * depth, dy = (at(x, y - 1) - at(x, y + 1)) * depth, l = Math.hypot(dx, dy, 1), k = (y * n + x) * 4
    nor[k] = (dx / l * 0.5 + 0.5) * 255
    nor[k + 1] = (dy / l * 0.5 + 0.5) * 255
    nor[k + 2] = (1 / l * 0.5 + 0.5) * 255
    nor[k + 3] = 255
  }
  return { map: dataTex(col, n, true), normalMap: dataTex(nor, n, false) }
}
function bricks(u, v) {
  const rows = 8, cols = 4, r = Math.floor(v * rows), o = r % 2 * 0.5
  const cu = u * cols + o, c = Math.floor(cu) % cols, fu = cu - Math.floor(cu), fv = v * rows - r
  const wob = (fbm(u * 16, v * 16, 3, 16) - 0.5) * 0.12
  const e = Math.min(Math.min(fu, 1 - fu) * 2, Math.min(fv, 1 - fv)) + wob
  const k = smooth(0.03, 0.17, e), g = fbm(u * 32, v * 32, 3, 32), tone = 0.72 + hash2(c + 3, r + 11) * 0.26
  return [k * (0.8 + g * 0.35), mix(0.5, tone * (0.82 + g * 0.3), k)]
}
function tiles(u, v) {
  const rows = 8, cols = 8, r = Math.floor(v * rows), o = r % 2 * 0.5, cu = u * cols + o, fu = cu - Math.floor(cu), fv = v * rows - r
  const lip = 0.18 + Math.pow(Math.abs(fu - 0.5) * 2, 2) * 0.35
  const k = smooth(lip - 0.12, lip + 0.05, fv), tone = 0.72 + hash2(Math.floor(cu) % cols, r) * 0.28
  return [k * (1.15 - fv * 0.7) * (1 - Math.pow(Math.abs(fu - 0.5) * 2, 6) * 0.5), mix(0.42, tone, k) * (0.9 + fbm(u * 32, v * 32, 2, 32) * 0.2)]
}
function planks(u, v) {
  const c = Math.floor(u * 5), f = u * 5 - c, k = smooth(0, 0.07, Math.min(f, 1 - f)), g = fbm(u * 40, v * 5, 3, 0) * 0.6 + vnoise(u * 90, v * 6) * 0.4
  return [k * (0.7 + g * 0.3), mix(0.35, (0.72 + hash2(c, 4) * 0.2) * (0.72 + g * 0.45), k)]
}
const plaster = (u, v) => { const g = fbm(u * 16, v * 16, 4, 16); return [g * 0.5, 0.82 + g * 0.26] }
const thatch = (u, v) => { const g = vnoise(u * 64, v * 8, 64), l = 1 - (v * 6 % 1) * 0.3; return [g * 0.8 + l * 0.3, (0.55 + g * 0.45) * l] }

function canvasTex(n, draw) {
  const c = document.createElement('canvas')
  c.width = c.height = n
  draw(c.getContext('2d'), n)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}
function leafTex() {
  return canvasTex(256, (g, n) => {
    for (let i = 0; i < 150; i++) {
      const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * n * 0.41, l = 175 + Math.random() * 80
      g.save()
      g.translate(n / 2 + Math.cos(a) * r, n / 2 + Math.sin(a) * r)
      g.rotate(Math.random() * 6.28)
      g.fillStyle = `rgb(${l},${l},${l * 0.92})`
      g.beginPath()
      g.moveTo(0, -15); g.quadraticCurveTo(11, -3, 0, 15); g.quadraticCurveTo(-11, -3, 0, -15)
      g.fill()
      g.restore()
    }
  })
}
function needleTex() {
  return canvasTex(256, (g, n) => {
    g.lineCap = 'round'
    for (let y = 6; y < n - 4; y += 2) {
      const w = (0.18 + 0.82 * Math.sin(Math.pow(y / n, 0.8) * Math.PI)) * n * 0.47
      for (const s of [-1, 1]) {
        const l = 165 + Math.random() * 90
        g.strokeStyle = `rgb(${l},${l},${l})`
        g.lineWidth = 2.3
        g.beginPath(); g.moveTo(n / 2, y); g.lineTo(n / 2 + s * w * (0.75 + Math.random() * 0.25), Math.min(n - 3, y + 26)); g.stroke()
      }
    }
  })
}
const glowTex = () => canvasTex(64, (g, n) => {
  const r = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2)
  r.addColorStop(0, '#ffffffff'); r.addColorStop(0.4, '#ffffff99'); r.addColorStop(1, '#ffffff00')
  g.fillStyle = r; g.fillRect(0, 0, n, n)
})

const FLAT_NORMAL = 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;'
const twoSided = s => s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', FLAT_NORMAL)

function tuneShaders() {
  const K = THREE.ShaderChunk, sh = K.shadowmap_pars_fragment, a = sh.indexOf('#if defined( SHADOWMAP_TYPE_PCF )'), b = sh.indexOf('#elif defined( SHADOWMAP_TYPE_PCF_SOFT )')
  K.shadowmap_pars_fragment = sh.slice(0, a) + `#if defined( SHADOWMAP_TYPE_PCF )
      vec2 tx = 1. / shadowMapSize, st = shadowCoord.xy * shadowMapSize, sc = floor(st) + .5, sf = st - sc, w0 = .5 * (.5 - sf) * (.5 - sf), w1 = .75 - sf * sf, w2 = .5 * (.5 + sf) * (.5 + sf);
      float sz = shadowCoord.z;
      sc *= tx;
      shadow = w0.y * (w0.x * texture2DCompare(shadowMap, sc - tx, sz) + w1.x * texture2DCompare(shadowMap, sc + vec2(0., -tx.y), sz) + w2.x * texture2DCompare(shadowMap, sc + vec2(tx.x, -tx.y), sz))
        + w1.y * (w0.x * texture2DCompare(shadowMap, sc + vec2(-tx.x, 0.), sz) + w1.x * texture2DCompare(shadowMap, sc, sz) + w2.x * texture2DCompare(shadowMap, sc + vec2(tx.x, 0.), sz))
        + w2.y * (w0.x * texture2DCompare(shadowMap, sc + vec2(-tx.x, tx.y), sz) + w1.x * texture2DCompare(shadowMap, sc + vec2(0., tx.y), sz) + w2.x * texture2DCompare(shadowMap, sc + tx, sz));
      vec2 rim = smoothstep(vec2(.42), vec2(.5), abs(shadowCoord.xy - .5));
      shadow = mix(shadow, 1., max(rim.x, rim.y));
    ` + sh.slice(b)
  const li = K.lights_fragment_begin, p = li.indexOf('getPointLightInfo('), q = li.indexOf('RE_Direct( directLight'), e = li.indexOf(';', q) + 1
  K.lights_fragment_begin = li.slice(0, p) + 'if ( pointLight.color.r > 0. ) { ' + li.slice(p, q) + 'if ( directLight.visible ) ' + li.slice(q, e) + ' }' + li.slice(e)
}
function initMaterials() {
  const nz = new Uint8Array(256 * 256 * 4)
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const k = (y * 256 + x) * 4
    nz[k] = smooth(0.2, 0.8, fbm(x / 32, y / 32, 5, 8)) * 255
    nz[k + 1] = smooth(0.2, 0.8, fbm(x / 16 + 50, y / 16, 4, 16)) * 255
    nz[k + 2] = vnoise(x / 4, y / 4, 64) * 255
    nz[k + 3] = 255
  }
  U.uNoise.value = dataTex(nz, 256, false)
  U.uNoise.value.anisotropy = 2
  const half = new Uint16Array(grid.length)
  for (let i = 0; i < grid.length; i++) half[i] = THREE.DataUtils.toHalfFloat(grid[i])
  const mask = new THREE.DataTexture(half, GN, GN, THREE.RGBAFormat, THREE.HalfFloatType)
  mask.magFilter = mask.minFilter = THREE.LinearFilter
  mask.needsUpdate = true
  U.uMask.value = mask
  U.uA.value = C('#5c8a2c'); U.uB.value = C('#8fb043')
  U.uSky.value = new THREE.Vector3(); U.uF.value = new THREE.Vector2(); U.uKing.value = new THREE.Vector3()
  const std = (tex, o) => new THREE.MeshStandardMaterial({ vertexColors: true, ...tex, ...o })
  MATS.stone = std(surface(bricks, 3), { roughness: 0.92 })
  MATS.roof = std(surface(tiles, 3), { roughness: 0.7 })
  MATS.wood = std(surface(planks, 2.2), { roughness: 0.85 })
  MATS.plaster = std(surface(plaster, 1.5), { roughness: 0.95 })
  MATS.thatch = std(surface(thatch, 2), { roughness: 1 })
  MATS.rock = std(surface((u, v) => { const g = fbm(u * 8, v * 8, 5, 8); return [g * 2.4, 0.62 + g * 0.55] }, 3), { roughness: 0.95 })
  MATS.plain = std({}, { roughness: 0.75, side: THREE.DoubleSide })
  MATS.gold = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 1, roughness: 0.28 })
  MATS.crystal = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.15, metalness: 0.1 })
  MATS.crystal.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vColor.rgb * (.55 + .8 * pow(1. - abs(normalize(vNormal).z), 2.));') }
  MATS.hide = std(surface((u, v) => { const g = fbm(u * 16, v * 16, 4, 16), l = vnoise(u * 60, v * 14, 60); return [g + l * 0.5, 0.55 + g * 0.5 + l * 0.12] }, 2.4), { roughness: 1 })
  MATS.glow = new THREE.MeshBasicMaterial({ color: '#40343a' })
  MATS.cloth = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide })
  MATS.cloth.onBeforeCompile = s => {
    s.uniforms.uTime = U.uTime
    s.vertexShader = 'uniform float uTime;\n' + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position; transformed.z += sin(position.x * 2.2 - uTime * 5.) * position.x * .16; transformed.y += sin(position.x * 1.4 - uTime * 3.) * position.x * .05;')
  }
  MATS.unit = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72 })
  const skin = s => {
    s.vertexShader = 'attribute vec2 aMat; varying vec2 vMat;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvMat = aMat;')
    s.fragmentShader = 'varying vec2 vMat;\n' + s.fragmentShader
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMat.x; roughnessFactor = mix(roughnessFactor, .3, vMat.x);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vColor.rgb * vMat.y;')
  }
  MATS.unit.onBeforeCompile = skin
  MATS.item = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 })
  MATS.item.onBeforeCompile = skin
  MATS.hero = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, envMapIntensity: 1.15 })
  MATS.hero.onBeforeCompile = s => {
    s.uniforms.uTime = U.uTime; s.uniforms.uAmb = U.uAmb
    s.vertexShader = 'attribute vec3 aMat; varying vec3 vMat, vP; varying vec2 vU;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvMat = aMat; vP = position; vU = uv;')
    s.fragmentShader = `uniform float uTime, uAmb; varying vec3 vMat, vP; varying vec2 vU;
      float h31(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
      float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y), mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z); }
      float rune(vec2 u){ vec2 c = floor(u), f = fract(u); float r = h31(vec3(c, 3.)), v = 1.; for (int i = 0; i < 4; i++) { vec3 q = vec3(c, float(i) * 7. + 1.); vec2 a = vec2(.24 + .52 * floor(h31(q) * 2.99) / 2., .16 + .68 * floor(h31(q + 1.) * 3.99) / 3.), b = vec2(.24 + .52 * floor(h31(q + 2.) * 2.99) / 2., .16 + .68 * floor(h31(q + 3.) * 3.99) / 3.); vec2 d = b - a; float t = clamp(dot(f - a, d) / max(dot(d, d), .001), 0., 1.); v = min(v, length(f - a - d * t)); } return smoothstep(.1, .04, v); }
      ` + s.fragmentShader
      .replace('#include <color_fragment>', `
        vec3 hc = vColor; int id = int(vMat.x + .5); float fw = length(fwidth(vP)), near = 1. - smoothstep(.0035, .011, fw), hh = 0., rg = .7, mt = 0., tone = 1.;
        if (id == 0) { float a = n3(vP * 95.), b = n3(vP * 34.); hh = a * .0011 + b * .0016; tone = .93 + .14 * a; rg = .68 - b * .12; }
        else if (id == 1) { float a = 1. - abs(n3(vP * 44.) * 2. - 1.), b = n3(vP * 120.); hh = -a * a * .0012 + b * .0006; tone = 1.08 - .34 * a * a * a - .16 * b * b; rg = .6 + .15 * a; }
        else if (id == 2) { float a = n3(vP * 26.), b = n3(vP * vec3(260., 30., 60.)), c = n3(vP * vec3(40., 240., 50.)); hh = a * .0024 + b * .0002; tone = .84 + .28 * a - .1 * smoothstep(.72, .8, c) - .05 * b; rg = .3 + .26 * n3(vP * 48.); mt = .82; }
        else if (id == 3) { float a = n3(vP * 40.); hh = a * .0014; tone = .86 + .26 * a; rg = .24 + .2 * a; mt = .92; }
        else if (id == 4) { float a = n3(vP * vec3(110., 16., 110.)), b = n3(vP * 210.); hh = a * .0014 + b * .00025; tone = .88 + .16 * a + .1 * b; rg = .88; }
        else if (id == 5) { float a = n3(vP * vec3(170., 40., 170.)); hh = a * .002; tone = .78 + .42 * a; rg = .7; }
        else if (id == 6) { vec3 pn = abs(cross(dFdx(vP), dFdy(vP))); vec2 q = (pn.y > pn.x + pn.z ? vP.xz : pn.x > pn.z ? vP.zy : vP.xy) * vec2(56., 62.); q.x += .5 * mod(floor(q.y), 2.); vec2 f = fract(q) - .5; float r = abs(length(f) - .32); hh = smoothstep(.2, .0, r) * .0045; tone = mix(1., .42 + .95 * smoothstep(.22, .04, r), near); rg = .38; mt = .75; }
        else if (id == 7) { float a = n3(vP * vec3(90., 90., 9.)), b = n3(vP * vec3(210., 210., 20.)); hh = a * .003 + b * .001; tone = .74 + .5 * a; rg = .62; }
        else if (id == 12) { float a = n3(vP * vec3(90., 9., 90.)), b = n3(vP * vec3(210., 20., 210.)); hh = a * .003 + b * .001; tone = .74 + .5 * a; rg = .62; }
        else if (id == 13) { float a = n3(vP * 22.), c = n3(vP * vec3(60., 260., 50.)), e = n3(vP * vec3(230., 50., 60.)); hh = a * .0008; tone = .92 + .12 * a - .2 * smoothstep(.77, .83, c) - .16 * smoothstep(.8, .86, e); rg = .34 + .2 * a; mt = .3; }
        else if (id == 8) { float a = n3(vP * vec3(120., 30., 120.)); tone = .92 + .12 * a; rg = .34; }
        else if (id == 10) { float g = rune(vU * vec2(1., 1.)); hc = mix(hc * .7, vec3(.5, .3, .08), g); hh = g * .002; rg = .4; mt = .2 + .7 * g; }
        else if (id == 11) { float w = abs(sin(vU.x * 3.14159)), v = vU.y, g = smoothstep(.16, .06, abs(v - .5 - .24 * (w * 2. - 1.))) + smoothstep(.1, .05, abs(v - .08)) + smoothstep(.1, .05, abs(v - .92)); g = min(g, 1.); hc = mix(hc, vec3(.78, .45, .1), g); hh = g * .0018; rg = mix(.85, .4, g); mt = g * .7; }
        diffuseColor.rgb *= hc * mix(1., tone, max(near, .35)) * mix(1., vMat.z, .55);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = rg;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = mt;')
      .replace('#include <normal_fragment_maps>', `{ hh *= 1. - smoothstep(.0016, .0058, fw); vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float dt = dot(sx, r1); vec3 g = sign(dt) * (dFdx(hh) * r1 + dFdy(hh) * r2); normal = normalize(abs(dt) * normal - g * 2.6); }`)
      .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance += hc * uAmb * .42 * vMat.z;
        totalEmissiveRadiance += hc * vMat.y * (id == 9 ? .86 + .14 * sin(uTime * 3. + vP.y * 9.) : 1.);
        totalEmissiveRadiance += hc * pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 3.) * (id == 0 ? .16 : id == 5 ? .14 : id == 4 ? .1 : .03) * vMat.z;`)
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= vMat.z; reflectedLight.indirectSpecular *= mix(vMat.z, 1., .15);')
  }
  MATS.cave = new THREE.MeshStandardMaterial({ map: MATS.rock.map, normalMap: MATS.rock.normalMap, roughness: 0.9, side: THREE.DoubleSide, color: '#8d93a8' })
  MATS.cave.onBeforeCompile = s => {
    s.vertexShader = 'varying vec3 vP, vQ;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position; vQ = normal;')
    s.fragmentShader = 'varying vec3 vP, vQ;\n' + s.fragmentShader.replace('#include <map_fragment>', 'vec3 tw = pow(abs(normalize(vQ)), vec3(4.)); tw /= tw.x + tw.y + tw.z; vec3 tq = vP * .16; vec4 sm = texture2D(map, tq.zy) * tw.x + texture2D(map, tq.xz) * tw.y + texture2D(map, tq.xy) * tw.z; diffuseColor.rgb *= sm.rgb * sm.rgb * 1.5;').replace('#include <normal_fragment_maps>', '')
  }
  const foliage = (map, sway) => {
    const m = new THREE.MeshLambertMaterial({ map, alphaTest: 0.42, vertexColors: true, side: THREE.DoubleSide })
    m.onBeforeCompile = s => {
      s.uniforms.uTime = U.uTime; s.uniforms.uAmb = U.uAmb; s.uniforms.uCut = U.uCut
      s.vertexShader = 'uniform float uTime;\n' + s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position; float ph = instanceMatrix[3].x * .7 + instanceMatrix[3].z; float k = max(0., position.y - 1.) * ${sway}; transformed.x += (sin(uTime * 1.3 + ph) * .6 + sin(uTime * 3.1 + position.z * 2. + ph) * .25) * k; transformed.z += cos(uTime * 1.1 + ph + position.x) * k * .5;`)
      twoSided(s)
      s.fragmentShader = 'uniform float uAmb, uCut;\n' + s.fragmentShader
        .replace('#include <clipping_planes_fragment>', `
          float vz = vViewPosition.z, dith = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584))));
          float keep = max(smoothstep(.16, .5, length(vViewPosition.xy) / max(vz, .01)) * smoothstep(.8, 2.6, vz), smoothstep(uCut - .4, uCut + .8, vz));
          if (keep < dith * .98 + .01) discard;`)
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * uAmb;')
    }
    return m
  }
  for (const k of ['wood', 'plaster']) {
    const m = MATS['trunk' + k] = MATS[k].clone()
    m.onBeforeCompile = s => {
      s.uniforms.uCut = U.uCut
      s.fragmentShader = 'uniform float uCut;\n' + s.fragmentShader.replace('#include <clipping_planes_fragment>', 'float vz = vViewPosition.z, keep = max(smoothstep(.16, .5, length(vViewPosition.xy) / max(vz, .01)), smoothstep(uCut - .4, uCut + .8, vz)); if (keep < fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))) * .98 + .01) discard;')
    }
  }
  MATS.leaf = foliage(leafTex(), '.035')
  MATS.pine = foliage(needleTex(), '.018')
  MATS.bush = foliage(MATS.leaf.map, '.03')
}
const lit = ['stone', 'roof', 'wood', 'plaster', 'thatch', 'rock', 'plain', 'gold', 'cloth', 'unit', 'item', 'hero', 'hide', 'crystal', 'trunkwood', 'trunkplaster']

let sky, water, grass, flowers, motes, dust, terrain, caveMesh
const quilt = {}
function quiltIndex(n, step) {
  return quilt[n + ':' + step] ||= (() => {
    const w = n + 1, idx = [], quad = (a, b, c, d) => idx.push(a, b, c, b, d, c), skirt = w * w
    for (let j = 0; j < n; j += step) for (let i = 0; i < n; i += step) quad(j * w + i, (j + step) * w + i, j * w + i + step, (j + step) * w + i + step)
    for (let i = 0; i < n; i += step) {
      const k = i + step
      quad(i, k, skirt + i, skirt + k); quad(n * w + k, n * w + i, skirt + w + k, skirt + w + i)
      quad(k * w, i * w, skirt + w * 2 + k, skirt + w * 2 + i); quad(i * w + n, k * w + n, skirt + w * 3 + i, skirt + w * 3 + k)
    }
    return new THREE.BufferAttribute(new Uint16Array(idx), 1)
  })()
}
function tileGeo(x0, z0, size, n, height) {
  const g = patchGeo(x0, z0, size, n, height), w = n + 1, p = g.attributes.position, q = g.attributes.normal, total = w * w + w * 4, pos = new Float32Array(total * 3), nor = new Float32Array(total * 3)
  pos.set(p.array); nor.set(q.array)
  for (let i = 0; i < w; i++) [i, n * w + i, i * w, i * w + n].forEach((v, e) => {
    const o = (w * w + e * w + i) * 3
    pos.set([p.getX(v), p.getY(v) - 3, p.getZ(v)], o); nor.set([q.getX(v), q.getY(v), q.getZ(v)], o)
  })
  return [1, 2, 4].map(step => {
    const t = new THREE.BufferGeometry()
    t.setAttribute('position', new THREE.BufferAttribute(pos, 3)); t.setAttribute('normal', new THREE.BufferAttribute(nor, 3))
    t.setIndex(quiltIndex(n, step)); t.boundingSphere = g.boundingSphere
    return t
  })
}
function patchGeo(x0, z0, size, n, height) {
  const g = new THREE.PlaneGeometry(size, size, n, n).rotateX(-Math.PI / 2).translate(x0 + size / 2, 0, z0 + size / 2), p = g.attributes.position, q = g.attributes.normal, e = 0.7, v = new THREE.Vector3()
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i)
    p.setY(i, height(x, z))
    v.set(height(x - e, z) - height(x + e, z), e * 2, height(x, z - e) - height(x, z + e)).normalize()
    q.setXYZ(i, v.x, v.y, v.z)
  }
  g.computeBoundingSphere()
  return g
}
function initTerrain(scene) {
  const m = new THREE.MeshLambertMaterial()
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U)
    s.vertexShader = 'varying vec3 vW; varying vec3 vN2;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position; vN2 = normal;')
    s.fragmentShader = 'uniform sampler2D uNoise, uMask; uniform vec3 uA, uB, uSky; uniform float uSnow; varying vec3 vW; varying vec3 vN2;\n' + s.fragmentShader.replace('#include <color_fragment>', `
      vec2 w = vW.xz;
      float n1 = texture2D(uNoise, w * .011).r, n2 = texture2D(uNoise, w * .07).g, n3 = texture2D(uNoise, w * .31).b, n4 = texture2D(uNoise, w * .19 + .3).g;
      vec4 mk = texture2D(uMask, clamp((w + 256.) / 512., 0., 1.)), bio = mk;
      vec3 ga = mix(mix(uA, uA * vec3(.62, .92, 1.75), bio.b * .75), uA * vec3(1.22, .78, .6), bio.a * .75), gb = mix(mix(uB, uB * vec3(.78, .9, 1.7), bio.b * .75), uB * vec3(1.05, .76, .55), bio.a * .75);
      vec3 g = mix(ga, gb, n1) * (.62 + .42 * n2 + .22 * n4);
      float road = smoothstep(.34, .66, mk.g + (n2 - .5) * .45);
      vec3 dirt = mix(vec3(.2, .13, .075), vec3(.42, .31, .19), n4) * (.75 + .45 * n3);
      g = mix(g, dirt, road);
      float beach = 1. - smoothstep(-1.5, -.55, vW.y + (n2 - .5) * .5);
      g = mix(g, vec3(.5, .42, .28) * (.8 + .3 * n3), beach);
      float steep = smoothstep(.16, .42, 1. - vN2.y + (n2 - .5) * .12);
      g = mix(g, vec3(.3, .29, .29) * (.55 + .8 * n2 * n4 + .3 * n3), steep);
      float peak = smoothstep(34., 52., vW.y + n2 * 16.) * smoothstep(.75, .3, 1. - vN2.y);
      float sn = max(peak, uSnow * smoothstep(.2, .55, n2 * .5 + vN2.y * .55 - road * .25 - steep * .3) * (1. - beach));
      g = mix(g, vec3(.82, .87, .94) * (.88 + .14 * n4), sn);
      diffuseColor.rgb = g;`).replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * uSky;')
  }
  terrain = new THREE.Group()
  const size = 64, half = 5
  for (let i = -half; i < half; i++) for (let j = -half; j < half; j++) {
    const far = Math.max(Math.abs(i + 0.5), Math.abs(j + 0.5)) > 3.6
    const fine = tileGeo(i * size, j * size, size, far ? 20 : 40, hAt), t = new THREE.Mesh(fine[0], m)
    t.userData = { fine, x: (i + 0.5) * size, z: (j + 0.5) * size, far }
    t.receiveShadow = !far
    t.renderOrder = 1
    terrain.add(t)
  }
  scene.add(terrain)
  MATS.ground = m
  lit.push('ground')
}

const PATCH = 72
function field(count, geo, body, frag, h) {
  const g = new THREE.InstancedBufferGeometry()
  g.index = geo.index
  for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k])
  const off = new Float32Array(count * 4)
  for (let i = 0; i < count; i++) off.set([Math.random() * PATCH, Math.random() * PATCH, Math.random(), Math.random()], i * 4)
  g.setAttribute('aOff', new THREE.InstancedBufferAttribute(off, 4))
  g.instanceCount = count
  const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide })
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U)
    s.vertexShader = 'attribute vec4 aOff; uniform sampler2D uMask, uNoise; uniform vec2 uF; uniform vec3 uKing; uniform float uTime, uSnow, uFlower, uWide; varying float vH, vG; varying vec4 vO; varying vec2 vB;\n' + s.vertexShader.replace('#include <begin_vertex>', `
      const float S = ${PATCH}.;
      vec2 p = mod(aOff.xy - uF + S * .5, S) - S * .5 + uF;
      vec4 mk = texture2D(uMask, (p + 256.) / 512.);
      float dd = length(p - uF);
      float sc = (1. - smoothstep(S * .3, S * .48, dd)) * (1. - smoothstep(.12, .42, mk.g)) * smoothstep(-1., -.5, mk.r);
      vG = texture2D(uNoise, p * .011).r; vH = position.y / ${h}; vO = aOff; vB = mk.ba;
      float a = aOff.z * 6.283, ca = cos(a), sa = sin(a);
      vec3 q = vec3(position.x * ca - position.z * sa, position.y, position.x * sa + position.z * ca);
      q.xz *= uWide;
      ${body}
      float wv = texture2D(uNoise, p * .013 + uTime * vec2(.028, .012)).r;
      float bend = q.y * q.y * (.12 + wv * .75);
      q.x += bend * (.8 + .2 * sin(uTime * 4. + p.x * 2.)); q.z += bend * .35;
      vec2 kd = p - uKing.xz; float kl = length(kd);
      q.xz += kd / max(kl, .1) * smoothstep(1.3, .2, kl) * q.y * .9; q.y *= 1. - smoothstep(1.1, .2, kl) * .55;
      vec3 transformed = q + vec3(p.x, mk.r - .03, p.y);`)
    twoSided(s)
    s.fragmentShader = 'uniform vec3 uA, uB; uniform float uSnow; varying float vH, vG; varying vec4 vO; varying vec2 vB;\n' + s.fragmentShader.replace('#include <color_fragment>', frag)
  }
  const mesh = new THREE.Mesh(g, m)
  mesh.frustumCulled = false
  mesh.receiveShadow = true
  mesh.userData.max = count
  return mesh
}
function initGrass(scene) {
  const pos = [], nor = [], idx = []
  for (let b = 0; b < 5; b++) {
    const a = b * 2.4 + 0.3, r = 0.05 + b * 0.055, x = Math.cos(a) * r, z = Math.sin(a) * r, h = 0.55 + (b * 37 % 10) / 10 * 0.4, w = 0.035
    const dx = Math.cos(a + 1.3), dz = Math.sin(a + 1.3), lx = Math.cos(a) * 0.2, lz = Math.sin(a) * 0.2, n = pos.length / 3
    for (const [t, s] of [[0, 1], [0.5, 0.75], [1, 0]]) for (const e of s ? [-1, 1] : [0]) {
      pos.push(x + dx * w * s * e + lx * t * t, h * t, z + dz * w * s * e + lz * t * t)
      nor.push(0, 1, 0)
    }
    idx.push(n, n + 1, n + 2, n + 1, n + 3, n + 2, n + 2, n + 3, n + 4)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  g.setIndex(idx)
  grass = field(21000, g, 'q *= sc * (.65 + aOff.w * .75) * (1. - uSnow * .45);', 'vec3 tn = mix(mix(vec3(1.), vec3(.72, .9, 1.72), vB.x * .75), vec3(1.12, .77, .57), vB.y * .75); vec3 gc = mix(uA, uB, vG) * tn * mix(.42, 1.45, vH) * (.85 + .35 * vO.w); diffuseColor.rgb = mix(gc, vec3(.8, .86, .93), uSnow * smoothstep(.1, .7, vH));', '.9')
  const fp = [], fn = [], fi = []
  const quad = (a, b, c, d) => { const n = fp.length / 3; fp.push(...a, ...b, ...c, ...d); for (let i = 0; i < 4; i++) fn.push(0, 1, 0); fi.push(n, n + 1, n + 2, n, n + 2, n + 3) }
  quad([-0.012, 0, 0], [0.012, 0, 0], [0.012, 0.5, 0], [-0.012, 0.5, 0])
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * 6.283, c = Math.cos(a), s = Math.sin(a), k = 0.05
    quad([0, 0.52, 0], [c * 0.07 - s * k, 0.55, s * 0.07 + c * k], [c * 0.15, 0.56, s * 0.15], [c * 0.07 + s * k, 0.55, s * 0.07 - c * k])
  }
  const f = new THREE.BufferGeometry()
  f.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3))
  f.setAttribute('normal', new THREE.Float32BufferAttribute(fn, 3))
  f.setIndex(fi)
  flowers = field(2200, f, 'q *= sc * (.8 + aOff.w * .6) * uFlower * smoothstep(.42, .62, vG);', 'vec3 fc = vO.w < .3 ? vec3(.95, .93, .88) : vO.w < .55 ? vec3(.95, .68, .1) : vO.w < .8 ? vec3(.36, .28, .85) : vec3(.85, .16, .2); diffuseColor.rgb = vH > .88 ? fc : uA;', '.56')
  scene.add(grass, flowers)
}

const SKY_U = { uTop: { value: null }, uHor: { value: null }, uSun: { value: null }, uSunC: { value: null }, uCloud: { value: null }, uNight: { value: 0 }, uTime: U.uTime, uNoise: U.uNoise }
function initSky(scene) {
  SKY_U.uTop.value = C('#3b7fd0'); SKY_U.uHor.value = C('#bcdcf0'); SKY_U.uSunC.value = C('#fff'); SKY_U.uCloud.value = C('#fff'); SKY_U.uSun.value = new THREE.Vector3(0.4, 0.6, 0.3).normalize()
  sky = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: SKY_U,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position.z = gl_Position.w * .999999; }',
    fragmentShader: `uniform vec3 uTop, uHor, uSun, uSunC, uCloud; uniform float uNight, uTime; uniform sampler2D uNoise; varying vec3 vD;
      float h3(vec3 p){ return fract(sin(dot(p, vec3(12.98, 78.23, 37.71))) * 43758.54); }
      void main(){
        vec3 d = normalize(vD); float h = max(d.y, 0.);
        vec3 c = mix(uHor, uTop, pow(h, .5));
        float s = max(dot(d, uSun), 0.);
        c += uSunC * (pow(s, 6.) * .16 + pow(s, 60.) * .3 + smoothstep(.9988, .9994, s) * mix(9., 1.6, uNight));
        if (d.y > .0) {
          vec2 uv = d.xz / (d.y + .22) * .11 + uTime * vec2(.0016, .0007);
          float n = texture2D(uNoise, uv).r * .62 + texture2D(uNoise, uv * 2.6 + .4).g * .28 + texture2D(uNoise, uv * 6.).b * .1;
          float n2 = texture2D(uNoise, uv + uSun.xz * .02).r;
          float m = smoothstep(.5, .74, n) * smoothstep(.0, .16, d.y);
          float st = step(.9975, h3(floor(d * 170.))) * uNight * smoothstep(.02, .3, d.y);
          c += st * (.6 + .4 * sin(uTime * 3. + d.x * 90.)) * (1. - m);
          vec3 cc = uCloud * (1.02 - .4 * smoothstep(.45, .95, n2)) + uSunC * pow(s, 10.) * .35;
          c = mix(c, cc, m * .86);
        }
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }))
  sky.renderOrder = 2
  sky.frustumCulled = false
  scene.add(sky)
}
function initWater(scene) {
  water = new THREE.Mesh(new THREE.CircleGeometry(33, 56).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    transparent: true, uniforms: { ...SKY_U, uMask: U.uMask, uSnow: U.uSnow },
    vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform vec3 uTop, uHor, uSun, uSunC; uniform float uTime, uSnow, uNight; uniform sampler2D uNoise, uMask; varying vec3 vW;
      void main(){
        float dp = vW.y - texture2D(uMask, (vW.xz + 256.) / 512.).r;
        vec2 a = texture2D(uNoise, vW.xz * .05 + uTime * vec2(.012, .008)).rg - .5, b = texture2D(uNoise, vW.zx * .11 - uTime * vec2(.014, .01)).gr - .5;
        vec3 n = normalize(vec3((a.x + b.x) * .3, 1., (a.y + b.y) * .3));
        n = mix(n, vec3(0., 1., 0.), uSnow * .9);
        vec3 v = normalize(cameraPosition - vW), r = reflect(-v, n);
        float f = .04 + .96 * pow(1. - max(dot(v, n), 0.), 4.);
        vec3 deep = mix(vec3(.05, .3, .32), vec3(.01, .1, .17), smoothstep(0., 2.6, dp)) * mix(1., .25, uNight);
        vec3 sk = mix(uHor, uTop, pow(max(r.y, 0.), .5));
        vec3 c = mix(deep, sk, f) + uSunC * pow(max(dot(r, uSun), 0.), 240.) * 2.5;
        float foam = smoothstep(.38, .0, dp + (texture2D(uNoise, vW.xz * .2 + uTime * .02).g - .5) * .5);
        c = mix(c, vec3(.9, .95, .97) * mix(1., .3, uNight), foam * .55);
        c = mix(c, vec3(.62, .75, .84) * mix(1., .3, uNight) * (.8 + .4 * texture2D(uNoise, vW.xz * .06).g), uSnow * .8);
        gl_FragColor = vec4(c, smoothstep(-.02, .5, dp) * mix(.9, 1., uSnow));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }))
  water.position.set(LAKE.x, WATER_Y, LAKE.z)
  scene.add(water)
}
function initMotes(scene) {
  const n = 900, sp = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) sp.set([Math.random() * 44, Math.random() * 20, Math.random() * 44], i * 3)
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(sp, 3))
  dust = glowTex()
  motes = new THREE.Points(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uTime: U.uTime, uC: { value: new THREE.Vector3() }, uKind: { value: 0 }, uTex: { value: dust }, uScale: { value: 600 } },
    vertexShader: `uniform float uTime, uKind, uScale; uniform vec3 uC; varying vec4 vC;
      void main(){
        vec3 p = position; float r = fract(p.x * 13.7 + p.z * 7.3);
        float fall = uKind < .5 ? 2.4 + r * 1.6 : uKind < 1.5 ? 1. + r * .8 : 0.;
        p.y = mod(p.y - uTime * fall, 20.);
        p.x += sin(uTime * .9 + r * 40.) * 1.2; p.z += cos(uTime * .7 + r * 30.) * 1.2;
        p.xz = mod(p.xz - uC.xz + 22., 44.) - 22. + uC.xz;
        float size = .11, al = .9; vec3 col = vec3(1.);
        if (uKind > 1.5) { p.y = .4 + fract(r * 7.) * 2.6 + sin(uTime + r * 50.) * .4; col = vec3(3., 2.4, .7); al = step(r, .13) * smoothstep(.2, .9, sin(uTime * 1.7 + r * 90.)); size = .13; }
        else if (uKind > .5) { col = mix(vec3(.8, .3, .05), vec3(.85, .55, .08), r); al = step(r, .16); size = .2; }
        p.y += uC.y - 3.;
        vC = vec4(col, al);
        vec4 mv = viewMatrix * vec4(p, 1.);
        gl_PointSize = size * uScale / -mv.z; gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform sampler2D uTex; varying vec4 vC;
      void main(){ float a = texture2D(uTex, gl_PointCoord).a * vC.a; if (a < .02) discard; gl_FragColor = vec4(vC.rgb, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }))
  motes.frustumCulled = false
  scene.add(motes)
}

const POST = { bloom: true, raw: false }
function initPost() {
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), tri = new THREE.BufferGeometry()
  tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))
  const vs = 'varying vec2 vUv; void main(){ vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }'
  const mk = (fs, uniforms) => new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false })
  const bright = mk('uniform sampler2D t; uniform vec2 px; varying vec2 vUv; void main(){ vec3 c = vec3(0.); for (int i = 0; i < 4; i++) { vec2 o = vec2(i < 2 ? -1. : 1., (i == 0 || i == 2) ? -1. : 1.); c += min(texture2D(t, vUv + o * px).rgb, vec3(6.)); } c *= .25; float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(.95, 1.9, l), 1.); }', { t: { value: null }, px: { value: new THREE.Vector2() } })
  const blur = mk('uniform sampler2D t; uniform vec2 d; varying vec2 vUv; void main(){ vec3 c = texture2D(t, vUv).rgb * .227; c += (texture2D(t, vUv + d * 1.385).rgb + texture2D(t, vUv - d * 1.385).rgb) * .316; c += (texture2D(t, vUv + d * 3.231).rgb + texture2D(t, vUv - d * 3.231).rgb) * .0703; gl_FragColor = vec4(c, 1.); }', { t: { value: null }, d: { value: new THREE.Vector2() } })
  const out = mk(`uniform sampler2D t, b1, b2; uniform float k; uniform vec2 px; varying vec2 vUv;
  float lum(vec3 c){ return dot(c / (1. + c), vec3(.3, .59, .11)); }
  void main(){
    vec3 c = texture2D(t, vUv).rgb;
    if (px.x > 0.) {
      float m = lum(c), a = lum(texture2D(t, vUv + px * vec2(-1., -1.)).rgb), b = lum(texture2D(t, vUv + px * vec2(1., -1.)).rgb), d = lum(texture2D(t, vUv + px * vec2(-1., 1.)).rgb), e = lum(texture2D(t, vUv + px).rgb);
      float lo = min(m, min(min(a, b), min(d, e))), hi = max(m, max(max(a, b), max(d, e)));
      if (hi - lo > max(.03, hi * .12)) {
        vec2 v = vec2(d + e - a - b, a + d - b - e);
        v = clamp(v / (min(abs(v.x), abs(v.y)) + .01), -6., 6.) * px;
        vec3 n = .5 * (texture2D(t, vUv - v * .167).rgb + texture2D(t, vUv + v * .167).rgb), w = n * .5 + .25 * (texture2D(t, vUv - v * .5).rgb + texture2D(t, vUv + v * .5).rgb);
        float l = lum(w);
        c = l < lo || l > hi ? n : w;
      }
    }
    if (k > 0.) c += texture2D(b1, vUv).rgb * .35 + texture2D(b2, vUv).rgb * .4;
    gl_FragColor = vec4(c, 1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    vec3 g = gl_FragColor.rgb; float l = dot(g, vec3(.3, .59, .11));
    g = mix(vec3(l), g, 1.14); vec2 q = vUv - .5; g *= 1. - dot(q, q) * .42;
    gl_FragColor.rgb = g;
  }`, { t: { value: null }, b1: { value: null }, b2: { value: null }, k: { value: 1 }, px: { value: new THREE.Vector2() } })
  const quad = new THREE.Mesh(tri, bright)
  quad.frustumCulled = false
  const s = new THREE.Scene()
  s.add(quad)
  const rt = (n = 0) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: n, depthBuffer: n > 0 })
  Object.assign(POST, { main: new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 2 }), a: rt(), a2: rt(), b: rt(), b2: rt() })
  POST.samples = n => { if (POST.main.samples !== n) { POST.main.samples = n; POST.main.dispose() } }
  POST.size = (w, h) => {
    POST.main.setSize(w, h)
    for (const [k, d] of [['a', 4], ['a2', 4], ['b', 12], ['b2', 12]]) POST[k].setSize(Math.max(2, w / d | 0), Math.max(2, h / d | 0))
  }
  const pass = (r, m, to) => { quad.material = m; r.setRenderTarget(to); r.render(s, cam) }
  const soft = (r, from, tmp, to) => {
    blur.uniforms.t.value = from.texture; blur.uniforms.d.value.set(1.3 / tmp.width, 0); pass(r, blur, tmp)
    blur.uniforms.t.value = tmp.texture; blur.uniforms.d.value.set(0, 1.3 / tmp.height); pass(r, blur, to)
  }
  POST.render = (r, scene, camera) => {
    if (POST.raw) { r.setRenderTarget(null); r.render(scene, camera); return }
    r.setRenderTarget(POST.main); r.render(scene, camera)
    out.uniforms.t.value = POST.main.texture; out.uniforms.b1.value = POST.a.texture; out.uniforms.b2.value = POST.b.texture; out.uniforms.k.value = POST.bloom ? 1 : 0
    if (POST.main.samples) out.uniforms.px.value.set(0, 0); else out.uniforms.px.value.set(1 / POST.main.width, 1 / POST.main.height)
    if (!POST.bloom) { pass(r, out, null); return }
    bright.uniforms.t.value = POST.main.texture; bright.uniforms.px.value.set(1 / POST.main.width, 1 / POST.main.height); pass(r, bright, POST.a)
    soft(r, POST.a, POST.a2, POST.a)
    soft(r, POST.a, POST.b2, POST.b)
    soft(r, POST.b, POST.b2, POST.b)
    pass(r, out, null)
  }
}
