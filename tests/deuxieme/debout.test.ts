/** Sa forme de base neutre, et la façon dont elle se redresse après une chute. */
import { describe, expect, it } from 'vitest'
import { filmer, plusSec, type ImageFilmee } from './filmer'

const DROITE = 0, HANCHE = 1
/** Elle tombe de cette hauteur, puis attend. */
const tomber = (haut: number, ips: number, duree: number, debout = DROITE, releve = 100) => filmer(duree, ({ jeu: { corps, pouvoirs } }, t) => { if (t === 0) { corps.y = haut; corps.auSol = false; pouvoirs.reglages.chute.seule = 99 } }, { ips, regler: (_, { reglages }) => Object.assign(reglages.perso, { debout, releve }) })
const touche = (images: readonly ImageFilmee[]) => images.findIndex(({ auSol }, i) => i > 3 && auSol)
/** Le temps entre le sol et le moment où elle est redressée pour de bon, à 3 cm près. */
function seRedresse(images: readonly ImageFilmee[]): number {
  const sol = touche(images)
  const fin = images.at(-1)!.elle.bassin.y
  return images.filter(({ elle }) => elle.bassin.y < fin - 0.03).at(-1)!.t - images[sol]!.t
}

describe.each([60, 144])('à %i images par seconde', (ips) => {
  it('plus elle tombe de haut, plus elle met de temps à se redresser', () => {
    const [petite, moyenne, grande] = [1, 3, 25].map((haut) => seRedresse(tomber(haut, ips, 4)))
    if (process.env.MESURES) console.info('releve', ips, petite!.toFixed(2), moyenne!.toFixed(2), grande!.toFixed(2))
    expect(petite!).toBeLessThan(0.4)
    expect(moyenne!).toBeGreaterThan(petite!)
    expect(grande!).toBeGreaterThan(0.6)
    expect(grande!).toBeLessThan(1.1)
    expect(seRedresse(tomber(25, ips, 4, DROITE, 0))).toBeLessThan(0.45)
  })

  it('debout, ses bras pendent des deux côtés, puis elle pose la main sur la hanche', () => {
    const images = tomber(3, ips, 9)
    const a = (t: number) => images.find((une) => une.t >= t)!.elle
    const droite = a(3)
    expect(Math.abs(droite.mainG.y - droite.mainD.y)).toBeLessThan(0.06)
    expect(droite.mainG.y).toBeLessThan(droite.avantbrasG.y - 0.12)
    const milieu = (droite.piedG.x + droite.piedD.x) / 2
    expect(Math.abs(droite.bassin.x - milieu)).toBeLessThan(0.04)
    const posee = a(8)
    expect(posee.mainG.y).toBeGreaterThan(droite.mainG.y + 0.08)
  })

  it('ses pieds ne glissent pas quand elle passe de l’une à l’autre', () => {
    const images = tomber(3, ips, 9).filter(({ t }) => t > 2)
    for (const pied of ['piedG', 'piedD'] as const) for (const { elle } of images) expect(Math.hypot(elle[pied].x - images[0]!.elle[pied].x, elle[pied].z - images[0]!.elle[pied].z)).toBeLessThan(0.03)
  })

  it.each([['tombe de haut', 25, 0, 4], ['s’arrête', 0, 1, 1]] as const)('rien ne claque quand elle %s', (_, haut, force, fin) => {
    const jouer = (debout: number) => filmer(haut ? fin : 3, ({ jeu, jeu: { corps } }, t) => {
      if (haut && t === 0) { corps.y = haut; corps.auSol = false }
      jeu.diriger(0, !haut && t < fin ? force : 0)
    }, { ips, regler: (__, { reglages }) => Object.assign(reglages.perso, { debout }) })
    const [neuf, avant] = [jouer(DROITE), jouer(HANCHE)].map((images) => (plusSec(images, haut ? images[touche(images)]!.t + 0.1 : 1).cm * ips) / 60)
    expect(neuf!).toBeLessThan(Math.max(6, avant! * 1.15))
  })
})
