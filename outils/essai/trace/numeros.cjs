const { chromium } = require('playwright')
;(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] })
  const lire = async (port) => {
    const p = await b.newPage({ viewport: { width: 320, height: 180 } })
    await p.goto(`http://localhost:${port}/`)
    await p.waitForFunction(() => window.inkbox && !document.querySelector('#jouer').hidden, null, { timeout: 40000, polling: 150 })
    const r = await p.evaluate(() => {
      const P = inkbox.partie
      const de = (pieces, sommets) => pieces.map(({ nom, triangles, motif }) => [nom, sommets.getAttribute('numero').getX(triangles[0]), motif, triangles.length])
      if (P.perso.pieces) return { premier: de(P.perso.pieces, P.perso.sommets ?? P.perso.pleins) }
      const moule = P.perso.presence.outils.moule
      const M = P.mannequins
      const moules = Object.values(M).filter((v) => v?.pieces)
      return { premier: de(moule.pieces, moule.sommets), mannequin: moules[0] ? de(moules[0].pieces, moules[0].sommets) : Object.keys(M) }
    })
    await p.close()
    return r
  }
  const [a, n] = await Promise.all([lire(4210), lire(4200)])
  const vieux = new Map(a.premier.map((p) => [p[0], p]))
  console.log('anciennes pièces', a.premier.length, 'premier', n.premier.length, 'mannequin', Array.isArray(n.mannequin[0]) ? n.mannequin.length : n.mannequin)
  for (const q of ['premier', 'mannequin']) if (Array.isArray(n[q][0])) {
    const d = n[q].filter((p) => vieux.get(p[0])?.[1] !== p[1])
    console.log(q, 'numéros changés', d.length, d.slice(0, 40).map((p) => `${p[0]} ${vieux.get(p[0])?.[1]}→${p[1]}`).join(' | '))
  }
  await b.close()
})()
