const BONES = [['hips', -1, 0, 0.92, 0], ['chest', 0, 0, 1.12, 0], ['head', 1, 0, 1.5, 0], ['armR', 1, -0.235, 1.41, 0], ['foreR', 3, -0.29, 1.15, 0], ['armL', 1, 0.235, 1.41, 0], ['foreL', 5, 0.29, 1.15, 0], ['legR', 0, -0.105, 0.9, 0], ['shinR', 7, -0.11, 0.49, 0], ['legL', 0, 0.105, 0.9, 0], ['shinL', 9, 0.11, 0.49, 0], ['cape1', 1, 0, 1.44, -0.15], ['cape2', 11, 0, 1.02, -0.2], ['cape3', 12, 0, 0.58, -0.24], ['load', 1, 0, 1.25, -0.22]]
const B = Object.fromEntries(BONES.map((b, i) => [b[0], i]))
function bodyKit() {
  const list = [], info = []
  const add = (geo, color, bone, metal = 0, glow = 0) => { list.push([geo, color]); info.push([bone, metal, glow]) }
  const done = () => {
    const n = list.map(([g]) => g.attributes.position.count), total = n.reduce((a, b) => a + b, 0)
    const si = new Uint16Array(total * 4), sw = new Float32Array(total * 4), am = new Float32Array(total * 2)
    const g = join(list, (k, o, m, pos) => {
      const [bone, metal, glow] = info[k]
      for (let i = o; i < o + m; i++) {
        if (typeof bone === 'function') { const [a, b, w] = bone(pos[i * 3 + 1], pos[i * 3 + 2]); si[i * 4] = a; si[i * 4 + 1] = b; sw[i * 4] = 1 - w; sw[i * 4 + 1] = w }
        else { si[i * 4] = bone; sw[i * 4] = 1 }
        am[i * 2] = metal; am[i * 2 + 1] = glow
      }
    })
    g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); g.setAttribute('aMat', new THREE.BufferAttribute(am, 2))
    return g
  }
  return { add, done }
}
const SKIN = '#d99a72'
const spine = y => [B.hips, B.chest, smooth(0.95, 1.2, y)]
function human(add, o) {
  const k = o.wide || 1, S2 = o.sleeve || o.tunic
  add(lathe([[0, 0.84], [0.15, 0.85], [0.175, 0.95], [0.158, 1.07], [0.19, 1.25], [0.2, 1.36], [0.15, 1.45], [0.07, 1.49], [0.06, 1.56], [0, 1.57]], 22).scale(1.08 * k, 1, 0.74 * k), o.torso || o.tunic, spine, o.mail || 0)
  add(lathe([[0.17, 1.02], [0.2, 0.9], [0.24, 0.74], [0.262, 0.62], [0.25, 0.615], [0.15, 0.9]], 24).scale(1.05 * k, 1, 0.82 * k), o.tunic, B.hips)
  add(torus(0.178, 0.026, TAU, 26).rotateX(Math.PI / 2).scale(1.06 * k, 1.3, 0.8 * k), o.belt || '#4a2c16', B.hips)
  add(ball(0.034, 0.034, 0.02, 10).translate(0, 1.0, 0.15 * k), '#e8b83a', B.hips, 1)
  add(ball(0.125, 0.15, 0.135, 20).translate(0, 1.68, 0.01), o.skin || SKIN, B.head)
  add(ball(0.095, 0.075, 0.09, 14).translate(0, 1.59, 0.04), o.skin || SKIN, B.head)
  add(ball(0.022, 0.03, 0.03, 10).translate(0, 1.665, 0.145), '#cc8a64', B.head)
  for (const s of [-1, 1]) {
    add(ball(0.024, 0.02, 0.014, 10).translate(s * 0.048, 1.7, 0.127), '#f6f2ea', B.head)
    add(ball(0.013, 0.014, 0.01, 8).translate(s * 0.048, 1.7, 0.138), '#22150e', B.head)
    add(rod(V(s * 0.025, 1.735, 0.135), V(s * 0.078, 1.738, 0.122), 0.009, 0.007, 6), o.hair, B.head)
    add(ball(0.018, 0.034, 0.024, 8).translate(s * 0.128, 1.675, 0), o.skin || SKIN, B.head)
    const A = s < 0 ? 'R' : 'L'
    add(rod(V(s * 0.225, 1.4, 0), V(s * 0.288, 1.15, 0), 0.074, 0.055), S2, B['arm' + A], o.mail || 0)
    add(rod(V(s * 0.288, 1.15, 0), V(s * 0.31, 0.93, 0.02), 0.054, 0.042), o.cuff || S2, B['fore' + A], o.cuffMetal || 0)
    add(ball(0.045, 0.056, 0.048, 12).translate(s * 0.314, 0.875, 0.025), o.glove || o.skin || SKIN, B['fore' + A])
    add(rod(V(s * 0.1, 0.9, 0), V(s * 0.11, 0.5, 0), 0.092, 0.066), o.pants, B['leg' + A])
    add(rod(V(s * 0.11, 0.5, 0), V(s * 0.115, 0.14, -0.01), 0.066, 0.048), o.boots, B['shin' + A], o.greave || 0)
    add(ball(0.062, 0.055, 0.125, 12).translate(s * 0.115, 0.055, 0.045), o.boots, B['shin' + A], o.greave || 0)
    add(torus(0.066, 0.014, TAU, 16).rotateX(Math.PI / 2).translate(s * 0.111, 0.43, 0), '#2e1c10', B['shin' + A])
  }
}
const hairCap = (add, color) => add(lathe([[0.139, 1.68], [0.146, 1.75], [0.12, 1.82], [0.06, 1.855], [0, 1.86]], 20).scale(1, 1, 1.06).translate(0, 0, -0.012), color, B.head)
const locks = (add, color, len, y) => { for (let i = 0; i < 11; i++) { const a = Math.PI + (i - 5) * 0.34; add(ball(0.042, len, 0.036, 9).rotateX(Math.cos(a) * 0.1).translate(Math.sin(a) * 0.118, y + (i % 2) * 0.025, Math.cos(a) * 0.112 - 0.01), color, B.head) } }
const beard = (add, color, l) => { add(lathe([[0, 1.6 - l], [0.05, 1.62 - l], [0.095, 1.58], [0.1, 1.63], [0.05, 1.645]], 16).scale(1, 1, 0.72).translate(0, 0, 0.066), color, B.head); for (const s of [-1, 1]) add(rod(V(0, 1.636, 0.148), V(s * 0.07, 1.615, 0.118), 0.02, 0.01, 8), color, B.head) }
const HAND = [-0.314, 0.87, 0.02]
function blade(add, len, gold, color = '#e4ebf2', glow = 0, wide = 1) {
  const [x, y] = HAND
  add(rod(V(x, y, -0.09), V(x, y, 0.1), 0.02, 0.018, 8), '#3a2214', B.foreR)
  add(ball(0.034).translate(x, y, -0.11), gold, B.foreR, 1)
  add(rod(V(x, y - 0.12, 0.12), V(x, y + 0.12, 0.12), 0.02, 0.02, 8), gold, B.foreR, 1)
  add(lathe([[0.034 * wide, 0], [0.03 * wide, len - 0.15], [0.004, len]], 8).scale(0.32, 1, 1.1).rotateX(Math.PI / 2).translate(x, y, 0.13), color, B.foreR, 1, glow)
}
const UNIT_KIT = {
  king(add) {
    human(add, { tunic: '#8f1326', torso: '#c9cfd8', mail: 0.9, sleeve: '#8f1326', cuff: '#c9a13a', cuffMetal: 1, glove: '#5a3218', pants: '#3a2a3a', boots: '#4a2a16', hair: '#d9d3c8', belt: '#5a3218' })
    add(lathe([[0.176, 1.1], [0.206, 1.26], [0.214, 1.37], [0.165, 1.45]], 24).scale(1.1, 1, 0.82), '#dfe4ea', spine, 1)
    add(torus(0.19, 0.013, TAU, 26).rotateX(Math.PI / 2).scale(1.1, 1, 0.8).translate(0, 1.12, 0), '#f0b429', spine, 1)
    add(ball(0.045, 0.055, 0.02, 12).translate(0, 1.29, 0.168), '#f0b429', B.chest, 1)
    for (const s of [-1, 1]) { add(ball(0.105, 0.075, 0.105, 16).translate(s * 0.235, 1.43, 0), '#dfe4ea', B[s < 0 ? 'armR' : 'armL'], 1); add(torus(0.095, 0.012, TAU, 18).rotateX(Math.PI / 2).translate(s * 0.237, 1.4, 0), '#f0b429', B[s < 0 ? 'armR' : 'armL'], 1) }
    for (let i = 0; i < 15; i++) { const a = i / 15 * TAU; add(ball(0.062, 0.05, 0.062, 9).translate(Math.sin(a) * 0.175, 1.475 - Math.cos(a) * 0.02, Math.cos(a) * 0.135), i % 4 === 0 ? '#3a3230' : '#f3efe6', B.chest) }
    hairCap(add, '#d9d3c8')
    locks(add, '#d9d3c8', 0.16, 1.6)
    beard(add, '#e4dfd4', 0.17)
    add(lathe([[0.136, 1.755], [0.15, 1.758], [0.158, 1.83], [0.146, 1.83], [0.136, 1.755]], 28), '#f5b82e', B.head, 1)
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * TAU, big = i % 2 === 0, h = big ? 0.1 : 0.065
      add(lathe([[0.03, 0], [0.012, h * 0.7], [0, h]], 8).scale(1, 1, 0.35).rotateY(0).translate(0, 1.825, 0.152).rotateY(a), '#f5b82e', B.head, 1)
      add(ball(0.016).translate(0, 1.825 + h, 0.152).rotateY(a), '#ffe08a', B.head, 1)
      add(ball(0.018, 0.02, 0.012, 10).translate(0, 1.793, 0.158).rotateY(a), big ? '#d3122e' : '#1c5fd0', B.head, 0.3, 0.25)
    }
    add(ball(0.13, 0.08, 0.13, 16).translate(0, 1.825, 0), '#8f1326', B.head)
    const cape = new THREE.PlaneGeometry(1, 1, 16, 18), p = cape.attributes.position
    for (let i = 0; i < p.count; i++) {
      const t = 0.5 - p.getY(i), u = p.getX(i) * 2, w = mix(0.22, 0.47, Math.pow(t, 0.8)), fold = Math.sin(u * 9) * 0.028 * t
      p.setXYZ(i, u * w, 1.46 - t * 1.33, -0.13 - t * 0.12 + u * u * 0.13 * (1 - t * 0.3) + fold)
    }
    cape.computeVertexNormals()
    const back = cape.clone().translate(0, 0, -0.014)
    const ix = back.index.array
    for (let i = 0; i < ix.length; i += 3) { const a = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = a }
    back.computeVertexNormals()
    const capeBone = y => y > 1.02 ? [B.cape1, B.cape2, smooth(1.25, 0.9, y)] : [B.cape2, B.cape3, smooth(0.8, 0.45, y)]
    add(cape, '#c8943a', capeBone); add(back, '#a3142c', capeBone)
    for (let i = 0; i < 13; i++) { const u = i / 6 - 1; add(ball(0.05, 0.045, 0.045, 8).translate(u * 0.47, 0.13, -0.25 + u * u * 0.09 + Math.sin(u * 9) * 0.028), i % 3 === 1 ? '#3a3230' : '#f3efe6', B.cape3) }
  },
  soldier0(add, t) {
    human(add, { tunic: TEAM[t], torso: TEAM[t], sleeve: '#8f979f', mail: 0, cuff: '#6b4526', glove: '#5a3a20', pants: '#4a4038', boots: '#3e2616', hair: '#5a3a20' })
    for (const s of [-1, 1]) add(ball(0.095, 0.07, 0.095, 14).translate(s * 0.235, 1.425, 0), '#aab3bd', B[s < 0 ? 'armR' : 'armL'], 1)
    add(lathe([[0.155, 1.7], [0.16, 1.725], [0.15, 1.78], [0.11, 1.86], [0.03, 1.92], [0, 1.95]], 22), '#c3cbd4', B.head, 1)
    add(torus(0.156, 0.013, TAU, 22).rotateX(Math.PI / 2).translate(0, 1.72, 0), '#c79a3a', B.head, 1)
    add(rod(V(0, 1.74, 0.155), V(0, 1.65, 0.168), 0.016, 0.014, 8), '#c3cbd4', B.head, 1)
    add(lathe([[0.15, 1.72], [0.158, 1.58], [0.19, 1.47]], 18).scale(1, 1, 0.9).translate(0, 0, -0.035), '#7d868f', B.head, 0.8)
    beard(add, '#5a3a20', 0.05)
    const sh = (g, c, m) => add(g.rotateX(Math.PI / 2).rotateY(0.9).translate(0.4, 1.0, 0.1), c, B.foreL, m)
    sh(lathe([[0, 0.06], [0.15, 0.045], [0.27, 0], [0.27, -0.02], [0, 0.02]], 26), TEAM[t], 0.1); sh(torus(0.27, 0.018, TAU, 28).rotateX(Math.PI / 2), '#c3cbd4', 1); sh(ball(0.065, 0.05, 0.065, 14).translate(0, 0.05, 0), '#e8b83a', 1)
    blade(add, 0.72, '#8d949c')
  },
  archer0(add, t) {
    human(add, { tunic: '#3f5a2c', sleeve: TEAM[t], cuff: '#6b4526', pants: '#5a4630', boots: '#4a2e18', hair: '#7a4a22' })
    add(lathe([[0.17, 1.52], [0.165, 1.66], [0.158, 1.78], [0.09, 1.88], [0, 1.93]], 20, 0).scale(1, 1, 1.05).translate(0, 0, -0.055), TEAM[t], B.head)
    add(lathe([[0.24, 1.38], [0.2, 1.47], [0.12, 1.53]], 22).scale(1.06, 1, 0.85), TEAM[t], B.chest)
    add(rod(V(0.09, 1.02, -0.18), V(-0.1, 1.46, -0.2), 0.055, 0.065), '#6b4020', B.chest)
    for (let i = 0; i < 5; i++) add(rod(V(-0.1 + i * 0.014, 1.45, -0.2 - (i % 2) * 0.03), V(-0.16 + i * 0.014, 1.62, -0.21 - (i % 2) * 0.03), 0.007, 0.022, 6), i % 2 ? '#f2e6cf' : '#c8362c', B.chest)
    add(torus(0.5, 0.017, 2.2, 22).rotateZ(-1.1).rotateY(-Math.PI / 2).translate(0.314, 0.87, -0.42), '#7a4a20', B.foreL)
    add(rod(V(0.314, 0.42, -0.19), V(0.314, 1.31, -0.19), 0.004, 0.004, 4), '#f2e6cf', B.foreL)
  },
  worker(add, t) {
    const g = t === 2
    human(add, { tunic: ['#8a6a3a', '#4c5fa8', '#6b4a2c'][t], sleeve: ['#e6d6b6', '#cfd3ee', '#7f9a4a'][t], skin: g ? '#7f9a4a' : 0, pants: '#5a4630', boots: '#4a2e18', hair: '#6a4320' })
    if (g) { for (const s of [-1, 1]) add(lathe([[0, 0.24], [0.03, 0.1], [0.05, 0], [0, 0]], 8).rotateZ(-s * 1.25).translate(s * 0.12, 1.69, -0.01), '#7f9a4a', B.head); add(lathe([[0.139, 1.72], [0.13, 1.8], [0, 1.85]], 16), '#5a3a20', B.head) } else if (t === 1) {
      hairCap(add, '#3a2a50'); add(lathe([[0.17, 1.5], [0.17, 1.68], [0.155, 1.8], [0.07, 1.92], [0, 2.02]], 20).scale(1, 1, 1.08).translate(0, 0, -0.055), '#3c4a9a', B.head)
    } else {
      hairCap(add, '#6a4320')
      add(lathe([[0.31, 1.735], [0.17, 1.765], [0.14, 1.85], [0.07, 1.895], [0, 1.9]], 24), '#dcb45c', B.head)
      add(torus(0.15, 0.014, TAU, 20).rotateX(Math.PI / 2).translate(0, 1.79, 0), '#8f1326', B.head)
    }
    add(rod(V(-0.314, 0.87, -0.22), V(-0.314, 0.87, 0.55), 0.02, 0.02, 8), '#7a4a20', B.foreR)
    add(lathe([[0.02, -0.04], [0.075, -0.1], [0.09, -0.12], [0.02, -0.02]], 4).scale(0.5, 1.5, 1).translate(-0.314, 0.87, 0.5), '#c3cbd4', B.foreR, 1)
    add(ball(0.03, 0.05, 0.06, 10).translate(-0.314, 0.87, 0.5), '#c3cbd4', B.foreR, 1)
    for (const [x, y] of [[-0.09, 1.16], [0.09, 1.16], [0, 1.31]]) { add(rod(V(x - 0.36, y, -0.31), V(x + 0.3, y, -0.31), 0.08, 0.08, 10), '#7a5230', B.load) }
    add(ball(0.17, 0.2, 0.13, 14).translate(0, 1.22, -0.27), '#c9a566', B.load)
  },
  rebel(add) {
    human(add, { tunic: '#6e5232', sleeve: '#a98c60', pants: '#4a3a2a', boots: '#3a2616', hair: '#3a2214' })
    hairCap(add, '#3a2214'); beard(add, '#3a2214', 0.1)
    add(rod(V(-0.314, 0.87, -0.5), V(-0.314, 0.87, 0.75), 0.02, 0.02, 8), '#7a4a20', B.foreR)
    for (const y of [-0.1, 0, 0.1]) add(rod(V(-0.314, 0.87 + y * 0.6, 0.75), V(-0.314, 0.87 + y, 1.1), 0.014, 0.006, 6), '#aab3bd', B.foreR, 1)
  },
  shade(add) {
    const rag = lathe([[0.42, 0.12], [0.36, 0.3], [0.25, 0.7], [0.2, 1.05], [0.235, 1.3], [0.15, 1.46], [0.05, 1.52]], 26), p = rag.attributes.position
    for (let i = 0; i < p.count; i++) { const y = p.getY(i), a = Math.atan2(p.getX(i), p.getZ(i)), k = smooth(1, 0.1, y); p.setXYZ(i, p.getX(i) * (1 + Math.sin(a * 7) * 0.14 * k), y + Math.sin(a * 5 + 1) * 0.12 * k, p.getZ(i) * (1 + Math.cos(a * 6) * 0.14 * k)) }
    rag.computeVertexNormals()
    add(rag, '#4b3a80', y => [B.cape2, B.chest, smooth(0.4, 1, y)])
    add(ball(0.16, 0.19, 0.17, 18).translate(0, 1.66, -0.02), '#1c1430', B.head)
    add(lathe([[0.2, 1.5], [0.19, 1.68], [0.15, 1.82], [0.05, 1.96], [0, 2.02]], 20).scale(1, 1, 1.1).translate(0, 0, -0.07), '#5b4896', B.head, 0, 0.12)
    for (const s of [-1, 1]) {
      const A = s < 0 ? 'R' : 'L'
      add(ball(0.034, 0.02, 0.02, 10).rotateZ(s * 0.35).translate(s * 0.058, 1.7, 0.14), '#7dfff0', B.head, 0, 5)
      add(lathe([[0.03, 0.3], [0.05, 0.12], [0, 0]], 8).rotateZ(-s * 0.5).translate(s * 0.13, 1.78, -0.04), '#120c20', B.head)
      add(rod(V(s * 0.21, 1.38, 0), V(s * 0.3, 1.1, 0), 0.075, 0.06), '#2c2049', B['arm' + A])
      add(rod(V(s * 0.3, 1.1, 0), V(s * 0.32, 0.8, 0.05), 0.06, 0.035), '#1c1430', B['fore' + A])
      for (let i = -1; i <= 1; i++) add(rod(V(s * 0.32 + i * 0.03, 0.78, 0.06), V(s * 0.32 + i * 0.05, 0.58, 0.14), 0.013, 0.003, 6), '#9fe8df', B['fore' + A], 0, 0.5)
    }
    add(ball(0.05, 0.08, 0.04, 10).translate(0, 1.22, 0.14), '#4fd8e8', B.chest, 0, 2)
  },
  brute(add) {
    const s1 = '#4d5a50', s2 = '#5f6d5c', s3 = '#38433c'
    add(ball(0.33, 0.36, 0.27, 22).translate(0, 1.2, 0), s1, spine); add(ball(0.27, 0.27, 0.26, 20).translate(0, 0.98, 0.05), s2, B.hips); add(ball(0.24, 0.14, 0.2, 16).translate(0, 1.45, -0.05), s3, B.chest)
    add(ball(0.13, 0.14, 0.14, 18).translate(0, 1.6, 0.12), s2, B.head); add(ball(0.11, 0.07, 0.09, 14).translate(0, 1.52, 0.18), s1, B.head); add(ball(0.12, 0.035, 0.05, 12).translate(0, 1.65, 0.21), s3, B.head)
    for (const s of [-1, 1]) {
      const A = s < 0 ? 'R' : 'L'
      add(ball(0.02).translate(s * 0.05, 1.615, 0.235), '#ff8a2a', B.head, 0, 5)
      add(lathe([[0.02, 0.12], [0.03, 0], [0, 0]], 8).rotateX(0.3).translate(s * 0.05, 1.52, 0.24), '#f0e6cf', B.head)
      add(lathe([[0.004, 0.28], [0.03, 0.12], [0.05, 0], [0, 0]], 10).rotateZ(-s * 0.9).translate(s * 0.1, 1.68, 0.08), '#e8dcc0', B.head)
      add(ball(0.17, 0.16, 0.17, 16).translate(s * 0.31, 1.38, 0), s2, B['arm' + A]); add(rod(V(s * 0.33, 1.38, 0), V(s * 0.4, 1.12, 0), 0.14, 0.11), s1, B['arm' + A])
      add(rod(V(s * 0.4, 1.12, 0), V(s * 0.42, 0.8, 0.04), 0.11, 0.13), s2, B['fore' + A]); add(ball(0.13, 0.12, 0.14, 14).translate(s * 0.42, 0.7, 0.05), s3, B['fore' + A])
      add(rod(V(s * 0.14, 0.88, 0), V(s * 0.15, 0.5, 0), 0.15, 0.11), s1, B['leg' + A]); add(rod(V(s * 0.15, 0.5, 0), V(s * 0.15, 0.13, 0), 0.11, 0.1), s2, B['shin' + A]); add(ball(0.12, 0.07, 0.17, 12).translate(s * 0.15, 0.06, 0.05), s3, B['shin' + A])
    }
    add(lathe([[0.25, 0.98], [0.3, 0.72], [0.26, 0.6]], 18), '#5a3a20', B.hips)
    for (let i = 0; i < 5; i++) add(boulder(i + 20).scale(0.08, 0.07, 0.07).translate(-0.2 + i * 0.1, 1.5 - Math.abs(i - 2) * 0.04, -0.17), '#7c8a70', B.chest)
    add(rod(V(-0.42, 0.7, -0.15), V(-0.42, 0.7, 0.85), 0.04, 0.1), '#5e3b20', B.foreR)
  },
  soldier1(add) {
    human(add, { tunic: '#3a3f94', torso: '#aeb6dd', mail: 0.9, sleeve: '#2b2f70', cuff: '#c9b45a', cuffMetal: 1, glove: '#2b2f70', pants: '#23264f', boots: '#23264f', hair: '#222222' })
    add(lathe([[0.27, 0.1], [0.25, 0.5], [0.19, 0.98]], 24).scale(1.05, 1, 0.85), '#3a3f94', B.hips)
    add(lathe([[0.02, 1.52], [0.13, 1.56], [0.15, 1.7], [0.13, 1.82], [0.05, 1.95], [0, 2.06]], 20), '#c5cbe8', B.head, 1); add(rod(V(-0.07, 1.7, 0.14), V(0.07, 1.7, 0.14), 0.016, 0.016, 8), '#6fe0ff', B.head, 0, 4)
    add(lathe([[0.2, 1.44], [0.19, 1.66], [0.16, 1.82], [0.06, 1.96]], 20).scale(1, 1, 1.05).translate(0, 0, -0.06), '#4b34b4', B.head)
    for (const s of [-1, 1]) { add(ball(0.12, 0.08, 0.11, 14).translate(s * 0.24, 1.43, 0), '#c5cbe8', B[s < 0 ? 'armR' : 'armL'], 1); add(ball(0.03).translate(s * 0.26, 1.49, 0.05), '#6fe0ff', B[s < 0 ? 'armR' : 'armL'], 0, 3) }
    const [x, y] = HAND
    add(rod(V(x, y, -0.7), V(x, y, 0.7), 0.02, 0.02, 8), '#463a66', B.foreR); add(lathe([[0.05, 0], [0.06, 0.16], [0, 0.6]], 8).scale(0.3, 1, 1.3).rotateX(Math.PI / 2).translate(x, y, 0.68), '#8fe8ff', B.foreR, 0.4, 1.2)
  },
  archer1(add) {
    human(add, { tunic: '#5a45b0', sleeve: '#cfd3ee', cuff: '#c9b45a', cuffMetal: 1, pants: '#2b2f70', boots: '#3a2a50', hair: '#6a4a2a' })
    add(lathe([[0.28, 0.12], [0.25, 0.5], [0.19, 0.98]], 24).scale(1.05, 1, 0.85), '#5a45b0', B.hips); hairCap(add, '#6a4a2a'); wizardHat(add, '#5b2ea6', 0.8)
    const [x, y] = HAND
    add(rod(V(x, y - 0.8, 0), V(x, y + 0.75, 0), 0.02, 0.024, 8), '#6a4a2a', B.foreR); add(ball(0.075).translate(x, y + 0.85, 0), '#6fe0ff', B.foreR, 0, 2.5); add(torus(0.1, 0.015).translate(x, y + 0.85, 0), '#e8c14a', B.foreR, 1)
  },
  soldier2(add) {
    orc(add, '#6f8c3f', '#6b4526', 1.12)
    add(lathe([[0.16, 1.7], [0.155, 1.8], [0.08, 1.9], [0, 1.93]], 18), '#6d6a66', B.head, 1)
    for (const s of [-1, 1]) { add(lathe([[0, 0.3], [0.035, 0.12], [0.055, 0], [0, 0]], 10).rotateZ(-s * 1.05).translate(s * 0.13, 1.79, 0), '#e8dcc0', B.head); add(boulder(4).scale(0.13, 0.1, 0.13).translate(s * 0.25, 1.45, 0), '#6d6a66', B[s < 0 ? 'armR' : 'armL'], 0.8) }
    const [x, y] = HAND
    add(lathe([[0.025, -0.15], [0.03, 0.2], [0.08, 0.6], [0.09, 0.85], [0, 0.93]], 12).rotateX(Math.PI / 2).translate(x, y, 0), '#5e3b20', B.foreR)
    for (let i = 0; i < 9; i++) { const a = i * 2.4; add(lathe([[0.02, 0], [0, 0.09]], 6).rotateX(Math.PI / 2 * 0).rotateZ(a).translate(x - Math.sin(a) * 0.08, y + Math.cos(a) * 0.08, 0.55 + (i % 3) * 0.12), '#d8d2c4', B.foreR, 0.6) }
    add(lathe([[0, 0.05], [0.2, 0.03], [0.31, 0], [0, 0]], 18).rotateX(Math.PI / 2).rotateY(0.9).translate(0.42, 1, 0.1), '#7a5230', B.foreL); add(torus(0.3, 0.03).rotateY(0.9).translate(0.42, 1, 0.1), '#6d6a66', B.foreL, 1)
  },
  archer2(add) {
    orc(add, '#86a04a', '#7a5a34', 0.95)
    add(lathe([[0.15, 1.72], [0.17, 1.8], [0.1, 1.92], [0, 1.95]], 14), '#7a5a34', B.head)
    add(boulder(8).scale(0.12, 0.12, 0.12).translate(-0.314, 0.83, 0.06), '#8d8474', B.foreR); add(ball(0.17, 0.2, 0.13).translate(0.12, 0.95, -0.2), '#6b4526', B.hips)
  },
  mage(add) {
    const rb = '#6a35a8', gd = '#f0c040'
    human(add, { tunic: rb, torso: '#7f4cc0', sleeve: rb, cuff: gd, cuffMetal: 1, pants: '#23264f', boots: '#3a2a50', hair: '#cfd0e8', belt: gd })
    add(lathe([[0.36, 0.05], [0.33, 0.3], [0.25, 0.7], [0.185, 1.02]], 30).scale(1.05, 1, 0.9), rb, B.hips); add(torus(0.355, 0.018, TAU, 36).rotateX(Math.PI / 2).scale(1.05, 1, 0.9).translate(0, 0.08, 0), gd, B.hips, 1)
    add(rbox(0.13, 0.86, 0.02, 0.01).rotateX(-0.13).translate(0, 0.56, 0.26), '#ece9fb', B.hips); for (let i = 0; i < 4; i++) add(ball(0.025, 0.035, 0.012, 8).translate(0, 0.3 + i * 0.18, 0.325 - i * 0.027), '#6fe0ff', B.hips, 0, 2)
    for (const s of [-1, 1]) { add(lathe([[0.06, 0], [0.075, -0.12], [0.15, -0.3]], 16).translate(s * 0.29, 1.16, 0), rb, B[s < 0 ? 'foreR' : 'foreL']); add(torus(0.148, 0.012).rotateX(Math.PI / 2).translate(s * 0.29, 0.865, 0), gd, B[s < 0 ? 'foreR' : 'foreL'], 1); add(lathe([[0.16, 0], [0.12, 0.05], [0, 0.09]], 16).translate(s * 0.23, 1.4, 0), gd, B[s < 0 ? 'armR' : 'armL'], 1) }
    hairCap(add, '#cfd0e8'); locks(add, '#cfd0e8', 0.27, 1.52)
    wizardHat(add, '#4d2490', 1.15); add(torus(0.158, 0.02, TAU, 24).rotateX(Math.PI / 2).translate(0, 1.79, 0), gd, B.head, 1); add(ball(0.035, 0.045, 0.02).translate(0, 1.8, 0.165), '#6fe0ff', B.head, 0, 3)
    capeOn(add, '#8a5ad0', '#3a1c70', gd); add(ball(0.05).translate(0, 1.4, 0.15), '#6fe0ff', B.chest, 0, 2.5); add(torus(0.06, 0.012).translate(0, 1.4, 0.15), gd, B.chest, 1)
  },
  ogre(add) {
    const sk = '#6b8438', sk2 = '#7c9444', lt = '#6b4526', fur = '#4a3424'
    add(ball(0.3, 0.34, 0.24, 24).translate(0, 1.24, 0), sk, spine); add(ball(0.29, 0.26, 0.28, 24).translate(0, 1.02, 0.05), sk2, B.hips); add(torus(0.275, 0.05, TAU, 28).rotateX(Math.PI / 2).translate(0, 0.9, 0.02), lt, B.hips); add(ball(0.09, 0.09, 0.04, 16).translate(0, 0.92, 0.3), '#e8b83a', B.hips, 1)
    add(lathe([[0.31, 0.56], [0.33, 0.72], [0.27, 0.92]], 24), lt, B.hips); for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; add(ball(0.075, 0.1, 0.06, 8).translate(Math.sin(a) * 0.3, 0.58, Math.cos(a) * 0.3), fur, B.hips) }
    add(rod(V(-0.2, 1.46, 0.12), V(0.22, 1.02, 0.27), 0.035, 0.035), lt, spine); add(ball(0.05, 0.05, 0.03).translate(0.02, 1.25, 0.25), '#e8b83a', B.chest, 1)
    for (let i = 0; i < 17; i++) { const a = i / 17 * TAU; add(ball(0.11, 0.09, 0.11, 9).translate(Math.sin(a) * 0.27, 1.47 + Math.cos(a) * -0.02, Math.cos(a) * 0.16 - 0.03), i % 3 ? fur : '#5d4430', B.chest) }
    add(ball(0.155, 0.165, 0.155, 22).translate(0, 1.67, 0.07), sk2, B.head); add(ball(0.14, 0.085, 0.12, 18).translate(0, 1.57, 0.12), sk, B.head); add(ball(0.045, 0.04, 0.05, 12).translate(0, 1.65, 0.225), sk, B.head); add(rod(V(-0.1, 1.735, 0.195), V(0.1, 1.735, 0.195), 0.026, 0.026), sk, B.head)
    add(rod(V(-0.085, 1.572, 0.226), V(0.085, 1.572, 0.226), 0.011, 0.011), '#3a2418', B.head); add(lathe([[0.03, 0.24], [0.045, 0.08], [0.06, 0]], 10).rotateX(-0.5).translate(0, 1.8, 0.0), '#2a1a12', B.head); add(ball(0.05, 0.07, 0.05).translate(0, 2.0, -0.13), '#2a1a12', B.head)
    for (const s of [-1, 1]) {
      const A = s < 0 ? 'R' : 'L'
      add(ball(0.03, 0.024, 0.018, 10).translate(s * 0.06, 1.69, 0.2), '#fff3cf', B.head); add(ball(0.014).translate(s * 0.06, 1.69, 0.214), '#22150e', B.head)
      add(lathe([[0, 0.085], [0.02, 0.035], [0.026, 0], [0, -0.01]], 9).rotateZ(-s * 0.3).translate(s * 0.095, 1.565, 0.2), '#f5eed8', B.head); add(lathe([[0, 0.26], [0.04, 0.1], [0.05, 0], [0, 0]], 9).rotateZ(-s * 1.2).translate(s * 0.14, 1.68, 0.03), sk, B.head)
      add(ball(0.16, 0.15, 0.16, 18).translate(s * 0.3, 1.38, 0), sk2, B['arm' + A]); add(rod(V(s * 0.31, 1.38, 0), V(s * 0.36, 1.14, 0), 0.125, 0.095), sk, B['arm' + A]); add(rod(V(s * 0.36, 1.14, 0), V(s * 0.34, 0.92, 0.02), 0.1, 0.085), sk2, B['fore' + A]); add(cyl(0.11, 0.1, 0.13, 16).translate(s * 0.348, 1.0, 0.01), lt, B['fore' + A]); add(torus(0.108, 0.014).rotateX(Math.PI / 2).translate(s * 0.348, 1.05, 0.01), '#e8b83a', B['fore' + A], 1); add(ball(0.095, 0.1, 0.1, 14).translate(s * 0.326, 0.86, 0.03), sk2, B['fore' + A])
      add(rod(V(s * 0.14, 0.88, 0), V(s * 0.15, 0.5, 0), 0.14, 0.1), sk, B['leg' + A]); add(rod(V(s * 0.15, 0.5, 0), V(s * 0.15, 0.14, 0), 0.1, 0.09), lt, B['shin' + A]); add(ball(0.11, 0.075, 0.17, 14).translate(s * 0.15, 0.065, 0.05), fur, B['shin' + A])
    }
    add(boulder(2).scale(0.17, 0.12, 0.17).translate(-0.33, 1.5, 0), '#8d8a88', B.armR, 0.9); for (let i = 0; i < 3; i++) add(lathe([[0, 0.17], [0.03, 0.02], [0.03, 0]], 8).rotateZ(0.5).translate(-0.3 - i * 0.05, 1.58 - i * 0.02, -0.06 + i * 0.06), '#f5eed8', B.armR)
  },
  cleric(add) {
    const w = '#f1ead8', g = '#f0c040'
    human(add, { tunic: w, torso: w, sleeve: w, cuff: g, cuffMetal: 1, pants: '#8a7a62', boots: '#5a3a22', hair: '#8a6a3a', belt: '#b3182f' })
    add(lathe([[0.3, 0.08], [0.27, 0.45], [0.19, 0.98]], 26).scale(1.05, 1, 0.88), w, B.hips); add(torus(0.296, 0.02, TAU, 28).rotateX(Math.PI / 2).scale(1.05, 1, 0.88).translate(0, 0.11, 0), g, B.hips, 1)
    add(rbox(0.13, 0.8, 0.02, 0.01).rotateX(-0.1).translate(0, 0.56, 0.235), '#b3182f', B.hips); add(rbox(0.03, 0.2, 0.02, 0.005).translate(0, 1.27, 0.165), g, B.chest, 1); add(rbox(0.12, 0.03, 0.02, 0.005).translate(0, 1.3, 0.165), g, B.chest, 1)
    add(lathe([[0.19, 1.5], [0.17, 1.66], [0.16, 1.79], [0.09, 1.89], [0, 1.94]], 20).scale(1, 1, 1.06).translate(0, 0, -0.055), w, B.head); add(torus(0.16, 0.013, TAU, 22).rotateX(Math.PI / 2).translate(0, 1.79, -0.03), g, B.head, 1)
    for (const s of [-1, 1]) add(lathe([[0.05, 0], [0.07, -0.12], [0.13, -0.27]], 14).translate(s * 0.29, 1.15, 0), w, B[s < 0 ? 'foreR' : 'foreL'])
    const [x, y] = HAND
    add(rod(V(x, y - 0.82, 0), V(x, y + 0.8, 0), 0.02, 0.022, 8), '#8a5a34', B.foreR); add(ball(0.08, 0.08, 0.08, 14).translate(x, y + 0.93, 0), '#ffe27a', B.foreR, 0, 2.6); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; add(rod(V(x + Math.cos(a) * 0.11, y + 0.93 + Math.sin(a) * 0.11, 0), V(x + Math.cos(a) * 0.19, y + 0.93 + Math.sin(a) * 0.19, 0), 0.018, 0.006, 6), g, B.foreR, 1) }
  },
  golem(add) {
    const s1 = '#8f8fb4', s2 = '#a6a6cc', s3 = '#6d6b94', glow = '#6fe0ff', rk = (i, x, y, z, a, b, c, col, bone) => add(boulder(i, 2).scale(a, b, c).translate(x, y, z), col, bone)
    rk(3, 0, 1.22, 0, 0.42, 0.38, 0.32, s1, B.chest); rk(6, 0, 0.92, 0, 0.27, 0.2, 0.24, s3, B.hips); rk(8, 0, 1.5, -0.06, 0.34, 0.16, 0.24, s2, B.chest); rk(9, 0, 1.68, 0.07, 0.16, 0.16, 0.17, s2, B.head)
    add(ball(0.12, 0.14, 0.05, 14).translate(0, 1.24, 0.3), glow, B.chest, 0, 2.6); add(torus(0.17, 0.025, TAU, 22).translate(0, 1.24, 0.3), '#e8c14a', B.chest, 1)
    for (const s of [-1, 1]) {
      const A = s < 0 ? 'R' : 'L'
      add(ball(0.035, 0.022, 0.02, 9).translate(s * 0.06, 1.69, 0.22), glow, B.head, 0, 5)
      rk(10 + s, s * 0.42, 1.42, 0, 0.22, 0.2, 0.22, s2, B['arm' + A]); rk(12, s * 0.45, 1.18, 0, 0.15, 0.2, 0.15, s1, B['arm' + A]); rk(5, s * 0.45, 0.94, 0.03, 0.17, 0.22, 0.17, s3, B['fore' + A]); rk(7, s * 0.45, 0.68, 0.06, 0.23, 0.2, 0.23, s2, B['fore' + A])
      add(rbox(0.05, 0.16, 0.02, 0.008).translate(s * 0.45, 0.95, 0.2), glow, B['fore' + A], 0, 2.4); add(rbox(0.12, 0.03, 0.02, 0.008).translate(s * 0.42, 1.44, 0.22), glow, B['arm' + A], 0, 2.4)
      rk(2, s * 0.17, 0.68, 0, 0.17, 0.25, 0.18, s1, B['leg' + A]); rk(11, s * 0.18, 0.32, 0.01, 0.16, 0.24, 0.17, s3, B['shin' + A]); rk(13, s * 0.18, 0.09, 0.06, 0.2, 0.11, 0.24, s2, B['shin' + A])
    }
    for (let i = 0; i < 5; i++) add(crystalGeo(0.05, 0.3 - Math.abs(i - 2) * 0.05).rotateX(-0.7).translate((i - 2) * 0.12, 1.54, -0.2), i % 2 ? '#b07dff' : glow, B.chest, 0.2, 1.4)
  },
  spirit(add) {
    const flame = (x, y, z, r, h, c, bone, k) => add(lathe([[0, -r * 0.4], [r * 0.8, 0], [r, h * 0.22], [r * 0.55, h * 0.6], [0, h]], 12).translate(x, y, z), c, bone, 0, k)
    flame(0, 0.86, 0, 0.27, 0.85, '#ff5a14', B.chest, 1.5); flame(0, 0.96, 0.05, 0.17, 0.6, '#ffc23a', B.chest, 2.6); add(lathe([[0, 0.2], [0.08, 0.45], [0.17, 0.75], [0.2, 0.95]], 14), '#ff7a1a', B.hips, 0, 1.5); add(ball(0.17, 0.18, 0.17, 18).translate(0, 1.62, 0), '#ffa02a', B.head, 0, 1.8)
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; flame(Math.sin(a) * 0.1, 1.7, Math.cos(a) * 0.09 - 0.02, 0.07, 0.34 + (i % 2) * 0.12, i % 2 ? '#ff6a1a' : '#ffb02a', B.head, 1.9) }
    for (const s of [-1, 1]) { const A = s < 0 ? 'R' : 'L'; add(ball(0.035, 0.05, 0.02, 9).translate(s * 0.06, 1.64, 0.155), '#fff6c8', B.head, 0, 5); add(rod(V(s * 0.22, 1.38, 0), V(s * 0.3, 1.12, 0), 0.08, 0.055, 9), '#ff6a1a', B['arm' + A], 0, 1.5); add(rod(V(s * 0.3, 1.12, 0), V(s * 0.32, 0.9, 0.05), 0.06, 0.05, 9), '#ff9a2a', B['fore' + A], 0, 1.7); flame(s * 0.32, 0.8, 0.07, 0.085, 0.3, '#ffd23a', B['fore' + A], 2.8) }
    add(torus(0.36, 0.016, TAU, 28).rotateX(1.3).translate(0, 1.12, 0), '#e8c14a', B.chest, 1); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU; add(ball(0.035, 0.05, 0.02, 7).translate(Math.sin(a) * 0.36, 1.12, Math.cos(a) * 0.35), '#6fe0ff', B.chest, 0, 3) }
  },
  troll(add) {
    const s1 = '#5c6b52', s2 = '#70805f', s3 = '#434f3c', moss = '#5d8a3a'
    add(ball(0.3, 0.38, 0.25, 22).rotateX(0.2).translate(0, 1.2, -0.03), s1, spine); add(ball(0.27, 0.27, 0.26, 20).translate(0, 0.96, 0.06), s2, B.hips); add(ball(0.26, 0.17, 0.2, 16).translate(0, 1.46, -0.08), s3, B.chest)
    add(ball(0.13, 0.17, 0.15, 18).translate(0, 1.62, 0.13), s2, B.head); add(ball(0.12, 0.08, 0.1, 14).translate(0, 1.5, 0.19), s1, B.head); add(ball(0.045, 0.1, 0.075, 12).rotateX(-0.3).translate(0, 1.58, 0.29), s2, B.head); add(ball(0.13, 0.03, 0.05, 12).translate(0, 1.685, 0.23), s3, B.head)
    for (let i = 0; i < 9; i++) add(rod(V((i - 4) * 0.025, 1.78, 0.1 - Math.abs(i - 4) * 0.01), V((i - 4) * 0.07, 1.98 - Math.abs(i - 4) * 0.03, -0.08), 0.03, 0.008, 6), i % 2 ? '#8a3a1c' : '#a84a20', B.head)
    for (const s of [-1, 1]) {
      const A = s < 0 ? 'R' : 'L'
      add(ball(0.024, 0.02, 0.014, 9).translate(s * 0.058, 1.64, 0.262), '#ffe05a', B.head, 0, 1.6); add(lathe([[0.022, 0.16], [0.032, 0.02], [0, 0]], 8).rotateX(0.2).translate(s * 0.07, 1.5, 0.27), '#f0e6cf', B.head); add(lathe([[0, 0.36], [0.05, 0.14], [0.05, 0], [0, 0]], 8).rotateZ(-s * 1.15).translate(s * 0.12, 1.62, 0.08), s2, B.head)
      add(ball(0.17, 0.17, 0.17, 16).translate(s * 0.31, 1.4, -0.03), s2, B['arm' + A]); add(rod(V(s * 0.33, 1.4, -0.02), V(s * 0.41, 1.1, 0), 0.13, 0.095, 12), s1, B['arm' + A]); add(rod(V(s * 0.41, 1.1, 0), V(s * 0.43, 0.68, 0.06), 0.1, 0.12, 12), s2, B['fore' + A]); add(ball(0.13, 0.14, 0.13, 13).translate(s * 0.43, 0.56, 0.08), s3, B['fore' + A])
      add(torus(0.115, 0.03, TAU, 14).rotateX(Math.PI / 2).translate(s * 0.425, 0.76, 0.05), '#6d5a3a', B['fore' + A]); add(rod(V(s * 0.14, 0.88, 0), V(s * 0.17, 0.48, 0.03), 0.15, 0.1, 12), s1, B['leg' + A]); add(rod(V(s * 0.17, 0.48, 0.03), V(s * 0.16, 0.12, 0), 0.1, 0.09, 12), s2, B['shin' + A]); add(ball(0.12, 0.07, 0.19, 12).translate(s * 0.16, 0.06, 0.07), s3, B['shin' + A])
    }
    add(lathe([[0.26, 0.98], [0.31, 0.72], [0.28, 0.58]], 18), '#7a5230', B.hips); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; add(ball(0.07, 0.1, 0.05, 7).translate(Math.sin(a) * 0.28, 0.58, Math.cos(a) * 0.28), '#5a3a20', B.hips) }
    for (let i = 0; i < 11; i++) { const a = i * 2.4; add(ball(0.09, 0.05, 0.08, 7).translate(Math.sin(a) * 0.2, 1.5 - (i % 3) * 0.07, -0.14 + Math.cos(a) * 0.08), i % 3 ? moss : '#7aa84a', B.chest) }
    add(rod(V(-0.43, 0.56, -0.25), V(-0.43, 0.56, 0.95), 0.05, 0.13, 11), '#5e3b20', B.foreR); for (let i = 0; i < 4; i++) add(rod(V(-0.43, 0.56, 0.5 + i * 0.13), V(-0.43 + Math.cos(i * 1.7) * 0.24, 0.56 + Math.sin(i * 1.7) * 0.24, 0.62 + i * 0.13), 0.045, 0.012, 7), '#7a5230', B.foreR)
  },
  faceless(add) {
    UNIT_KIT.shade(add)
    capeOn(add, '#1a1030', '#4a1a6a', '#7a3cff'); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU, h = i % 3 === 1 ? 0.08 : 0.26; add(lathe([[0, h], [0.03, h * 0.4], [0.035, 0]], 8).scale(1, 1, 0.4).translate(0, 1.84, 0.17).rotateY(a), '#d8a52c', B.head, 1, 0.1) }
    add(torus(0.175, 0.03, TAU * 0.86, 26).rotateX(Math.PI / 2).translate(0, 1.84, 0), '#d8a52c', B.head, 1)
    for (const s of [-1, 1]) { add(ball(0.16, 0.11, 0.15, 16).translate(s * 0.27, 1.45, 0), '#3a3348', B[s < 0 ? 'armR' : 'armL'], 1); for (let i = 0; i < 3; i++) add(lathe([[0, 0.24 - i * 0.05], [0.035, 0]], 8).rotateZ(-s * (0.4 + i * 0.4)).translate(s * (0.27 + i * 0.05), 1.52 - i * 0.02, 0), '#5a4f70', B[s < 0 ? 'armR' : 'armL'], 1) }
    blade(add, 1.35, '#d8a52c', '#9a5cff', 1.6, 2.6)
  },
  lord(add) {
    UNIT_KIT.brute(add)
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const a = V(s * (0.1 + i * 0.09), 1.72 + i * 0.14, 0.04), b = V(s * (0.19 + i * 0.09), 1.86 + i * 0.14, 0.04 - i * 0.02); add(rod(a, b, 0.035 - i * 0.006, 0.03 - i * 0.006, 8), '#8a6a42', B.head); add(rod(b, V(b.x + s * 0.14, b.y + 0.1, 0.12), 0.02, 0.006, 6), '#8a6a42', B.head) }
    for (let i = 0; i < 26; i++) { const a = i * 2.4, y = 1.02 + (i / 26) * 0.5; add(ball(0.09, 0.05, 0.09, 8).translate(Math.sin(a) * 0.29, y, Math.cos(a) * 0.23 - 0.06), i % 3 ? '#4f7a2c' : '#6d9a38', spine) }
    add(ball(0.09, 0.11, 0.05, 14).translate(0, 1.26, 0.25), '#ffb03a', B.chest, 0, 3)
  },
  warden(add) {
    UNIT_KIT.brute(add)
    for (let i = 0; i < 16; i++) { const a = -2.2 + (i % 8) * 0.62, h = 0.2 + hash2(i, 9) * 0.28; add(crystalGeo(0.05, h).rotateX(-0.9).rotateY(a).translate(-Math.sin(a) * 0.2, 1.2 + (i % 4) * 0.1, -Math.cos(a) * 0.14 - 0.06), i % 2 ? '#62d5ff' : '#b07dff', B.chest, 0.2, 1.3) }
  }
}
function wizardHat(add, color, k) {
  add(lathe([[0.3 * k, 1.755], [0.31 * k, 1.765], [0.16, 1.79], [0.135, 1.9], [0.09, 2.05], [0.05, 2.18 + k * 0.05], [0, 2.26 + k * 0.08]], 28), color, B.head)
  add(ball(0.03, 0.1, 0.03, 10).rotateX(-0.9).translate(0, 2.28 + k * 0.05, -0.06), color, B.head)
}
function orc(add, skin, lt, wide) {
  human(add, { skin, wide, tunic: lt, sleeve: skin, cuff: '#4a2c16', pants: '#4a3a2a', boots: '#3a2616', hair: '#2a1a12' })
  for (const s of [-1, 1]) { add(lathe([[0, 0.24], [0.032, 0.1], [0.045, 0], [0, 0]], 8).rotateZ(-s * 1.25).translate(s * 0.12, 1.69, 0), skin, B.head); add(lathe([[0, 0.07], [0.014, 0.02], [0.016, 0]], 7).translate(s * 0.045, 1.6, 0.13), '#f5eed8', B.head) }
  add(ball(0.11, 0.06, 0.1, 14).translate(0, 1.575, 0.05), skin, B.head)
}
function capeOn(add, inside, outside, trim) {
  const cape = new THREE.PlaneGeometry(1, 1, 16, 18), p = cape.attributes.position
  for (let i = 0; i < p.count; i++) { const t = 0.5 - p.getY(i), u = p.getX(i) * 2, w = mix(0.22, 0.46, Math.pow(t, 0.8)); p.setXYZ(i, u * w, 1.46 - t * 1.33, -0.15 - t * 0.12 + u * u * 0.13 * (1 - t * 0.3) + Math.sin(u * 9) * 0.028 * t) }
  cape.computeVertexNormals()
  const back = cape.clone().translate(0, 0, -0.014), ix = back.index.array
  for (let i = 0; i < ix.length; i += 3) { const a = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = a }
  back.computeVertexNormals()
  const f = y => y > 1.02 ? [B.cape1, B.cape2, smooth(1.25, 0.9, y)] : [B.cape2, B.cape3, smooth(0.8, 0.45, y)]
  add(cape, inside, f); add(back, outside, f)
  for (let i = 0; i < 16; i++) { const a = i / 16 * 2 - 1, b = (i + 1) / 16 * 2 - 1, at = u => V(u * 0.46, 0.13, -0.27 + u * u * 0.09 + Math.sin(u * 9) * 0.028); add(rod(at(a), at(b), 0.016, 0.016, 6), trim, B.cape3, 1) }
}

