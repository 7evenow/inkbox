/** Sa vrille part d'une paume qui explose : son bras part d'abord, ce côté-là monte ensuite, et un petit coup de R2 ne la lance pas. */
import { describe, expect, it } from 'vitest'
import { filmer, plusSec } from './filmer'

interface Dedans { lanceuse: 1 | -1 | null; assiette: { vrille: { angle: number; tourne: boolean } } }
/** Elle tombe vite, puis reprend son vol pendant `tenu` secondes. */
function rattraper(ips: number, tenu: number) {
  let g: Dedans
  const mains: { main: 1 | -1; i: number }[] = [], angles: number[] = []
  const images = filmer(2.2, ({ jeu }, t, i) => {
    if (t === 0) { jeu.corps.y = 90; jeu.corps.auSol = false }
    jeu.diriger(0, 1)
    jeu.garder('charge', t > 0.8 && t < 0.8 + tenu)
    // Ce qu'on lit ici date de l'image d'avant.
    if (g.lanceuse !== null) mains.push({ main: g.lanceuse, i: i - 1 })
    angles.push(g.assiette.vrille.tourne ? g.assiette.vrille.angle : 0)
  }, { ips, regler: (gestes) => { g = gestes as unknown as Dedans } })
  return { mains, angles, images }
}

describe.each([60, 144])('à %i images par seconde', (ips) => {
  it('une seule paume explose, bras écarté, et ce côté monte', () => {
    const { mains, angles, images } = rattraper(ips, 1.3)
    expect(mains).toHaveLength(1)
    const { main, i } = mains[0]!
    const cote = main > 0 ? 'G' : 'D'
    // Rien ne tourne avant l'explosion.
    expect(Math.max(...angles.slice(0, i + 1).map(Math.abs))).toBe(0)
    const { elle } = images[i]!
    expect(Math.abs(elle[`main${cote}`].x - elle.torse.x)).toBeGreaterThan(0.3)
    const apres = images[i + Math.round(0.07 * ips)]!.elle
    expect(apres[`main${cote}`].y - apres.torse.y).toBeGreaterThan(elle[`main${cote}`].y - elle.torse.y + 0.1)
    expect((plusSec(images, 0.5).cm * ips) / 60).toBeLessThan(34)
  })
  it('un petit coup de R2 ne la fait pas tourner', () => {
    const { mains, angles } = rattraper(ips, 0.08)
    expect(mains).toHaveLength(0)
    expect(Math.max(...angles.map(Math.abs))).toBe(0)
  })
})
