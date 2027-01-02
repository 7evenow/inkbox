/** Elle lâche son vol et le reprend, une fois ou en tapotant : elle garde sa position de vol, penchée vers l'avant. */
import { expect, it } from 'vitest'
import { filmer } from './filmer'

const CAS: Record<string, (t: number) => boolean> = {
  'vole, lâche un instant, reprend': (t) => t < 1.2 || t > 1.4,
  'vole, lâche plus longtemps, reprend': (t) => t < 1.2 || t > 1.7,
  'vole, puis tapote vite': (t) => t < 1.2 || t % 0.2 < 0.1,
  'vole, puis tapote lentement': (t) => t < 1.2 || t % 0.5 < 0.25,
  'ne fait que tapoter': (t) => t % 0.35 < 0.15,
}
for (const [nom, vole] of Object.entries(CAS)) it(`${nom} : son buste ne se redresse pas`, () => {
  for (const ips of [60, 144]) {
    let volait = false
    const images = filmer(3, (robot, t, i) => {
      if (i === 0) Object.assign(robot.corps, { y: 60, auSol: false })
      robot.jeu.diriger(0, 1)
      robot.jeu.regarder(0, 0)
      const oui = vole(t)
      if (oui && !volait) robot.jeu.presser('charge')
      volait = oui
      robot.jeu.garder('charge', oui)
    }, { ips })
    // De combien il penche, du bassin à la tête, en degrés. En plein vol : 70.
    const penches = images.filter(({ t }) => t > 1).map(({ elle: { tete, bassin } }) => (Math.atan2(tete.z - bassin.z, tete.y - bassin.y) * 180) / Math.PI)
    expect(Math.min(...penches), `${ips} images/s`).toBeGreaterThan(nom.startsWith('ne fait') ? 35 : 42)
  }
})