const QB = [['body', -1, 0, 1.15, 0], ['neck', 0, 0, 1.32, 0.55], ['head', 1, 0, 1.86, 0.92], ['fr', 0, -0.19, 1.05, 0.48], ['frl', 3, -0.19, 0.6, 0.5], ['fl', 0, 0.19, 1.05, 0.48], ['fll', 5, 0.19, 0.6, 0.5], ['hr', 0, -0.19, 1.08, -0.55], ['hrl', 7, -0.19, 0.6, -0.6], ['hl', 0, 0.19, 1.08, -0.55], ['hll', 9, 0.19, 0.6, -0.6], ['tail', 0, 0, 1.32, -0.76], ['wr', 0, -0.24, 1.42, 0.2], ['wl', 0, 0.24, 1.42, 0.2], ['wr2', 12, -1.1, 1.62, 0.12], ['wl2', 13, 1.1, 1.62, 0.12]]
const Q = Object.fromEntries(QB.map((b, i) => [b[0], i]))
function quadLegs(add, c, c2, hoof, k = 1) {
  for (const [a, x, z, d] of [['fr', -0.19, 0.48, 0.02], ['fl', 0.19, 0.48, 0.02], ['hr', -0.19, -0.55, -0.05], ['hl', 0.19, -0.55, -0.05]]) {
    add(rod(V(x, 1.05, z), V(x, 0.6, z + d), 0.14 * k, 0.075 * k, 12), c, Q[a]); add(rod(V(x, 0.6, z + d), V(x, 0.14, z), 0.068 * k, 0.05 * k, 10), c2, Q[a + 'l']); add(lathe([[0, 0], [0.085 * k, 0], [0.062 * k, 0.14], [0, 0.15]], 12).translate(x, 0, z + 0.015), hoof, Q[a + 'l'])
  }
}
function saddle(add, c, trim) { add(ball(0.33, 0.12, 0.34, 20).translate(0, 1.46, -0.02), c, Q.body); add(torus(0.3, 0.05, Math.PI, 16).translate(0, 1.42, -0.32), '#5a3218', Q.body); add(torus(0.2, 0.04, Math.PI, 14).translate(0, 1.46, 0.28), trim, Q.body, 1); add(torus(0.36, 0.022, TAU, 24).translate(0, 1.17, 0.1), '#5a3218', Q.body) }
const QUAD_KIT = {
  horse(add) {
    const c = '#8a5530', d = '#2a1a12'
    add(ball(0.33, 0.34, 0.75, 26).translate(0, 1.17, -0.02), c, Q.body); add(ball(0.31, 0.35, 0.34, 20).translate(0, 1.2, 0.42), c, Q.body); add(ball(0.33, 0.35, 0.36, 20).translate(0, 1.22, -0.48), c, Q.body)
    add(rod(V(0, 1.28, 0.55), V(0, 1.86, 0.92), 0.24, 0.13, 16), c, Q.neck); add(rod(V(0, 1.9, 0.92), V(0, 1.7, 1.32), 0.13, 0.085, 14), c, Q.head); add(ball(0.09, 0.08, 0.1).translate(0, 1.68, 1.34), '#5e3a22', Q.head); add(ball(0.03, 0.12, 0.02).rotateX(-0.45).translate(0, 1.87, 1.13), '#f3efe6', Q.head)
    for (const s of [-1, 1]) { add(lathe([[0, 0.17], [0.04, 0.06], [0.035, 0]], 8).translate(s * 0.07, 1.99, 0.9), c, Q.head); add(ball(0.025).translate(s * 0.115, 1.88, 1.02), '#120a06', Q.head); add(torus(0.115, 0.014).rotateX(1.1).translate(0, 1.76, 1.2), '#5a3218', Q.head) }
    for (let i = 0; i < 9; i++) { const t = i / 8; add(ball(0.05, 0.16, 0.1, 10).translate(0.03, mix(1.5, 2.04, t), mix(0.5, 0.82, t)), d, t > 0.8 ? Q.head : Q.neck) }
    add(lathe([[0, -0.85], [0.1, -0.55], [0.09, -0.15], [0.03, 0.02]], 12).rotateX(0.25).translate(0, 1.36, -0.78), d, Q.tail); quadLegs(add, c, '#4a2e1c', '#1c1410'); saddle(add, '#b3182f', '#ffcf4a')
  },
  knight(add) {
    const c = '#d9d3c8', st = '#c3cbd4', red = '#b3182f', g = '#e8b83a', bd = Q.body
    QUAD_KIT.horse((geo, col, ...r) => add(geo, col === '#8a5530' ? c : col === '#4a2e1c' ? '#a59c8e' : col === '#2a1a12' ? '#7d7467' : col, ...r))
    add(lathe([[0.47, -0.62], [0.44, -0.2], [0.36, 0.14]], 24).scale(0.84, 1, 1.95).translate(0, 1.32, -0.04), red, bd); add(torus(0.47, 0.018, TAU, 34).rotateX(Math.PI / 2).scale(0.84, 1, 1.95).translate(0, 0.71, -0.04), g, bd, 1)
    add(ball(0.12, 0.09, 0.2, 14).rotateX(0.7).translate(0, 1.93, 1.12), st, Q.head, 1); add(lathe([[0, 0.3], [0.03, 0.05], [0.035, 0]], 8).rotateX(0.7).translate(0, 2.02, 1.12), g, Q.head, 1); add(rod(V(0, 1.42, 0.68), V(0, 1.84, 0.84), 0.27, 0.17, 14), st, Q.neck, 1)
    add(lathe([[0, 1.46], [0.17, 1.47], [0.18, 1.6], [0.165, 1.72], [0.2, 1.9], [0.19, 2], [0.08, 2.1], [0, 2.12]], 20).scale(1.1, 1, 0.8).translate(0, 0, -0.06), st, bd, 1); add(lathe([[0.22, 1.42], [0.2, 1.62], [0.17, 1.72]], 20).scale(1.1, 1, 0.9).translate(0, 0, -0.06), red, bd)
    add(ball(0.145, 0.17, 0.155, 18).translate(0, 2.25, -0.05), st, bd, 1); add(rbox(0.2, 0.03, 0.06, 0.01).translate(0, 2.27, 0.085), '#15100e', bd); add(lathe([[0.15, 0], [0.12, 0.14], [0.03, 0.24], [0, 0.25]], 18).translate(0, 2.28, -0.05), st, bd, 1); for (let i = 0; i < 7; i++) add(ball(0.035, 0.09, 0.07, 7).translate(0, 2.56 - i * 0.045, -0.06 - i * 0.055), i % 2 ? '#e0344a' : red, bd)
    for (const s of [-1, 1]) { add(ball(0.12, 0.09, 0.12, 14).translate(s * 0.25, 1.99, -0.06), st, bd, 1); add(rod(V(s * 0.25, 1.97, -0.05), V(s * 0.34, 1.7, 0.03), 0.075, 0.06, 10), st, bd, 0.8); add(rod(V(s * 0.17, 1.52, 0), V(s * 0.38, 1.38, 0.28), 0.11, 0.085, 11), st, bd, 0.9); add(rod(V(s * 0.38, 1.38, 0.28), V(s * 0.4, 0.98, 0.2), 0.08, 0.06, 10), st, bd, 1); add(ball(0.065, 0.055, 0.13, 10).translate(s * 0.4, 0.93, 0.26), '#8d949c', bd, 1) }
    add(rod(V(-0.34, 1.7, 0.03), V(-0.36, 1.66, 0.3), 0.06, 0.05, 9), st, bd, 0.8); add(rod(V(0.34, 1.7, 0.03), V(0.3, 1.6, 0.3), 0.06, 0.05, 9), st, bd, 0.8)
    add(rod(V(-0.37, 1.58, -0.65), V(-0.33, 1.86, 2.3), 0.035, 0.02, 9), '#f0e6cf', bd); add(lathe([[0.05, 0], [0.14, 0.02], [0.06, 0.26]], 14).rotateX(Math.PI / 2 - 0.1).translate(-0.36, 1.68, 0.42), g, bd, 1); add(lathe([[0.045, 0], [0, 0.26]], 8).rotateX(Math.PI / 2 - 0.1).translate(-0.33, 1.86, 2.28), st, bd, 1)
    add(new THREE.PlaneGeometry(0.02, 0.26, 1, 1).rotateY(Math.PI / 2).scale(1, 1, 24).translate(-0.335, 1.68, 1.9), red, bd); add(lathe([[0, 0.05], [0.16, 0.04], [0.24, 0], [0.2, -0.24], [0, -0.42]], 18).scale(1, 1, 0.3).rotateY(0.9).translate(0.42, 1.72, 0.2), red, bd, 0.2); add(ball(0.07, 0.07, 0.05, 10).translate(0.47, 1.68, 0.24), g, bd, 1)
  },
  warwolf(add) {
    QUAD_KIT.wolf((geo, col, bone, m = 0, k = 0) => add(geo, { '#6d6f78': '#4a3a34', '#a7a9ad': '#8a7058', '#3c3e46': '#251c1a', '#ffd23a': '#ff5a2a' }[col] || col, bone, m, k))
    add(torus(0.24, 0.055, TAU, 22).rotateX(1).translate(0, 1.42, 0.66), '#6b4526', Q.neck); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; add(lathe([[0, 0.15], [0.032, 0]], 7).rotateX(Math.PI / 2).rotateY(a).translate(Math.sin(a) * 0.27, 1.42 - Math.cos(a) * 0.12, 0.66 + Math.cos(a) * 0.2), '#c3cbd4', Q.neck, 1) }
    add(ball(0.3, 0.2, 0.46, 18).translate(0, 1.27, -0.06), '#6d6a66', Q.body, 0.8); add(torus(0.3, 0.04, TAU, 20).translate(0, 1.13, 0.12), '#5a3a20', Q.body); add(torus(0.29, 0.04, TAU, 20).translate(0, 1.13, -0.3), '#5a3a20', Q.body)
    for (let i = 0; i < 5; i++) add(lathe([[0, 0.24], [0.05, 0.04], [0.05, 0]], 7).rotateX(-0.4).translate(0, 1.44, 0.28 - i * 0.17), '#e6dcc2', Q.body); for (const s of [-1, 1]) add(ball(0.13, 0.2, 0.17, 12).translate(s * 0.23, 1.14, 0.44), '#b8561a', Q.body)
  },
  griffin(add) {
    const c = '#c9a062', w = '#efe8da', b = '#7a5a3a'
    add(ball(0.32, 0.32, 0.7, 26).translate(0, 1.15, -0.12), c, Q.body); add(ball(0.35, 0.38, 0.38, 20).translate(0, 1.22, 0.4), w, Q.body); add(ball(0.32, 0.33, 0.34, 20).translate(0, 1.2, -0.5), c, Q.body)
    add(rod(V(0, 1.3, 0.55), V(0, 1.82, 0.85), 0.26, 0.17, 16), w, Q.neck); add(ball(0.17, 0.17, 0.2, 20).translate(0, 1.92, 0.93), w, Q.head); add(lathe([[0.09, 0], [0.075, 0.1], [0.035, 0.2], [0, 0.25]], 14).scale(0.8, 1, 1.1).rotateX(2.0).translate(0, 1.93, 1.08), '#f0a52a', Q.head)
    for (const s of [-1, 1]) { add(ball(0.032).translate(s * 0.13, 1.97, 1.02), '#ffcf3a', Q.head, 0, 0.6); add(ball(0.016).translate(s * 0.15, 1.97, 1.035), '#120a06', Q.head); add(lathe([[0, 0.24], [0.045, 0.08], [0.03, 0]], 8).rotateX(-0.5).translate(s * 0.1, 2.04, 0.86), b, Q.head) }
    for (let i = 0; i < 26; i++) { const a = i * 2.4, t = i / 26; add(ball(0.075, 0.12, 0.04, 8).rotateX(0.5).rotateY(a).translate(Math.sin(a) * (0.24 - t * 0.07), mix(1.35, 1.8, t), mix(0.6, 0.84, t) + Math.cos(a) * (0.22 - t * 0.06)), i % 4 ? w : '#d9cdb4', Q.neck) }
    for (const s of [-1, 1]) {
      const W1 = s < 0 ? Q.wr : Q.wl, W2 = s < 0 ? Q.wr2 : Q.wl2
      add(rod(V(s * 0.24, 1.42, 0.2), V(s * 1.1, 1.62, 0.12), 0.09, 0.06), b, W1); add(rod(V(s * 1.1, 1.62, 0.12), V(s * 2, 1.55, -0.15), 0.06, 0.025), b, W2)
      for (let i = 0; i < 16; i++) { const t = i / 15, far = t > 0.47, x = mix(0.32, 2.0, t), l = mix(0.55, 1.0, Math.sin(t * 2.6)); add(ball(0.085, 0.016, l * 0.5, 8).rotateY(s * -t * 0.75).translate(s * (x + t * 0.12), 1.55 + Math.sin(t * 3) * 0.06, 0.08 - l * 0.48), i % 3 === 0 ? b : i % 3 === 1 ? '#a97f4c' : w, far ? W2 : W1); add(ball(0.1, 0.022, 0.2, 8).translate(s * x, 1.59 + Math.sin(t * 3) * 0.05, 0.02 - t * 0.1), '#dccba6', far ? W2 : W1) }
    }
    add(rod(V(0, 1.3, -0.78), V(0, 0.75, -1.3), 0.04, 0.03), c, Q.tail); add(ball(0.08, 0.14, 0.08).translate(0, 0.7, -1.33), b, Q.tail); quadLegs(add, c, '#e0a63a', '#3a2a1a', 0.92); saddle(add, '#5a45c0', '#ffcf4a')
  },
  boar(add) {
    const c = '#5d4636', d = '#33251c'
    add(ball(0.45, 0.46, 0.85, 26).translate(0, 1.15, -0.02), c, Q.body); add(ball(0.43, 0.48, 0.42, 20).translate(0, 1.26, 0.4), c, Q.body); add(rod(V(0, 1.25, 0.6), V(0, 1.28, 1.0), 0.36, 0.26, 18), c, Q.neck); add(rod(V(0, 1.28, 1.05), V(0, 1.1, 1.5), 0.26, 0.14, 16).translate(0, 0, 0), '#6b5241', Q.neck); add(cyl(0.13, 0.14, 0.09, 16).rotateX(1.45).translate(0, 1.08, 1.6), '#a5786a', Q.neck)
    for (const s of [-1, 1]) {
      add(ball(0.025, 0.035, 0.02).translate(s * 0.05, 1.08, 1.655), '#2a1a12', Q.neck); add(ball(0.03).translate(s * 0.2, 1.36, 1.2), '#ff9a3a', Q.neck, 0, 1); add(lathe([[0, 0.22], [0.07, 0.07], [0.04, 0]], 9).rotateZ(-s * 0.5).translate(s * 0.2, 1.5, 1.0), d, Q.neck)
      const t = [V(s * 0.13, 1.05, 1.45), V(s * 0.26, 1.08, 1.6), V(s * 0.31, 1.24, 1.66), V(s * 0.27, 1.38, 1.6)]
      for (let i = 0; i < 3; i++) add(rod(t[i], t[i + 1], 0.045 - i * 0.012, 0.033 - i * 0.012, 10), '#f5eed8', Q.neck)
    }
    for (let i = 0; i < 26; i++) { const t = i / 25; add(lathe([[0, 0.24], [0.035, 0]], 5).rotateX(-0.55).translate((i % 3 - 1) * 0.07, 1.58 + Math.sin(t * 3) * 0.12, mix(1.0, -0.7, t)), d, t < 0.25 ? Q.neck : Q.body) }
    add(rod(V(0, 1.25, -0.8), V(0.05, 1.0, -0.98), 0.03, 0.02), d, Q.tail); quadLegs(add, c, d, '#1c1410', 1.25); saddle(add, '#8a5a34', '#e6dcc2')
  },
  wolf(add) {
    const c = '#6d6f78', l = '#a7a9ad', d = '#3c3e46'
    add(ball(0.27, 0.3, 0.72, 24).translate(0, 1.13, -0.02), c, Q.body); add(ball(0.31, 0.37, 0.36, 20).translate(0, 1.16, 0.4), d, Q.body); add(ball(0.22, 0.2, 0.55, 18).translate(0, 1.0, 0.05), l, Q.body)
    add(rod(V(0, 1.25, 0.5), V(0, 1.62, 0.86), 0.27, 0.18, 14), d, Q.neck); add(ball(0.18, 0.17, 0.2, 18).translate(0, 1.7, 0.95), c, Q.head); add(rod(V(0, 1.66, 1.05), V(0, 1.6, 1.36), 0.1, 0.06, 12), l, Q.head); add(ball(0.035).translate(0, 1.62, 1.42), '#15100e', Q.head)
    for (const s of [-1, 1]) { add(lathe([[0, 0.24], [0.06, 0.08], [0.05, 0]], 7).translate(s * 0.11, 1.82, 0.9), d, Q.head); add(ball(0.026).translate(s * 0.09, 1.73, 1.11), '#ffd23a', Q.head, 0, 2); add(lathe([[0, -0.08], [0.012, 0]], 6).translate(s * 0.04, 1.57, 1.33), '#ffffff', Q.head) }
    for (let i = 0; i < 14; i++) { const a = i * 2.4; add(ball(0.1, 0.13, 0.12, 7).translate(Math.sin(a) * 0.2, 1.38 + Math.cos(a) * 0.1, 0.55 + (i % 3) * 0.08), i % 2 ? d : c, Q.neck) }
    add(rod(V(0, 1.25, -0.72), V(0, 0.95, -1.35), 0.09, 0.14, 12), d, Q.tail); quadLegs(add, c, l, d, 0.82)
  }
}
const SB = [['body', -1, 0, 0.55, 0], ['belly', 0, 0, 0.6, -0.18], ...Array.from({ length: 8 }, (_, i) => ['l' + i, 0, (i < 4 ? -1 : 1) * 0.16, 0.55, 0.24 - (i % 4) * 0.13])]
const SPIDER_KIT = big => add => {
  const c = big ? '#3a1c3f' : '#2f2a30', d = big ? '#1f0f26' : '#1a171c', e = big ? '#ff4ad0' : '#ff3b2a'
  add(ball(0.22, 0.17, 0.26, 18).translate(0, 0.55, 0.05), c, 0); add(ball(0.36, 0.33, 0.45, 24).translate(0, 0.7, -0.52), d, 1)
  for (let i = 0; i < 40; i++) { const a = i * 2.4, t = i / 40 * 2 - 1, r = Math.sqrt(1 - t * t); if (r * Math.sin(a) < -0.5) continue; add(lathe([[0, 0.1], [0.009, 0]], 4).rotateX(-0.9).translate(r * Math.cos(a) * 0.35, 0.7 + r * Math.sin(a) * 0.32, -0.52 + t * 0.44), '#5d5060', 1) }
  for (let i = 0; i < (big ? 7 : 3); i++) add(ball(0.07, 0.03, 0.1, 10).translate(big ? (i % 2 ? -0.13 : 0.13) : 0, 1.0 - Math.abs(i - 2) * 0.03, -0.75 + i * (big ? 0.09 : 0.18)), e, 1, 0, 1.2)
  for (let i = 0; i < 6; i++) add(ball(i < 2 ? 0.035 : 0.02).translate((i % 2 ? -1 : 1) * (0.05 + (i >> 1) * 0.035), 0.62 + (i >> 1) * 0.03, 0.285 - (i >> 1) * 0.03), e, 0, 0, 3)
  for (const s of [-1, 1]) add(rod(V(s * 0.06, 0.48, 0.28), V(s * 0.03, 0.3, 0.36), 0.035, 0.008), '#0e0a10', 0)
  for (let i = 0; i < 8; i++) {
    const s = i < 4 ? -1 : 1, z = 0.24 - (i % 4) * 0.13, f = 0.62 - (i % 4) * 0.42, a = V(s * 0.16, 0.55, z), k = V(s * 0.62, 1.02, z + f * 0.5), m = V(s * 0.98, 0.55, z + f * 0.95), t = V(s * 1.12, 0, z + f * 1.2)
    add(rod(a, k, 0.045, 0.036, 8), c, i + 2); add(rod(k, m, 0.036, 0.026, 8), d, i + 2); add(rod(m, t, 0.026, 0.008, 8), c, i + 2); add(ball(0.045).translate(k.x, k.y, k.z), big ? e : d, i + 2, 0, big ? 0.6 : 0)
  }
  if (big) for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI - Math.PI / 2; add(lathe([[0, 0.24], [0.03, 0]], 7).rotateZ(-a * 0.6).translate(Math.sin(a) * 0.17, 0.68 + Math.cos(a) * 0.05, 0.03), '#d8a52c', 0, 1) }
}

