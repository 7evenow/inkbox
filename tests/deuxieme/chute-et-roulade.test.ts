/** Elle tombe debout sans se figer, les bras jamais en V ; et pour rouler, ses pieds touchent d'abord, puis ses mains, jamais sa tête. */
import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { filmer, plusSec, type ImageFilmee, type Suivi } from './filmer'

const haut = ({ elle }: ImageFilmee, ...noms: Suivi[]) => Math.min(...noms.map((nom) => elle[nom].y))
const etendue = (images: ImageFilmee[], nom: Suivi) => new THREE.Box3().setFromPoints(images.map(({ elle }) => elle[nom].clone().sub(elle.torse))).getSize(new THREE.Vector3()).length()

describe.each([60, 144])('à %i images par seconde', (ips) => {
  it('en tombant debout, ses mains restent sous ses yeux, jamais à la même hauteur, et tout bouge', () => {
    const images = filmer(2.4, ({ jeu: { corps, pouvoirs } }, t) => {
      // Sans la chute au choix, qui la penche au bout d'un moment.
      if (t === 0) { corps.y = 90; corps.auSol = false; pouvoirs.reglages.chute.seule = 99 }
    }, { ips }).filter(({ t, auSol }) => t > 0.8 && !auSol)
    expect(images.length).toBeGreaterThan(ips)
    const m = {
      mains: Math.max(...images.map(({ elle }) => Math.max(elle.mainG.y, elle.mainD.y) - elle.tete.y)), ecart: Math.max(...images.map(({ elle }) => Math.abs(elle.mainG.y - elle.mainD.y))),
      bouge: (['mainG', 'mainD', 'piedG', 'piedD'] as const).map((nom) => etendue(images, nom)), sec: (plusSec(images, 0.8).cm * ips) / 60,
    }
    expect(m.mains).toBeLessThan(0.05)
    expect(m.ecart).toBeGreaterThan(0.2)
    for (const de of m.bouge) expect(de).toBeGreaterThan(0.08)
    expect(m.sec).toBeLessThan(20)
  })

  it.each([['d’un toit', 5, 2], ['de très haut', 25, 3.2]] as const)('tombée %s en courant, elle roule des pieds aux mains, puis sur l’épaule', (_, y, duree) => {
    const images = filmer(duree, ({ jeu, jeu: { corps } }, t) => {
      if (t === 0) { corps.y += y; corps.auSol = false }
      jeu.diriger(0, 1)
    }, { ips })
    const sol = images.findIndex(({ auSol, t }) => auSol && t > 0.2)
    const roule = images.slice(sol, sol + Math.round(0.62 * ips))
    expect(roule.some(({ mouvement }) => mouvement === 'roulade')).toBe(true)
    // Elle arrive debout, les pieds en bas.
    for (const image of images.slice(sol - Math.round(0.2 * ips), sol + 1)) expect(image.elle.tete.y - image.elle.bassin.y).toBeGreaterThan(0.3)
    const renversee = roule.findIndex(({ elle }) => elle.tete.y < elle.bassin.y)
    const mains = roule.findIndex((image) => haut(image, 'mainG', 'mainD') < 0.14)
    const m = { mains: mains / ips, renversee: renversee / ips, tete: Math.min(...roule.map((i) => haut(i, 'tete'))), sous: Math.min(...roule.map((i) => haut(i, 'mainG', 'mainD', 'piedG', 'piedD', 'pointeG', 'pointeD', 'tete', 'bassin'))), sec: plusSec(images, images[sol]!.t - 0.1, images[sol]!.t + 0.8) }
    expect(renversee).toBeGreaterThan(0)
    expect(mains).toBeGreaterThan(0)
    expect(m.tete).toBeGreaterThan(0.14)
    expect(m.sous).toBeGreaterThan(-0.02)
    // Et elle finit debout, dans sa course.
    const { elle } = roule[roule.length - 1]!
    expect(elle.tete.y - elle.bassin.y).toBeGreaterThan(0.35)
    expect((m.sec.cm * ips) / 60).toBeLessThan(34)
  })
})
