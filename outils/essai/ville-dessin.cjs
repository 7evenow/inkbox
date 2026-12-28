// Ce qu'on dessinerait d'une ville de 64 salles : d'un bloc, puis par quartiers devant la caméra, puis avec des silhouettes au loin.
const { chromium } = require('playwright')
;(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage({ viewport: { width: 320, height: 180 } })
  p.on('pageerror', (e) => console.log('ERR', e.message))
  await p.addInitScript(() => { Element.prototype.requestPointerLock = () => Promise.resolve(); const r = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => (window.__stop ? 0 : r(f)) })
  await p.goto('http://localhost:4200/'); await p.waitForFunction(() => window.inkbox && !document.querySelector('#jouer').hidden, null, { timeout: 60000 }); await p.click('#jouer'); await p.waitForTimeout(300)
  console.log(await p.evaluate(async () => {
    window.__stop = true
    const out = [], partie = inkbox.partie, V = partie.jeu.ville, E = V.elements
    const { construireDecor } = await import('/src/affichage/decor.ts'), { Prises } = await import('/src/simulation/prises.ts'), { Terrain } = await import('/src/simulation/terrain.ts'), { chercherUnBord } = await import('/src/persos/premier/simulation/pouvoirs/bord.ts')
    const xs = E.map((e) => e.x), zs = E.map((e) => e.z), X = Math.min(...xs), Z = Math.min(...zs), L = Math.max(...xs) - X, H = Math.max(...zs) - Z, N = 8
    const g = []; for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) for (const e of E) g.push({ ...e, x: e.x + i * L, z: e.z + j * H })
    const triangles = (l) => { const f = construireDecor(l); return f.index.count / 3 }
    const oeil = partie.camera?.oeil ?? Object.values(partie).find((v) => v?.oeil)?.oeil
    const Cam = oeil.constructor, M4 = oeil.matrix.constructor, V3 = oeil.position.constructor
    const cote = 64, cases = new Map()
    for (const e of g) { const k = Math.floor((e.x - X) / cote) + ',' + Math.floor((e.z - Z) / cote); (cases.get(k) ?? cases.set(k, []).get(k)).push(e) }
    const temps = [], q = []
    for (const [k, l] of cases) {
      const [i, j] = k.split(',').map(Number); let a = performance.now(); const f = construireDecor(l); temps.push(performance.now() - a)
      f.computeBoundingSphere(); const s = f.boundingSphere
      const gros = l.filter((e) => !e.role && (e.hauteur ?? 0) >= 3 && Math.max(e.largeur ?? 0, e.profondeur ?? 0, 2 * (e.rayon ?? 0)) >= 2)
      q.push({ c: s.center, r: s.radius, n: f.index.count / 3, simple: gros.length * 10, i, j }); f.dispose()
    }
    temps.sort((a, b) => a - b)
    const tout = q.reduce((s, x) => s + x.n, 0)
    out.push(`ville : ${(L * N / 1000).toFixed(1)} km sur ${(H * N / 1000).toFixed(1)}, ${g.length} éléments, ${q.length} quartiers de ${cote} m, ${Math.round(tout / 1000)} milliers de triangles ; préparer un quartier : ${temps[temps.length >> 1].toFixed(2)} ms, le pire ${temps.at(-1).toFixed(2)}`)
    const F = {}; for (const [nom, y, pente] of [['dans la rue', 2.5, -0.02], ['sur un toit', 22, -0.12], ['très haut', 60, -0.35]]) {
      let n = 0, v = 0, s = 0, pire = 0, pv = 0, pireS = 0
      for (let a = 0; a < 40; a++) {
        const cam = new Cam(62, 16 / 9, 0.12, 700); cam.position.set(X + L * N * (0.3 + 0.4 * ((a * 0.618) % 1)), y, Z + H * N * (0.3 + 0.4 * ((a * 0.414) % 1))); const c = a * 2.399; cam.lookAt(cam.position.x + Math.sin(c), y + pente, cam.position.z + Math.cos(c)); cam.updateMatrixWorld(true)
        const m = new M4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).elements
        const plans = [[3, 0, 1], [3, 0, -1], [3, 1, 1], [3, 1, -1], [3, 2, 1], [3, 2, -1]].map(([w, r, sg]) => { const u = [0, 1, 2, 3].map((k) => m[k * 4 + w] + sg * m[k * 4 + r]); const l = Math.hypot(u[0], u[1], u[2]); return u.map((x) => x / l) })
        let t = 0, d = 0, simple = 0
        for (const { c, r, n: nb, simple: si } of q) if (plans.every(([A, B, C, D]) => A * c.x + B * c.y + C * c.z + D > -r)) { t += nb; d++; simple += Math.hypot(c.x - cam.position.x, c.z - cam.position.z) > 160 ? si : nb }
        n += t / 40; v += d / 40; s += simple / 40; pire = Math.max(pire, t); pv = Math.max(pv, d); pireS = Math.max(pireS, simple)
      }
      out.push(`${nom} : ${Math.round(n / 1000)} milliers de triangles en moyenne (pire ${Math.round(pire / 1000)}), ${Math.round(v)} quartiers (pire ${pv}) ; avec des silhouettes au-delà de 160 m : ${Math.round(s / 1000)} (pire ${Math.round(pireS / 1000)})`)
    }
    // Ce que le premier cherche pour son fouet, dans la salle puis dans la grande ville.
    for (const [nom, l] of [['salle', E], ['ville', g]]) {
      const jeu = { prises: new Prises(l), terrain: new Terrain(l) }; const src = chercherUnBord.toString().slice(0, 160)
      out.push(nom + ' : ' + jeu.prises.aretes.length + ' bords ; ' + src.replace(/\s+/g, ' '))
    }
    return out.join('\n')
  }))
  await b.close()
})()