const at = (g, x = 0, y = 0, z = 0) => g.translate(x, y, z)
const ITEM_KIT = {
  bow(add) { for (const s of [-1, 1]) { const p = [V(0, 0, 0), V(0, s * 0.26, 0.05), V(0, s * 0.5, -0.03), V(0, s * 0.66, -0.17)]; for (let i = 0; i < 3; i++) add(rod(p[i], p[i + 1], 0.026 - i * 0.005, 0.021 - i * 0.005, 9), '#8a5a34', 0) } add(rod(V(0, -0.66, -0.17), V(0, 0.66, -0.17), 0.005, 0.005, 5), '#f2e6cf', 0); add(at(cyl(0.034, 0.034, 0.15, 12)), '#5a3218', 0) },
  crossbow(add) { add(rod(V(0, 0, -0.3), V(0, 0, 0.42), 0.035, 0.03), '#6b4526', 0); for (const s of [-1, 1]) { add(rod(V(0, 0, 0.36), V(s * 0.2, 0, 0.34), 0.024, 0.02), '#9aa3ad', 0, 1); add(rod(V(s * 0.2, 0, 0.34), V(s * 0.36, 0, 0.22), 0.02, 0.01), '#9aa3ad', 0, 1); add(rod(V(s * 0.36, 0, 0.22), V(0, 0.02, 0.02), 0.005, 0.005, 5), '#f2e6cf', 0) } add(rod(V(0, 0.035, 0), V(0, 0.035, 0.5), 0.01, 0.01, 6), '#e4ebf2', 0, 1); add(rod(V(0, -0.02, -0.05), V(0, -0.16, -0.12), 0.02, 0.014), '#6b4526', 0) },
  torch(add) { add(rod(V(0, -0.1, -0.1), V(0, 0.35, 0.3), 0.025, 0.034), '#6b4526', 0); add(at(lathe([[0, 0.3], [0.05, 0.16], [0.075, 0.06], [0, 0]], 10), 0, 0.36, 0.31), '#ff9a2a', 0, 0, 3); add(at(lathe([[0, 0.18], [0.04, 0.05], [0, 0]], 8), 0, 0.38, 0.31), '#ffe27a', 0, 0, 4) },
  thread(add) { for (const s of [-1, 1]) add(at(cyl(0.2, 0.2, 0.05, 20), 0, s * 0.22, 0), '#8a5a34', 0); for (let i = 0; i < 11; i++) add(at(torus(0.15, 0.022).rotateX(Math.PI / 2), 0, -0.18 + i * 0.036, 0), i % 2 ? '#f6efe0' : '#dccfb4', 0); add(rod(V(0.15, -0.1, 0.03), V(0.36, -0.28, 0.1), 0.012, 0.012), '#f6efe0', 0) },
  hide(add) { const g = new THREE.CylinderGeometry(0.36, 0.4, 0.06, 26, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getX(i), p.getZ(i)), k = 1 + Math.sin(a * 4) * 0.2; p.setXYZ(i, p.getX(i) * k, p.getY(i) + Math.sin(a * 3) * 0.03, p.getZ(i) * k) } g.computeVertexNormals(); add(g.rotateX(1.1), '#a8743c', 0); add(at(ball(0.2, 0.04, 0.24).rotateX(1.1), 0, 0.02, 0.05), '#d3a566', 0) },
  herb(add) { for (let i = 0; i < 7; i++) { const x = (i - 3) * 0.07; add(rod(V(0, -0.34, 0), V(x * 1.6, 0.12, Math.sin(i) * 0.08), 0.014, 0.01), '#4f7a2c', 0); for (let j = 0; j < 5; j++) { const a = j * TAU / 5; add(at(ball(0.045, 0.045, 0.02, 8), x * 1.6 + Math.cos(a) * 0.05, 0.14 + Math.sin(a) * 0.05, Math.sin(i) * 0.08), '#ffc21a', 0) } } add(at(torus(0.05, 0.018).rotateX(Math.PI / 2), 0, -0.2, 0), '#b8322c', 0) },
  iron(add) { for (const [x, y, z, r] of [[-0.17, -0.12, 0, 0.1], [0.17, -0.12, 0.02, -0.08], [0, 0.07, 0, 0.05]]) add(at(rbox(0.3, 0.16, 0.5, 0.05).rotateY(0.6 + r), x, y, z), '#b4bcc6', 0, 1) },
  crystal(add) { for (let i = 0; i < 5; i++) add(at(crystalGeo(0.1, i ? 0.42 : 0.75).rotateZ((i - 2) * -0.38 * (i ? 1 : 0)), i ? (i - 2.5) * 0.12 : 0, -0.32, i % 2 * 0.06), i % 2 ? '#b07dff' : '#62d5ff', 0, 0.1, 1) },
  heart(add) { add(at(ball(0.2, 0.22, 0.16), -0.1, 0.08, 0), '#5a1a7a', 0, 0.2, 0.5); add(at(ball(0.2, 0.22, 0.16), 0.1, 0.08, 0), '#5a1a7a', 0, 0.2, 0.5); add(at(lathe([[0, -0.36], [0.16, -0.12], [0.26, 0.05]], 18).scale(1, 1, 0.62)), '#4a1468', 0, 0.2, 0.5); for (let i = 0; i < 5; i++) add(rod(V(0, -0.2, 0.12), V((i - 2) * 0.11, 0.16, 0.15), 0.012, 0.02), '#e05aff', 0, 0, 3) },
  leather(add) { add(lathe([[0.19, -0.34], [0.2, -0.1], [0.25, 0.16], [0.19, 0.32], [0.1, 0.34]], 22).scale(1.15, 1, 0.75), '#8a5a34', 0); for (const s of [-1, 1]) add(at(ball(0.13, 0.09, 0.13), s * 0.27, 0.24, 0), '#6b4526', 0); add(at(torus(0.235, 0.025).rotateX(Math.PI / 2).scale(1, 1, 0.75), 0, -0.2, 0), '#4a2c16', 0) },
  plate(add) { add(lathe([[0.19, -0.34], [0.2, -0.1], [0.26, 0.16], [0.19, 0.32], [0.1, 0.34]], 24).scale(1.15, 1, 0.78), '#c9d2dc', 0, 1); for (const s of [-1, 1]) { add(at(ball(0.16, 0.1, 0.15), s * 0.29, 0.25, 0), '#c9d2dc', 0, 1); add(at(torus(0.14, 0.016).rotateX(Math.PI / 2), s * 0.29, 0.22, 0), '#f0b429', 0, 1) } add(at(ball(0.06, 0.08, 0.03), 0, 0.12, 0.2), '#f0b429', 0, 1) },
  potion(add) { add(lathe([[0, -0.32], [0.2, -0.3], [0.26, -0.1], [0.17, 0.08], [0.075, 0.16], [0.075, 0.3], [0.1, 0.32]], 22), '#e0344a', 0, 0.1, 0.35); add(at(cyl(0.07, 0.065, 0.12, 12), 0, 0.36, 0), '#b98a50', 0); add(at(torus(0.08, 0.018).rotateX(Math.PI / 2), 0, 0.2, 0), '#f0b429', 0, 1) },
  bomb(add) { add(ball(0.28), '#2b2a33', 0, 0.7); add(at(cyl(0.08, 0.09, 0.09, 14), 0, 0.28, 0), '#8f979f', 0, 1); add(rod(V(0, 0.32, 0), V(0.12, 0.44, 0), 0.016, 0.014), '#d8c090', 0); add(at(ball(0.05), 0.14, 0.46, 0), '#ffb03a', 0, 0, 4); add(at(torus(0.283, 0.02)), '#62d5ff', 0, 0, 0.8) }
}
const bytes = b64 => Uint8Array.from(atob(b64), c => c.charCodeAt(0))
const indexOf = (m, i) => { const ix = new Uint8Array(m * 4); MeshoptDecoder.decodeIndexBuffer(ix, m, 4, bytes(i)); return new THREE.BufferAttribute(new Uint32Array(ix.buffer), 1) }
function unpack({ n, m, e, v, i, l, j: lo }, cell = 0.045) {
  const a = new Uint8Array(n * 20), d = new DataView(a.buffer), g = new THREE.BufferGeometry(), c = new THREE.Color(), k = e / 16383
  MeshoptDecoder.decodeVertexBuffer(a, n, 20, bytes(v))
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), mat = new Float32Array(n * 3), si = new Uint8Array(n * 4), sw = new Float32Array(n * 4), uv = new Float32Array(n * 2)
  for (let j = 0; j < n; j++) {
    const o = j * 20, w = a[o + 16] / 63, s = a[o + 13] === 10 || a[o + 13] === 11 ? 32 : 1
    for (let q = 0; q < 3; q++) { pos[j * 3 + q] = d.getInt16(o + q * 2, true) * k; nor[j * 3 + q] = (a[o + 6 + q] - 128) / 127 }
    c.setRGB(a[o + 9] / 255, a[o + 10] / 255, a[o + 11] / 255, THREE.SRGBColorSpace)
    col.set([c.r, c.g, c.b], j * 3); mat.set([a[o + 13], a[o + 14] / 40, a[o + 12] / 63], j * 3)
    si[j * 4] = a[o + 15] & 15; si[j * 4 + 1] = a[o + 15] >> 4; sw[j * 4] = 1 - w; sw[j * 4 + 1] = w
    uv[j * 2] = a[o + 17] / 255 * s; uv[j * 2 + 1] = a[o + 18] / 255
  }
  for (const [name, arr, z] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['uv', uv, 2], ['aMat', mat, 3], ['skinIndex', si, 4], ['skinWeight', sw, 4]]) g.setAttribute(name, new THREE.BufferAttribute(arr, z))
  g.setIndex(indexOf(m, i))
  g.low = new THREE.BufferGeometry()
  for (const k in g.attributes) g.low.setAttribute(k, g.attributes[k])
  g.low.setIndex(indexOf(l, lo))
  g.far = thin(g, cell, g.low)
  return g
}
function makeItem(id) {
  const art = SCULPT['item_' + id], geo = cached('item' + id, () => { if (art) return unpack(art.g, 0.03); const k = bodyKit(); ITEM_KIT[id](k.add); const g = k.done(); g.low = g.far = thin(g, 0.03); return g })
  const m = new THREE.Mesh(geo, art ? MATS.hero : MATS.item)
  m.fine = geo; m.low = geo.far
  m.castShadow = true
  return m
}

