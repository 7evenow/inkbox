/** Ses effets calculés se déclenchent selon ses réglages, se voient dès un saut ordinaire, et ne déplacent jamais ce qui frappe. */
import { appendFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { allures, chocDUnSaut } from '../../src/affichage/seuils'
import type { GestesDuDeuxieme } from '../../src/persos/deuxieme/affichage/gestes'
import { reglagesDeDepart, type Reglages } from '../../src/reglages'
import { filmer, type ImageFilmee } from './filmer'
import type { Robot } from './robots'

let IPS = 60
const au = (t: number, a: number) => t >= a - 1e-6 && t - 1 / IPS < a - 1e-6
const dire = (ligne: string) => process.env.MESURES && appendFileSync(process.env.MESURES, `${ligne}\n`)

/** Joue, et rend pour chaque effet le plus fort qu'il ait fait, avec ce que l'aide en aurait écrit. */
function temoigner(duree: number, ordres: (r: Robot, t: number) => void, { regler = () => {}, aide = true, ips = 60 }: { regler?: (r: Reglages) => void; aide?: boolean; ips?: number } = {}) {
  IPS = ips
  let gestes!: GestesDuDeuxieme
  const pires = new Map<string, { part: number; mesure: string }>()
  const lire = () => {
    for (const [nom, temoin] of gestes.temoins.tous) if (temoin.part > (pires.get(nom)?.part ?? 0)) pires.set(nom, temoin)
  }
  const images = filmer(duree, (r, t) => { lire(); ordres(r, t) }, { ips, regler: (g, r) => { gestes = g; g.temoins.actif = aide; regler(r.reglages) } })
  lire()
  return { images, part: (nom: string) => pires.get(nom)?.part ?? 0, mesure: (nom: string) => pires.get(nom)?.mesure ?? '-', pires }
}
const sauter = (r: Robot, t: number) => { if (au(t, 0.3)) { r.jeu.presser('saut'); r.jeu.garder('saut', true) } if (t > 0.35) r.jeu.garder('saut', false) }
const tomber = (haut: number) => (r: Robot, t: number) => { if (t === 0) { r.jeu.corps.y = haut; r.jeu.corps.auSol = false } }
const courir = (pendant: number) => (r: Robot, t: number) => r.jeu.diriger(0, t < pendant ? 1 : 0)

describe('ses effets se déclenchent', () => {
  it.each([60, 144])('un saut ordinaire la fait un peu plier et garde ses bras, un rebord de 3 m les entrouvre, une grande chute joue tout, à %i images par seconde', (ips) => {
    const [saut, rebord, chute] = [temoigner(1.6, sauter, { ips }), temoigner(1.5, tomber(3), { ips }), temoigner(2, tomber(8), { ips })]
    dire(`${ips} saut : genoux ${saut.mesure('Genoux')}, bras ${saut.mesure('Bras ouverts en chute')} ; rebord de 3 m : genoux ${rebord.mesure('Genoux')}, bras ${rebord.mesure('Bras ouverts en chute')} ; chute de 8 m : genoux ${chute.mesure('Genoux')}, bras ${chute.mesure('Bras ouverts en chute')}`)
    expect(saut.part('Genoux')).toBeGreaterThan(0.15)
    expect(saut.part('Genoux')).toBeLessThan(0.45)
    expect(chute.part('Genoux')).toBeGreaterThan(0.9)
    expect(saut.part('Bras ouverts en chute')).toBeLessThan(0.1)
    expect(rebord.part('Bras ouverts en chute')).toBeGreaterThan(0.15)
    expect(chute.part('Bras ouverts en chute')).toBeGreaterThan(0.8)
  })

  it('un saut réglé deux fois plus fort la fait plier pareil : les seuils suivent ses réglages', () => {
    const [ici, fort] = [temoigner(1.6, sauter), temoigner(2.5, sauter, { regler: (r) => { r.saut.impulsion *= 2 } })]
    expect(fort.part('Genoux')).toBeCloseTo(ici.part('Genoux'), 1)
  })

  it('les seuils sont ceux de ses réglages', () => {
    const { saut, course } = reglagesDeDepart()
    expect(chocDUnSaut(saut)).toBeCloseTo(5.55, 1)
    expect([allures(course)(0), allures(course)(1)]).toEqual([6, 9.9])
  })

  it('une course douce freine doucement, une course lancée freine fort, et jamais moins en allant plus vite', () => {
    const freine = (pendant: number) => temoigner(pendant + 1.5, courir(pendant))
    const [bref, doux, lance] = [0.12, 0.17, 2].map(freine)
    const manette = [0.4, 0.6, 0.8].map((f) => temoigner(3.5, (r, t) => r.jeu.diriger(0, t < 2 ? f : 0)))
    dire(`manette à 40, 60, 80 % : ${manette.map((un) => `${un.images[Math.round(1.9 * 60)]!.vitesse.toFixed(1)} m/s ${un.mesure('Freinage')}`).join(', ')}`)
    dire(`freinage : ${[bref, doux, lance].map((un) => un!.mesure('Freinage')).join(', ')}`)
    expect(doux!.part('Freinage')).toBeLessThan(0.55)
    expect(lance!.part('Freinage')).toBeGreaterThan(0.95)
    expect(bref!.part('Freinage')).toBeLessThanOrEqual(doux!.part('Freinage'))
  })

  it('l’aide ne change rien à son corps, et n’écrit rien quand elle est éteinte', () => {
    const [avec, sans] = [temoigner(2, sauter), temoigner(2, sauter, { aide: false })]
    expect(sans.pires.size).toBe(0)
    avec.images.forEach((image, i) => expect(image.elle.mainG.distanceTo(sans.images[i]!.elle.mainG)).toBe(0))
  })
})

describe('pendant un coup', () => {
  const frapper = (touche: 'poings' | 'pieds') => (r: Robot, t: number) => { if (touche === 'pieds') r.jeu.pouvoirs.reglages.combat.boxe = 0; for (const a of [0.3, 0.7, 1.1, 1.5]) if (au(t, a)) r.jeu.presser(touche) }
  const ecart = (a: readonly ImageFilmee[], b: readonly ImageFilmee[], os: 'mainG' | 'mainD' | 'pointeG' | 'pointeD', de: number, a_: number, pendant = '') => Math.max(...a.map((image, i) => image.t > de && image.t < a_ && (pendant === '' || Number(image.montre.split(`${pendant} 1.00@`)[1]?.slice(0, 4) ?? 0) > 0.35) ? image.elle[os].distanceTo(b[i]!.elle[os]) * 100 : 0))
  const DE_BOXE = [['mainD', 'Boxe direct'], ['pointeD', 'Boxe tibia bas'], ['mainG', 'Boxe coude'], ['pointeG', 'Boxe genou'], ['mainD', 'Boxe uppercut'], ['pointeD', 'Boxe tibia haut'], ['mainG', 'Boxe gros poing'], ['pointeG', 'Boxe pied retourne']] as const
  const regler = (vivant: number) => (r: Reglages) => Object.assign(r.perso, { vivant, regard: vivant })

  it.each([['poings', ['mainG', 'mainD']], ['pieds', ['pointeG', 'pointeD']]] as const)('avec les %s, ce qui frappe passe exactement où son geste l’envoie, même au plus fort', (touche, membres) => {
    const [avec, sans] = [temoigner(2, frapper(touche), { regler: regler(200) }), temoigner(2, frapper(touche), { regler: regler(0) })]
    // Le nouveau combo mêle poings et pieds : à chaque coup, seul compte le membre qui frappe, dès qu'il touche.
    const loins = touche === 'poings' ? DE_BOXE.map(([os, nom]) => ecart(avec.images, sans.images, os, 0.3, 1.95, nom)) : membres.map((os) => ecart(avec.images, sans.images, os, 0.45, 1.75))
    dire(`${touche} : ce qui frappe bouge de ${loins.map((cm) => cm.toFixed(2)).join(' / ')} cm, corps vivant ${avec.mesure('Corps vivant au combat')}`)
    for (const cm of loins) expect(cm).toBeLessThan(0.5)
    expect(avec.part('Corps vivant au combat')).toBeCloseTo(0.3)
  })
})
