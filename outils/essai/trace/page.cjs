// page.cjs URL graine images sortie.json [qui=premier] [genre=tout] [detail:image] [photos]
// Joue le vrai jeu dans la page, au clavier et à la souris, avec toujours le même hasard, et garde l'empreinte de tout ce qui se voit et s'entend.
const { chromium } = require('playwright')
const fs = require('fs')
const [, , url, graine = '1', images = '2400', sortie = '-', qui = 'premier', genre = 'tout', detail = '-1', photos = '0'] = process.argv
;(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] })
  const p = await b.newPage({ viewport: { width: 640, height: 360 } })
  p.on('pageerror', (e) => console.log('ERR', e.message.slice(0, 400)))
  p.on('console', (m) => m.type() === 'error' && console.log('C', m.text().slice(0, 400)))
  await p.addInitScript((qui) => {
    localStorage.setItem('inkbox.perso', qui)
    const vrai = performance.now.bind(performance)
    window.__t = 1000
    performance.now = () => window.__t
    const r = window.requestAnimationFrame.bind(window)
    window.requestAnimationFrame = (f) => ((window.__image = f), 1)
    Element.prototype.requestPointerLock = () => Promise.resolve()
    // Le son : chaque appel est noté, à l'heure du jeu.
    window.__sons = []
    const note = (nom, args) => window.__sons.push(nom + ':' + [...args].filter((a) => typeof a === 'number').map((a) => a.toFixed(5)).join(','))
    Object.defineProperty(BaseAudioContext.prototype, 'currentTime', { get: () => (window.__t ?? 0) / 1000 })
    for (const nom of ['setValueAtTime', 'linearRampToValueAtTime', 'exponentialRampToValueAtTime', 'setTargetAtTime']) {
      const avant = AudioParam.prototype[nom]
      AudioParam.prototype[nom] = function (...args) { note(nom, args); return avant.apply(this, args) }
    }
    for (const [C, nom] of [[AudioBufferSourceNode, 'start'], [OscillatorNode, 'start']]) {
      const avant = C.prototype[nom]
      C.prototype[nom] = function (...args) { note(C.name + nom, args); return avant.apply(this, args) }
    }
  }, qui)
  await p.goto(url)
  await p.waitForFunction(() => window.inkbox && !document.querySelector('#jouer').hidden, null, { timeout: 40000, polling: 150 })
  await p.waitForFunction(() => window.__image, null, { timeout: 10000, polling: 100 })
  await p.evaluate(() => document.querySelector('#jouer').click())
  await p.waitForTimeout(700)
  await p.evaluate(([graine, genre]) => {
    const P = (window.P = inkbox.partie)
    const J = P.jeu
    const combat = () => J.combat ?? J.pouvoirs.combat
    const mannequins = () => J.adversaires?.mannequins ?? J.combat.mannequins
    window.__dessiner = P.dessiner.bind(P)
    P.dessiner = () => {}
    const hasard = (g) => () => { g = (g + 0x6d2b79f5) | 0; let t = Math.imul(g ^ (g >>> 15), 1 | g); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
    const tire = hasard(graine * 7919 + 17)
    const T = { saut: ['Space', ' '], glisse: ['KeyC', 'c'], dash: ['KeyF', 'f'], fouet: ['KeyE', 'e'], rail: ['KeyV', 'v'], encre: ['ShiftLeft', 'Shift'], frappe: ['KeyJ', 'j'], arme: ['KeyL', 'l'], contre: ['KeyX', 'x'], changer: ['KeyQ', 'q'], finisher: ['KeyG', 'g'], capuche: ['KeyH', 'h'] }
    const GENRES = {
      parkour: { saut: [1.1, 0.25], glisse: [0.25, 0.5] },
      pouvoirs: { saut: [0.8, 0.5], glisse: [0.2, 0.3], dash: [0.5, 0.1], fouet: [0.7, 0.45], rail: [0.35, 0.8], encre: [0.35, 1.4] },
      combat: { saut: [0.35, 0.3], glisse: [0.3, 0.1], dash: [0.12, 0.1], fouet: [0.35, 0.3], encre: [0.08, 0.6], frappe: [2.2, 0.16], arme: [1.2, 0.35], contre: [0.6, 0.35], changer: [0.25, 0.05], finisher: [0.5, 0.05] },
      lourds: { saut: [0.3, 0.3], glisse: [0.25, 0.1], frappe: [0.9, 0.7], arme: [1.1, 1.1], contre: [0.7, 0.5], changer: [0.3, 0.05], finisher: [0.3, 0.05], fouet: [0.3, 0.6] },
      chaos: { saut: [1, 0.4], glisse: [0.6, 0.3], dash: [0.5, 0.1], fouet: [0.6, 0.4], rail: [0.4, 0.6], encre: [0.4, 0.8], frappe: [1.2, 0.3], arme: [0.8, 0.5], contre: [0.6, 0.4], changer: [0.3, 0.05], finisher: [0.5, 0.05], capuche: [0.1, 0.05] },
    }
    const NOMS = genre === 'tout' ? Object.keys(GENRES) : [genre]
    const DT = 1 / 60
    const enfoncees = new Set()
    const touche = (code, key, bas) => {
      if (enfoncees.has(code) === bas) return
      bas ? enfoncees.add(code) : enfoncees.delete(code)
      document.body.dispatchEvent(new KeyboardEvent(bas ? 'keydown' : 'keyup', { code, key, bubbles: true, cancelable: true }))
    }
    const garde = {}
    let i = 0, vers = 0, force = 1, prochain = 0, hausse = 0, deplace = 0, cote = 0, quoi = NOMS[0], tour = 0
    const lieux = [...(J.ville.departs ?? []), ...(J.ville.reprises ?? []), J.ville.depart]
    const { aretes, barres, poteaux, gouttieres } = J.prises
    const { corps } = J
    const toile = document.querySelector('#toile')
    window.__jouer = () => {
      const t = i * DT
      if (t >= deplace) {
        quoi = NOMS[tour++ % NOMS.length]
        deplace = t + 5 + tire() * 6
        const ou = tire(), bat = quoi === 'combat' || quoi === 'lourds'
        const M = mannequins()
        if (ou < (bat ? 0.85 : 0.2)) {
          const m = M[Math.floor(tire() * M.length)], angle = tire() * 6.28, loin = 1.5 + tire() * 5
          corps.placer(m.depart.x + Math.sin(angle) * loin, m.depart.y + 0.05, m.depart.z + Math.cos(angle) * loin, angle + Math.PI)
          vers = angle + Math.PI
        } else if (ou < 0.5) {
          const m = aretes[Math.floor(tire() * aretes.length)], dedans = tire() < 0.5 ? -1 : 1, loin = 2 + tire() * 5
          vers = Math.atan2(-m.nx * dedans, -m.nz * dedans)
          corps.placer(m.x + m.nx * loin * dedans, dedans < 0 ? m.y + 0.05 : Math.max(0.05, m.y - tire() * 4), m.z + m.nz * loin * dedans, vers)
        } else if (ou < 0.7) {
          const prises = [...barres, ...poteaux, ...gouttieres], m = prises[Math.floor(tire() * prises.length)], angle = tire() * 6.28, loin = 2 + tire() * 4
          vers = angle + Math.PI
          corps.placer(m.x + Math.sin(angle) * loin, m.y !== undefined ? m.y - 2 - tire() : (m.bas ?? 0) + 0.05, m.z + Math.cos(angle) * loin, vers)
        } else {
          const m = lieux[Math.floor(tire() * lieux.length)]
          corps.placer(m.x, m.y + 0.05, m.z, (m.cap * Math.PI) / 180)
          vers = (m.cap * Math.PI) / 180
        }
        if (tire() < 0.7) corps.filer(vers, 6 + tire() * 8)
        if (bat) { const pleine = tire() < 0.6 ? 1 : 0, c = combat(); if (c) c.finisher.barre = pleine }
        prochain = t + 0.5 + tire()
      }
      if (t >= prochain) {
        prochain = t + 0.25 + tire() * 1.6
        const k = tire()
        force = k < 0.16 ? 0 : 1
        cote = tire() < 0.8 ? 0 : tire() < 0.5 ? -1 : 1
        if (quoi === 'combat' || quoi === 'lourds') {
          let pres = null, loin = 30
          for (const m of mannequins()) { const d = Math.hypot(m.x - corps.x, m.z - corps.z); if (d < loin && m.debout) [pres, loin] = [m, d] }
          const vise = tire(), ecarte = tire(), arrete = tire()
          if (pres && vise < 0.8) vers = Math.atan2(pres.x - corps.x, pres.z - corps.z) + (ecarte - 0.5) * 0.6
          else vers += (ecarte - 0.5) * 3
          if (loin < 3 && arrete < 0.5) force = 0
        } else { const grand = tire(), angle = tire(); vers += grand < 0.75 ? (angle - 0.5) * 1.4 : (angle - 0.5) * 6 }
        hausse = (tire() - 0.6) * 1.2
      }
      // La souris amène le regard vers là où il va.
      const { camera } = P
      const ecart = Math.atan2(Math.sin(vers - camera.lacet), Math.cos(vers - camera.lacet))
      const dx = Math.round(Math.max(-60, Math.min(60, -ecart / 0.0024 * 0.12))), dy = Math.round(Math.max(-30, Math.min(30, (hausse + 0.35 - camera.tangage) / 0.0024 * 0.08)))
      if (dx || dy) toile.dispatchEvent(new MouseEvent('mousemove', { movementX: dx, movementY: dy, clientX: innerWidth / 2, clientY: innerHeight / 2, bubbles: true }))
      touche('KeyW', 'w', force > 0)
      touche('KeyA', 'a', cote < 0)
      touche('KeyD', 'd', cote > 0)
      const rythme = GENRES[quoi]
      for (const nom in T) {
        const [parSeconde, tenue] = rythme[nom] ?? [0, 0]
        garde[nom] = (garde[nom] ?? 0) - DT
        const presse = tire(), duree = tire()
        if (presse < parSeconde * DT && garde[nom] < -DT) garde[nom] = tenue * (0.2 + duree * 1.8) + DT
        touche(...T[nom], garde[nom] > 0)
      }
      i++
      window.__t += 1000 * DT
      const image = window.__image
      image(window.__t)
    }
    // ---------- l'empreinte ----------
    const f64 = new Float64Array(1), u32 = new Uint32Array(f64.buffer)
    class E {
      constructor() { this.a = 0x811c9dc5; this.b = 0x1234567 }
      entier(n) { this.a = Math.imul(this.a ^ n, 0x01000193) ^ (this.a >>> 13); this.b = Math.imul(this.b + n, 0x5bd1e995) ^ (this.b >>> 15) }
      nombre(n) { f64[0] = n === 0 ? 0 : n; this.entier(u32[0]); this.entier(u32[1]) }
      liste(l) { for (let i = 0; i < l.length; i++) this.nombre(l[i]) }
      texte(t) { for (let i = 0; i < t.length; i++) this.entier(t.charCodeAt(i)); this.entier(0xffff) }
      get valeur() { return (this.a >>> 0).toString(16).padStart(8, '0') + (this.b >>> 0).toString(16).padStart(8, '0') }
    }
    const caches = new WeakMap()
    const attribut = (a) => {
      const version = a.isInterleavedBufferAttribute ? a.data.version : a.version
      const deja = caches.get(a)
      if (deja && deja.version === version) return deja.valeur
      const e = new E()
      const l = a.isInterleavedBufferAttribute ? a.data.array : a.array
      const v = new Uint8Array(l.buffer, l.byteOffset, l.byteLength)
      const n = v.length >> 2
      if (l.byteOffset % 4 === 0) { const w = new Uint32Array(l.buffer, l.byteOffset, n); for (let i = 0; i < n; i++) e.entier(w[i]) } else for (let i = 0; i < v.length; i++) e.entier(v[i])
      caches.set(a, { version, valeur: e.valeur })
      return e.valeur
    }
    const textes = new Map()
    const code = (t) => { if (!textes.has(t)) { const e = new E(); e.texte(t); textes.set(t, e.valeur) } return textes.get(t) }
    const uniforme = (e, v) => {
      if (typeof v === 'number') e.nombre(v)
      else if (typeof v === 'boolean') e.entier(+v)
      else if (v === null || v === undefined) e.entier(7)
      else if (v.isTexture) { e.texte('texture'); e.entier(v.image?.width ?? 0); e.entier(v.isRenderTargetTexture ? 0 : v.version) }
      else if (v.elements) e.liste(v.elements)
      else if (ArrayBuffer.isView(v)) e.liste(v)
      else if (Array.isArray(v)) for (const x of v) uniforme(e, x)
      else if (v.isVector2) e.liste([v.x, v.y])
      else if (v.isVector3) e.liste([v.x, v.y, v.z])
      else if (v.isVector4) e.liste([v.x, v.y, v.z, v.w])
      else e.texte('?' + v.constructor.name)
    }
    const objet = (o) => {
      const m = o.material, morceaux = {}
      let e = new E()
      if (o.isSkinnedMesh) {
        // Les os par leur nom : seuls ceux que porte le premier perso comptent.
        const noms = [...new Set(o.skeleton.bones.map((os) => os.name))].filter((nom) => !/^(ourlet|macaron|flamme|pan\d|cloche|lien)/.test(nom)).sort()
        const par = new Map(o.skeleton.bones.map((os) => [os.name, os]))
        for (const nom of noms) { e.texte(nom); e.liste(par.get(nom).matrixWorld.elements) }
        morceaux.os = e.valeur
      } else { e.liste(o.matrixWorld.elements); morceaux.matrice = e.valeur }
      e = new E()
      if (!o.isSkinnedMesh) {
        for (const nom of Object.keys(o.geometry.attributes).sort()) { e.texte(nom); e.texte(attribut(o.geometry.attributes[nom])) }
        if (o.geometry.index) e.texte(attribut(o.geometry.index))
      }
      e.entier(o.geometry.drawRange.start); e.nombre(o.geometry.drawRange.count)
      morceaux.forme = e.valeur
      e = new E()
      const u = m.uniforms ?? {}
      const uni = {}
      // Un corps : ses nuanceurs sont rangés autrement, et ses couleurs aussi. Seul compte ce que le jeu leur dit à chaque image. Les pixels prouvent le reste.
      const LUMIERE = 'uOmbreDecor uOmbreLoin uOmbrePerso uPoints uSoleil uTrame uVersDecor uVersLoin uVersPerso'
      const mannequin = m.defines?.MANNEQUIN !== undefined || ('uMenace' in u && !('uNoirceur' in u))
      const comptent = (LUMIERE + (mannequin ? ' uVide uCoule uMenace uCoupe' : ' uVide uCoule uNoirceur uLiquide uSens uMasse uPieds uManche uSansBras uJambes uSol uPossede')).split(' ')
      if (o.isSkinnedMesh) e.texte(mannequin ? 'mannequin' : 'perso')
      for (const nom of Object.keys(u).sort()) if (!o.isSkinnedMesh || comptent.includes(nom)) { const f = new E(); uniforme(f, u[nom].value); uni[nom] = f.valeur; e.texte(nom); e.texte(f.valeur) }
      morceaux.uniformes = e.valeur
      morceaux.code = o.isSkinnedMesh ? '' : code((m.vertexShader ?? '') + (m.fragmentShader ?? '') + JSON.stringify(m.defines ?? {}))
      morceaux.reglage = [m.side, m.transparent, m.depthWrite, m.depthTest, m.blending, m.polygonOffset, m.polygonOffsetFactor, m.polygonOffsetUnits, o.renderOrder].join()
      return { morceaux, uni, valeur: Object.values(morceaux).join('/') }
    }
    window.__empreinte = (dit) => {
      const R = P.rendu, tous = []
      const oeil = P.camera.oeil
      oeil.updateMatrixWorld()
      for (const nom of ['scene', 'sceneEncre', 'scenePerso']) {
        const s = R[nom]
        s.updateMatrixWorld()
        s.traverseVisible((o) => { if (o.isMesh) { o.onBeforeRender?.(); const r = objet(o); tous.push([nom + ' ' + r.valeur, r, o]) } })
      }
      tous.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
      const image = new E()
      for (const [t] of tous) image.texte(t)
      const cam = new E()
      cam.liste(oeil.matrixWorld.elements); cam.liste(oeil.projectionMatrix.elements)
      const eclair = R.eclair ?? P.perso.presence.eclair
      cam.nombre(eclair.force); cam.nombre(eclair.dessin); cam.nombre(eclair.x); cam.nombre(eclair.y); cam.entier(+(R.entoure ?? P.mannequins.entoure))
      const jeu = new E()
      jeu.liste([corps.x, corps.y, corps.z, corps.vx, corps.vy, corps.vz, corps.cap]); jeu.texte(J.mouvement)
      const son = new E()
      // Dans une même image, l'ordre des appels ne s'entend pas.
      for (const s of window.__sons.sort()) son.texte(s)
      const sons = window.__sons.length
      window.__sons.length = 0
      const page = new E()
      const html = ['#reserve', '#finisher', '.visee'].map((s) => document.querySelector(s)?.outerHTML ?? '').join('|')
      page.texte(html)
      const r = [jeu.valeur, cam.valeur, image.valeur, son.valeur, page.valeur]
      if (dit) return { r, mouvement: J.mouvement, corps: [corps.x, corps.y, corps.z], html, oeil: [...oeil.matrixWorld.elements.slice(12, 15), P.camera.lacet, P.camera.tangage], tous: tous.map(([t, { morceaux, uni }, o]) => ({ t, morceaux, uni, genre: o.type, os: o.skeleton?.bones.length, sommets: o.geometry.attributes.position?.count, ...(o.isSkinnedMesh && t.startsWith('sceneEncre') ? { kind: o.material.defines?.MANNEQUIN !== undefined || ('uMenace' in o.material.uniforms && !('uNoirceur' in o.material.uniforms)) ? 'mannequin' : 'perso', matrices: Object.fromEntries(o.skeleton.bones.map((os) => [os.name, [...os.matrixWorld.elements]])) } : {}) })) }
      return r.join(' ')
    }
    window.__vus = {}
  }, [+graine, genre])
  const [N, D] = [+images, +detail]
  const lignes = []
  const photo = +photos
  for (let de = 0; de < N; ) {
    let a = Math.min(N, de + 60)
    if (D >= de && D < a) a = D + 1
    const r = await p.evaluate(([de, a]) => {
      const l = []
      for (let i = de; i < a; i++) { __jouer(); __vus[P.jeu.mouvement] = (__vus[P.jeu.mouvement] ?? 0) + 1; l.push(i === a - 1 && window.__veut === i ? __empreinte(true) : __empreinte()) }
      return l
    }, [de, a])
    lignes.push(...r)
    if (D === a - 1) {
      // Refait l'empreinte en détail : les sons sont déjà partis.
      fs.writeFileSync(sortie.replace('.json', '.detail.json'), JSON.stringify(await p.evaluate(() => __empreinte(true)), null, 1))
      break
    }
    if (photo && (de / 60) % photo === 0) fs.writeFileSync(sortie.replace('.json', `_${a}.png`), Buffer.from((await p.evaluate((pres) => { const { oeil } = P.camera, c = P.jeu.corps, avant = [oeil.position.clone(), oeil.quaternion.clone()]; if (pres) { const a = __t / 700; oeil.position.set(c.x + 1.9 * Math.sin(a), c.y + 1.3, c.z + 1.9 * Math.cos(a)); oeil.lookAt(c.x, c.y + 0.95, c.z); oeil.updateMatrixWorld() } __dessiner(); oeil.position.copy(avant[0]); oeil.quaternion.copy(avant[1]); oeil.updateMatrixWorld(); return document.querySelector('#toile').toDataURL('image/png') }, !!process.env.PRES)).split(',')[1], 'base64'))
    de = a
  }
  if (process.env.TAMPON) {
    // Ce qu'il y a dans l'image du trait : normale, numéro de pièce, famille.
    const b64 = await p.evaluate(() => { const { oeil } = P.camera, c = P.jeu.corps, a = __t / 700; oeil.position.set(c.x + 1.9 * Math.sin(a), c.y + 1.3, c.z + 1.9 * Math.cos(a)); oeil.lookAt(c.x, c.y + 0.95, c.z); oeil.updateMatrixWorld(); __dessiner(); const R = P.rendu, w = R.encre.width, h = R.encre.height, t = new Uint8Array(w * h * 4); R.webgl.readRenderTargetPixels(R.encre, 0, 0, w, h, t); let s = ''; for (let i = 0; i < t.length; i += 8192) s += String.fromCharCode(...t.subarray(i, i + 8192)); return [w, h, btoa(s), document.querySelector('#toile').toDataURL('image/png').split(',')[1]] })
    fs.writeFileSync(sortie.replace('.json', '.tampon'), Buffer.from(b64[2], 'base64')); fs.writeFileSync(sortie.replace('.json', '.tampon.png'), Buffer.from(b64[3], 'base64')); console.log('tampon', b64[0], b64[1])
  }
  const vus = await p.evaluate(() => __vus)
  if (sortie !== '-') fs.writeFileSync(sortie, JSON.stringify({ lignes, vus }))
  console.log(sortie, Object.entries(vus).map(([k, n]) => k + ' ' + n).join(', '))
  await b.close()
})()