const HEROES = ['king', 'mage', 'ogre']
const LOOK = {
  king: 1.14, mage: 1.12, ogre: 1.5, soldier0: 1.05, soldier1: 1.08, soldier2: 1.12, archer0: 1.05, archer1: 1.03, archer2: 0.95, worker: 1.02, rebel: 1.05, cleric: 1.05, golem: 1.55, spirit: 1.1, troll: 1.95, shade: 1.08, brute: 1.8, lord: 2.7, warden: 2.3, faceless: 2.5,
  horse: 1.12, griffin: 1.12, boar: 1.02, knight: 1.12, warwolf: 0.92, wolf: 0.72, spider: 1, queen: 3.4
}
function lookOf(k, team, sub) {
  if (k === 'hero') return HEROES[sub]
  if (k === 'mount') return ROLES[sub].mount
  if (k === 'soldier' || k === 'archer') return k + team
  return k
}
const rigOf = l => QUAD_KIT[l] ? 'quad' : l === 'spider' || l === 'queen' ? 'spider' : 'human'
function makeUnit(look, team) {
  const art = SCULPT[look], rig = rigOf(look), bones = art ? BONES.map(([n, p]) => [n, p, ...art.rig[n]]) : { quad: QB, spider: SB, human: BONES }[rig]
  const geo = cached('u' + look + (look === 'worker' ? team : ''), () => {
    if (art) { const g = unpack(art.g); g.boundingSphere = g.low.boundingSphere = g.far.boundingSphere = new THREE.Sphere(V(0, 1.1, 0), 2.6); return g }
    const k = bodyKit()
    ;(QUAD_KIT[look] || (rig === 'spider' ? SPIDER_KIT(look === 'queen') : UNIT_KIT[look]))(k.add, look === 'worker' ? team : 0)
    const g = k.done()
    g.computeBoundingSphere(); g.boundingSphere.radius = 2.6
    g.far = thin(g, look === 'queen' ? 0.09 : 0.06)
    return g
  })
  const list = bones.map(() => new THREE.Bone())
  bones.forEach(([, p, x, y, z], i) => { const q = p < 0 ? [0, 0, 0] : bones[p].slice(2); list[i].position.set(x - q[0], y - q[1], z - q[2]); if (p >= 0) list[p].add(list[i]) })
  const m = new THREE.SkinnedMesh(geo, art ? MATS.hero : MATS.unit)
  m.boundingSphere = geo.boundingSphere
  m.add(list[0]); m.updateMatrixWorld(true)
  m.bind(new THREE.Skeleton(list), new THREE.Matrix4())
  m.castShadow = m.receiveShadow = true
  m.scale.setScalar(LOOK[look] * (look === 'worker' && team === 2 ? 0.86 : 1))
  const R = Object.fromEntries(bones.map(([n], i) => [n, list[i]]))
  if (R.load && look !== 'king') R.load.scale.setScalar(0.001)
  return { mesh: m, R, rig, look, fine: geo, rough: geo.low || geo, far: geo.far, hipY: bones[0][3], grip: art && V(art.grip[0] - art.rig.foreR[0], art.grip[1] - art.rig.foreR[1], art.grip[2] - art.rig.foreR[2]) }
}

