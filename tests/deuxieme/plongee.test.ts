/** Elle tombe la tête la première : ses deux bras restent derrière elle, aucun ne ressort, et l'air la fait vivre. */
import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { filmer, plusSec, type ImageFilmee, type Suivi } from './filmer'

const tomber = (ips: number, plongee: number) => filmer(6.1, ({ jeu, jeu: { corps } }, t) => {
  if (t === 0) { corps.y = 60; corps.auSol = false }
  jeu.diriger(0, 1)
  jeu.regarder(0, t < 0.8 ? 0 : t < 1.6 ? 0.6 : -0.7)
  if (t >= 0.2 && t < 0.2 + 1 / ips) jeu.presser('charge')
  jeu.garder('charge', t >= 0.2 && t < 1.5)
}, { ips, regler: (_, { reglages }) => Object.assign(reglages.perso, { plongee }) }).filter(({ t }) => t > 4)
/** Où est cet os, vu de son buste : à sa gauche, vers sa tête, devant elle. En mètres. */
function vu({ elle }: ImageFilmee, nom: Suivi): THREE.Vector3 {
  const haut = elle.tete!.clone().sub(elle.bassin!).normalize()
  // Elle va droit devant, vers +Z : sa gauche est +X.
  const gauche = new THREE.Vector3(1, 0, 0)
  gauche.addScaledVector(haut, -gauche.dot(haut)).normalize()
  const la = elle[nom]!.clone().sub(elle.torse!)
  return new THREE.Vector3(la.dot(gauche), la.dot(haut), la.dot(new THREE.Vector3().crossVectors(gauche, haut)))
}
/** La place que prend cet os autour de son buste, d'un bout à l'autre, en mètres. */
const bouge = (images: ImageFilmee[], nom: Suivi) => new THREE.Box3().setFromPoints(images.map((i) => vu(i, nom))).getSize(new THREE.Vector3()).length()

describe.each([60, 144])('à %i images par seconde', (ips) => {
  it('ses mains restent de chaque côté, vers ses hanches, jamais devant elle, et tout son corps vit', () => {
    const [images, figee] = [tomber(ips, 100), tomber(ips, 0)]
    expect(images.every(({ elle }) => elle.tete!.y < elle.bassin!.y)).toBe(true)
    const [g, d] = (['mainG', 'mainD'] as const).map((nom) => images.map((i) => vu(i, nom))) as [THREE.Vector3[], THREE.Vector3[]]
    const m = {
      dehors: [Math.min(...g.map(({ x }) => x)), Math.min(...d.map(({ x }) => -x))], haut: Math.max(...[...g, ...d].map(({ y }) => y)), devant: Math.max(...[...g, ...d].map(({ z }) => z)),
      bouge: (['mainG', 'mainD', 'avantbrasG', 'avantbrasD', 'piedG', 'piedD'] as const).map((nom) => bouge(images, nom)), figee: (['mainG', 'piedG'] as const).map((nom) => bouge(figee, nom)), sec: (plusSec(images, 4).cm * ips) / 60,
    }
    for (const x of m.dehors) expect(x).toBeGreaterThan(0.12)
    expect(m.haut).toBeLessThan(0)
    expect(m.devant).toBeLessThan(0.1)
    for (const de of m.bouge) expect(de).toBeGreaterThan(0.05)
    expect(m.sec).toBeLessThan(20)
  })
})
