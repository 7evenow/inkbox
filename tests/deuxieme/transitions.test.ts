/**
 * D'un geste à l'autre, rien ne claque : on joue ces enchaînements avec le vrai jeu, et aucun os ne change d'allure d'un coup.
 * MESURES=fichier écrit le détail de chacun, DETAIL='nom/de/a/images par seconde' le montre image par image dans d.txt.
 */
import { appendFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { filmer, plusSec, plusVite, type ImageFilmee } from './filmer'
import type { Robot } from './robots'
type Ordres = (r: Robot, t: number, i: number) => void
/** Là-haut, pour voler. */
const monter = (r: Robot, i: number, y = 45) => { if (i === 0) { r.jeu.corps.y = y; r.jeu.corps.auSol = false } }
const voler = (r: Robot, oui: boolean, deja: { va: boolean }) => { if (oui && !deja.va) r.jeu.presser('charge'); deja.va = oui; r.jeu.garder('charge', oui) }
const va = { va: false }
const dir = (r: Robot, deg: number, f = 1) => r.jeu.diriger(Math.sin(deg * Math.PI / 180) * f, Math.cos(deg * Math.PI / 180) * f)
const saut = (r: Robot, t: number, a: number, d = 0.05) => { if (au(t, a)) { r.jeu.presser('saut'); r.jeu.garder('saut', true) } if (t >= a + d) r.jeu.garder('saut', false) }
const dire = (ligne: string) => appendFileSync('d.txt', ligne + '\n')
let PAR_IMAGE = 1 / 60
/** L'image où ce moment arrive, une seule fois. */
const au = (t: number, a: number) => t >= a - 1e-6 && t - PAR_IMAGE < a - 1e-6
export const SCENES: Record<string, [number, Ordres]> = {
  'témoin course': [1.3, (r) => dir(r, 0)],
  'témoin sprint': [4, (r) => dir(r, 0)],
  'marche, arrêt': [3, (r, t) => dir(r, 0, t < 1.5 ? 0.2 : 0)],
  'départ, course, arrêt': [3, (r, t) => dir(r, 0, t < 1 ? 1 : 0)],
  'sprint, arrêt': [5, (r, t) => dir(r, 0, t < 3 ? 1 : 0)],
  'petit coup de course': [2, (r, t) => dir(r, 0, t < 0.2 ? 1 : 0)],
  'arrêt puis repart': [3, (r, t) => dir(r, 0, t < 1.5 || t > 1.9 ? 1 : 0)],
  'demi-tour course': [3, (r, t) => dir(r, t < 1 ? 0 : 180)],
  'demi-tour sprint': [5, (r, t) => dir(r, t < 3 ? 0 : 180)],
  'demi-tours répétés': [3, (r, t) => dir(r, Math.floor(t / 0.5) % 2 ? 0 : 180)],
  'virage 90': [2.5, (r, t) => dir(r, t < 1.2 ? 0 : 90)],
  'zigzag': [3, (r, t) => dir(r, t < 1 ? 0 : Math.floor(t / 0.35) % 2 ? 50 : -50)],
  'demi-tour arrêté': [1.5, (r, t) => dir(r, 180, t < 0.1 ? 0 : 0.2)],
  'paliers': [5, (r, t) => dir(r, 0, [0.2, 0.6, 1, 0.5, 0.2][Math.min(4, Math.floor(t))])],
  'saut sur place': [2.5, (r, t) => { saut(r, t, 0.3) }],
  'saut en course': [3, (r, t) => { dir(r, 0); saut(r, t, 1) }],
  'saut en course haut': [3, (r, t) => { dir(r, 0); saut(r, t, 1.03, 0.3) }],
  'saut en sprint, arrêt': [5, (r, t) => { dir(r, 0, t < 3.4 ? 1 : 0); saut(r, t, 3) }],
  'saut sur place, part': [2.5, (r, t) => { dir(r, 0, t > 0.8 ? 1 : 0); saut(r, t, 0.3) }],
  'super saut': [5, (r, t) => { saut(r, t, 0.3, 1) }],
  'super saut en course': [6, (r, t) => { dir(r, 0); saut(r, t, 1, 1) }],
  'charge de saut puis part': [3, (r, t) => { dir(r, 0, t > 1 ? 1 : 0); saut(r, t, 0.3, 1.6) }],
  'second saut': [3, (r, t) => { dir(r, 0); saut(r, t, 1); if (au(t, 1.3)) r.jeu.presser('saut') }],
  'esquive devant': [3, (r, t) => { dir(r, 0); if (au(t, 1)) r.jeu.presser('glisse') }],
  'esquives en courant': [6, (r, t) => { const n = Math.floor(t / 1.2), s = t % 1.2; dir(r, n && s > 0.96 && s < 1.15 ? [90, -90, 0, 180][(n - 1) % 4]! : 0); if (n && au(s, 1)) r.jeu.presser('glisse') }],
  'esquives en vol': [5.6, (r, t, i) => { monter(r, i, 90); const n = Math.floor(t / 1.1), s = t % 1.1; dir(r, n && s > 0.96 ? [90, -90, 0, 180][(n - 1) % 4]! : 0); r.jeu.regarder(0, 0.1); voler(r, t > 0.2, va); if (n && au(s, 1)) r.jeu.presser('glisse') }],
  'charge Maj': [3.5, (r, t) => { dir(r, 0); r.jeu.garder('charge', t > 1 && t < 2); if (au(t, 1)) r.jeu.presser('charge') }],
  'coup en course': [3, (r, t) => { dir(r, 0); if (au(t, 1)) r.jeu.presser('poings') }],
  'propulsion': [5, (r, t) => { dir(r, 0); if (au(t, 1)) r.jeu.presser('propulsion') }],
  'vol, puis arrêt': [3, (r, t, i) => { monter(r, i); dir(r, 0); r.jeu.regarder(0, 0); voler(r, t > 0.3 && t < 1.6, va) }],
  'vol en virages': [3.4, (r, t, i) => { monter(r, i); const c = t < 1 ? 0 : Math.floor((t - 1) / 0.6) % 2 ? -70 : 70; dir(r, c); r.jeu.regarder((c * Math.PI) / 180, 0); voler(r, t > 0.2, va) }],
  'vol, monte et plonge': [3.2, (r, t, i) => { monter(r, i); dir(r, 0); r.jeu.regarder(0, t < 1 ? 0 : t < 1.8 ? 1 : -1); voler(r, t > 0.2, va) }],
  'reprend son vol en tombant': [2.6, (r, t, i) => { monter(r, i, 60); dir(r, 0); r.jeu.regarder(0, 0); voler(r, t > 0.8, va) }],
  'propulsion en l’air': [2.6, (r, t, i) => { monter(r, i); dir(r, 0); r.jeu.regarder(0, 0.2); if (au(t, 0.5)) r.jeu.presser('propulsion') }],
  'propulsion en arrière': [2.6, (r, t, i) => { monter(r, i); dir(r, t < 0.5 ? 0 : 180); r.jeu.regarder(t < 0.5 ? 0 : Math.PI, 0); if (au(t, 0.5)) r.jeu.presser('propulsion') }],
  'tir en course': [3, (r, t) => { dir(r, 0); if (au(t, 1)) { r.jeu.presser('tir'); r.jeu.garder('tir', true) } if (t > 1.05) r.jeu.garder('tir', false) }],
}
/** Ses appuis : combien le pied posé avance sur le sol, en cm par image. */
export function glisse(f: readonly ImageFilmee[], de = 0, a = Infinity) {
  let s = 0, n = 0, pire = 0
  for (let i = 1; i < f.length; i++) { const [p, q] = [f[i - 1]!, f[i]!]; if (q.t < de || q.t > a || !q.auSol || q.vitesse < 0.3) continue
    for (const o of ['pointeG', 'pointeD'] as const) if (q.ville[o].y < 0.045 && p.ville[o].y < 0.045) { const d = Math.hypot(q.ville[o].x - p.ville[o].x, q.ville[o].z - p.ville[o].z) * 100; s += d; n++; pire = Math.max(pire, d) } }
  return `${(s / Math.max(1, n)).toFixed(1)} moy ${pire.toFixed(1)} max (${n})`
}
/** La plus grande secousse permise, en cm d'une image à l'autre à 60 images par seconde. Sa course en a déjà 16 : ses genoux vont vite. Au-delà de 19, c'est son geste lui-même qui est vif : une explosion, un salto, un coup de poing, ou le tibia bas à l'instant où il claque. */
const PERMIS: Record<string, number> = { 'esquive devant': 30, 'esquives en courant': 32, 'esquives en vol': 32, 'vol, puis arrêt': 27, 'vol, monte et plonge': 32, 'reprend son vol en tombant': 34, 'propulsion en l’air': 30, 'propulsion en arrière': 42, 'super saut': 30, 'super saut en course': 30, 'charge de saut puis part': 30, 'second saut': 45, 'saut en sprint, arrêt': 22, 'coup en course': 82, propulsion: 49, 'tir en course': 40, 'charge Maj': 35, 'saut en course haut': 25, 'demi-tours répétés': 26, 'saut sur place': 22, 'saut sur place, part': 22 }
describe('d’un geste à l’autre, rien ne claque', () => {
  for (const nom of Object.keys(SCENES)) it(nom, () => {
    for (const ips of [60, 144]) {
      PAR_IMAGE = 1 / ips
      const [duree, ordres] = SCENES[nom]!
      const pire = plusSec(filmer(duree, ordres, { ips }), 0.1)
      expect((pire.cm * ips) / 60, `${ips} images/s, ${pire.os} à ${pire.t.toFixed(2)} s : ${pire.montre}`).toBeLessThan(PERMIS[nom] ?? 19)
    }
  })
})
it.runIf(process.env.MESURES)('mesures', () => {
  for (const ips of [60, 144]) for (const [nom, [d, o]] of Object.entries(SCENES)) {
    PAR_IMAGE = 1 / ips
    const f = filmer(d, o, { ips }), v = plusVite(f, 0.1), s = plusSec(f, 0.1), k = ips / 60
    appendFileSync(process.env.MESURES!, `${ips} ${nom.padEnd(26)} vite ${(v.cm * k).toFixed(1)} ${v.os} ${v.t.toFixed(2)} [${v.montre}]\n${' '.repeat(30)} sec ${(s.cm * k).toFixed(1)} ${s.os} ${s.t.toFixed(2)} [${s.montre}]  glisse ${glisse(f, 0.1)}\n`)
  }
}, 120000)
it.runIf(process.env.DETAIL)('détail', () => {
  for (const demande of process.env.DETAIL!.split(';')) {
  const [nom, de, a, ips = '60'] = demande.split('/') as [string, string, string, string?]
  dire(`---- ${demande}`)
  PAR_IMAGE = 1 / +ips
  const f = filmer(SCENES[nom]![0], SCENES[nom]![1], { ips: +ips }), k = +ips / 60
  for (let i = 2; i < f.length; i++) if (f[i]!.t >= +de && f[i]!.t <= +a) {
    const un = f.slice(i - 2, i + 1), v = plusVite(un.slice(1)), s = plusSec(un)
    dire(`${f[i]!.t.toFixed(3)} ${f[i]!.mouvement} v${f[i]!.vitesse.toFixed(1)} cap${(f[i]!.cap * 57.3).toFixed(0)} vite ${(v.cm * k).toFixed(0)} ${v.os} sec ${(s.cm * k).toFixed(0)} ${s.os} tete ${(f[i]!.elle.tete.y * 100).toFixed(1)} ${f[i]!.montre}`)
  }
  }
})