function poseQuad(o, now, dt) {
  const { R } = o, r = o.run, w = o.walk * 0.62, fast = Math.min(1, o.speed / 9)
  const phase = fast > 0.5 ? [0, 0.5, 2.9, 3.4] : [0, Math.PI, Math.PI * 1.5, Math.PI * 0.5]
  ;[['fr', 0], ['fl', 1], ['hr', 2], ['hl', 3]].forEach(([n, i]) => { const s = Math.sin(w + phase[i]), c = Math.cos(w + phase[i]); R[n].rotation.x = -s * (0.5 + fast * 0.35) * r; R[n + 'l'].rotation.x = Math.max(0, c) * (0.8 + fast * 0.7) * r * (i < 2 ? 1 : 0.8) })
  const atk = o.swing > 0 ? Math.sin((1 - o.swing) * Math.PI) : 0
  R.body.position.y = 1.15 + Math.abs(Math.sin(w)) * 0.1 * r * (0.4 + fast); R.body.rotation.x = Math.sin(w * 1) * 0.06 * r * fast - atk * 0.1
  R.neck.rotation.x = Math.sin(now * 0.7 + o.phase) * 0.08 * (1 - r) + r * 0.16 + Math.sin(w) * 0.07 * r + atk * 0.5
  R.head.rotation.x = Math.sin(now * 1.1 + o.phase) * 0.05 - atk * 0.4
  R.tail.rotation.set(-0.25 * r, Math.sin(now * 2 + o.phase) * 0.22, 0)
  const f = r * fast
  const up = o.laden ? -0.12 : -1.0, back = o.laden ? 1.2 : 0.95
  for (const s of ['r', 'l']) { const q = s === 'r' ? 1 : -1; R['w' + s].rotation.z = q * mix(up, Math.sin(now * 7) * 0.55, f); R['w' + s].rotation.y = q * mix(back, 0, f); R['w' + s + '2'].rotation.z = q * mix(o.laden ? 0.2 : 0.5, Math.sin(now * 7 - 0.9) * 0.5, f); R['w' + s + '2'].rotation.y = q * mix(0.55, 0, f) }
}
function poseSpider(o, now) {
  const { R } = o, w = o.walk * 1.6, atk = o.swing > 0 ? Math.sin((1 - o.swing) * Math.PI) : 0
  R.body.position.y = 0.55 + Math.sin(now * 2 + o.phase) * 0.03; R.body.rotation.x = -atk * 0.5
  R.belly.rotation.x = Math.sin(now * 1.7 + o.phase) * 0.06
  for (let i = 0; i < 8; i++) { const s = i < 4 ? 1 : -1, p = w + (i % 2) * Math.PI + (i >> 2) * Math.PI; R['l' + i].rotation.set(i % 4 === 0 ? -atk * 1.1 : 0, Math.sin(p) * 0.32 * o.run * s, -s * Math.max(0, Math.cos(p)) * 0.3 * o.run + Math.sin(now * 1.5 + i) * 0.02) }
}

