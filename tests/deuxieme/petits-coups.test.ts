/** De petits coups de vol à la suite : elle ne se fige pas dans une pose, et son buste ne fait pas le balancier. */
import { describe, expect, it } from 'vitest'
import { filmer, plusSec, type ImageFilmee } from './filmer'

const DEBUT = 0.4
/** Elle tombe de haut, et presse R2 `dure` secondes toutes les `tous` secondes. */
const taper = (ips: number, tous: number, dure: number, force = 1, coups = 100) => filmer(3.4, ({ jeu }, t) => {
  if (t === 0) { jeu.corps.y = 90; jeu.corps.auSol = false }
  jeu.diriger(0, force)
  jeu.garder('charge', t >= DEBUT && (t - DEBUT) % tous < dure)
}, { ips, regler: (_, { reglages }) => Object.assign(reglages.perso, { coups }) }).filter(({ t }) => t > DEBUT + 0.35)
/** L'inclinaison du buste vers l'avant, en degrés. */
const buste = ({ elle }: ImageFilmee) => (Math.atan2(elle.tete.z - elle.bassin.z, elle.tete.y - elle.bassin.y) * 180) / Math.PI
/** Le plus grand aller et retour : il part d'un côté, puis revient d'autant. */
function balance(valeurs: number[]): number {
  let pire = 0
  for (let i = 0, haut = -Infinity; i < valeurs.length; i++) {
    haut = Math.max(haut, valeurs[i]!)
    pire = Math.max(pire, haut - valeurs[i]!)
  }
  return pire
}
const etendue = (valeurs: number[]) => Math.max(...valeurs) - Math.min(...valeurs)

describe.each([60, 144])('à %i images par seconde', (ips) => {
  it.each([['très vite', 0.16, 0.08, 1], ['au rythme d’avant', 0.3, 0.1, 1], ['plus lentement', 0.45, 0.12, 1], ['sur place', 0.3, 0.1, 0]] as const)('en tapant %s, ses jambes et ses bras vivent, son buste ne balance pas', (_, tous, dure, force) => {
    const images = taper(ips, tous, dure, force)
    const ecart = images.map(({ elle }) => elle.piedG.z - elle.piedD.z)
    // Penchée, ses bras vont autant de haut en bas que d'avant en arrière.
    const mesures = { pieds: etendue(ecart), mains: Math.hypot(...(['y', 'z'] as const).map((axe) => etendue(images.map(({ elle }) => elle.mainG[axe] - elle.torse[axe])))), buste: balance(images.map(buste)), sec: (plusSec(images, DEBUT + 0.4).cm * ips) / 60 }
    expect(mesures.pieds).toBeGreaterThan(0.25)
    expect(mesures.mains).toBeGreaterThan(0.1)
    expect(mesures.buste).toBeLessThan(8)
    expect(mesures.sec).toBeLessThan(24)
  })
})