function poseHuman(u, now, dt) {
  const R = u.R, s = Math.sin(u.walk), c = Math.cos(u.walk)
  const r = u.run, br = Math.sin(now * 2 + u.phase) * 0.03, q = u.swing > 0 ? 1 - u.swing : 0
  R.hips.position.y = (u.hipY || 0.92) + Math.abs(c) * 0.06 * r - 0.03 * r
  R.hips.rotation.set(0.1 * r, s * 0.12 * r, 0)
  R.chest.rotation.set(0.1 * r + br, -s * 0.2 * r, 0)
  R.head.rotation.set(-0.12 * r - br, s * 0.08 * r, 0)
  R.legR.rotation.set(-s * 0.85 * r - 0.1 * r, 0, 0); R.legL.rotation.set(s * 0.85 * r - 0.1 * r, 0, 0)
  R.shinR.rotation.x = 0.05 + (0.15 + Math.max(0, c) * 1.25) * r; R.shinL.rotation.x = 0.05 + (0.15 + Math.max(0, -c) * 1.25) * r
  R.armR.rotation.set(s * 0.65 * r + br, 0, -0.1); R.armL.rotation.set(-s * 0.65 * r + br, 0, 0.1)
  R.foreR.rotation.x = -0.25 - 0.7 * r; R.foreL.rotation.x = -0.25 - 0.75 * r
  R.cape1.rotation.x = 0.1 + r * 0.5 + Math.sin(now * 5 + u.phase) * 0.05 * (0.4 + r)
  R.cape2.rotation.x = 0.04 + r * 0.25 + Math.sin(now * 5 - 1) * 0.07 * (0.4 + r)
  R.cape3.rotation.x = 0.02 + r * 0.2 + Math.sin(now * 5 - 2) * 0.1 * (0.4 + r)
  if (u.look === 'ogre' && u.itemId && !u.aim) { R.armR.rotation.x = mix(0.12 + br, R.armR.rotation.x * 0.45, r); R.armR.rotation.z = -0.16; R.foreR.rotation.x = mix(-1.2, -1.35, r) }
  if (u.look === 'mage' && u.swing <= 0) { const k = 1 - r * 0.75; R.armL.rotation.x = mix(R.armL.rotation.x, -0.42 + br, k); R.armL.rotation.z = mix(0.1, 0.42, k); R.foreL.rotation.set(mix(R.foreL.rotation.x, -1.55, k), 0, mix(0, 0.45, k)) } else R.foreL.rotation.z = R.foreL.rotation.y = 0
  if (u.sit) { for (const n of ['legR', 'legL']) R[n].rotation.set(-1.25, 0, n === 'legR' ? -0.62 : 0.62); R.shinR.rotation.x = R.shinL.rotation.x = 1.15; R.hips.position.y = u.hipY || 0.92; R.cape1.rotation.x = 0.35 + u.sit * 0.5; if (u.swing <= 0) { R.armR.rotation.x = -0.6; R.armL.rotation.x = -0.75; R.foreL.rotation.x = -0.7 } }
  if (u.aim) {
    if (u.swing > 0) { R.armL.rotation.set(-1.45, 0, 0.1); R.foreL.rotation.x = -0.12; R.armR.rotation.set(-1.4, 0.2, -0.5); R.foreR.rotation.x = -1.6 + q * 0.8; R.chest.rotation.y = 0.35 }
    return
  }
  if (u.look === 'spirit') { R.legR.rotation.x = R.legL.rotation.x = 0; R.hips.rotation.x = 0.25 * r; R.armR.rotation.set(-0.9 - q * (1 - q) * 5, 0, -0.35); R.armL.rotation.set(-0.7 + Math.sin(now * 3 + u.phase) * 0.15, 0, 0.35); R.foreR.rotation.x = R.foreL.rotation.x = -0.5; return }
  if (u.look === 'shade') { R.armR.rotation.x = -1.1 - q * (1 - q) * 5; R.armL.rotation.x = -1.1 - q * (1 - q) * 4; R.foreR.rotation.x = R.foreL.rotation.x = -0.4; return }
  if (u.cast) { if (u.swing > 0) { const k = Math.sin(q * Math.PI); R.armR.rotation.set(-1.5 * k - 0.3, 0, 0.15); R.foreR.rotation.x = -0.4 + k * 0.3; R.armL.rotation.x = -1.2 * k; R.chest.rotation.y = -0.35 * k } else { R.armR.rotation.x -= 0.35; R.foreR.rotation.x = -0.95 } return }
  if (u.swing <= 0) return
  if (u.combo % 2) {
    const t = smooth(0.15, 0.6, q), e = 1 - smooth(0.7, 1, q)
    R.chest.rotation.y = mix(-0.9, 0.95, t) * e; R.armR.rotation.set(-1.35 * e, mix(-0.7, 0.8, t) * e, -0.2); R.foreR.rotation.x = -0.25
  } else {
    const a = q < 0.35 ? mix(-0.6, -2.7, smooth(0, 0.35, q)) : mix(-2.7, -0.35, smooth(0.35, 0.62, q))
    R.armR.rotation.set(a, 0, 0.12); R.foreR.rotation.x = -0.35
    R.chest.rotation.x += q < 0.35 ? -0.12 : 0.22 * (1 - q)
    if (u.look === 'worker' || u.look === 'ogre' || u.look === 'lord' || u.look === 'warden' || u.look === 'brute' || u.look === 'troll' || u.look === 'golem') { R.armL.rotation.set(a, 0, -0.35); R.foreL.rotation.x = -0.35 }
  }
}
function pose(o, now, dt) {
  o.run = mix(o.run, o.speed > 0.4 ? 1 : 0, Math.min(1, dt * 9))
  o.walk += dt * o.speed * 1.5 / Math.max(1, o.scale * 0.8)
  if (o.rig === 'quad') poseQuad(o, now, dt)
  else if (o.rig === 'spider') poseSpider(o, now)
  else poseHuman(o, now, dt)
}
