/** Son vol lâché, c'est le joueur qui règle sa chute : à plat sans rien demander, en piqué s'il regarde en bas, redressée s'il lève les yeux, retenue par ses paumes s'il tire en arrière. */
import { describe, expect, it } from 'vitest'
import { filmer, plusSec } from './filmer'

interface Ordre { pousse: number; hausse: number }
/** Elle vole en montant, lâche à 1,2 s, puis suit ces ordres. */
function tomber(ips: number, ordre: (t: number) => Ordre, duree = 9, depart = 15) {
  const suivi: { t: number; y: number; vy: number; vz: number; auSol: boolean; coups: number }[] = []
  let coups = 0
  const images = filmer(duree, ({ jeu }, t) => {
    const { corps } = jeu
    if (t === 0) { corps.y = depart; corps.auSol = false }
    const { pousse, hausse } = t < 1.2 ? { pousse: 1, hausse: 0.6 } : ordre(t)
    jeu.diriger(0, pousse)
    jeu.regarder(0, hausse)
    jeu.garder('charge', t > 0.1 && t < 1.2)
    if (jeu.pouvoirs.chuteLibre.freine > 0) coups++
    suivi.push({ t, y: corps.y, vy: corps.vy, vz: corps.vz, auSol: corps.auSol, coups })
  }, { ips })
  const sol = suivi.findIndex((x) => x.t > 1.2 && x.auSol)
  const sommet = suivi.reduce((haut, x, i) => (x.t > 1.2 && x.y > suivi[haut]!.y ? i : haut), 0)
  return { suivi, images, sol: sol < 0 ? suivi.length - 1 : sol, sommet }
}
const bas = (s: ReturnType<typeof tomber>, de: number, a: number) => s.images.filter((x, i) => x.t >= de && x.t < a && i < s.sol).map(({ elle }) => elle.tete.y - elle.bassin.y)

describe.each([60, 144])('à %i images par seconde', (ips) => {
  const a = (t: number) => Math.round(t * ips)
  it('sans rien demander, elle tombe à plat et moins vite, jamais la tête en bas', () => {
    const s = tomber(ips, () => ({ pousse: 1, hausse: 0 }))
    const t = s.suivi[s.sommet]!.t
    expect(Math.min(...s.suivi.slice(s.sommet, s.sol).map((x) => x.vy))).toBeGreaterThan(-16)
    expect(s.suivi[s.sol]!.t - t).toBeGreaterThan(3)
    // Son salto fini.
    expect(Math.min(...bas(s, t + 1.1, 99))).toBeGreaterThan(-0.12)
    expect((plusSec(s.images, t, s.suivi[s.sol]!.t).cm * ips) / 60).toBeLessThan(34)
  })
  it('le regard baissé, elle pique ; le regard levé, elle se redresse et file plus vite vers l’avant', () => {
    const s = tomber(ips, (t) => ({ pousse: 1, hausse: t < 3 ? 0 : t < 4.3 ? -0.7 : 0.4 }), 9, 45)
    const [avant, apres] = [s.suivi[a(4.25)]!, s.suivi[a(5)]!]
    expect(avant.vy).toBeLessThan(-22)
    expect(Math.max(...bas(s, 4, 4.3))).toBeLessThan(-0.15)
    expect(apres.vy).toBeGreaterThan(-17)
    expect(apres.vz).toBeGreaterThan(avant.vz + 4)
    expect((plusSec(s.images, 2.8, 5.2).cm * ips) / 60).toBeLessThan(34)
  })
  it('en tirant en arrière, ses paumes la retiennent un temps, sans la retourner', () => {
    const s = tomber(ips, (t) => ({ pousse: t < 3.2 ? 1 : -1, hausse: 0 }), 9, 45)
    expect(s.suivi[a(4.2)]!.vy).toBeGreaterThan(-9)
    expect(s.suivi[a(4.2)]!.vz).toBeGreaterThan(0)
    expect(s.suivi[a(4.2)]!.vz).toBeLessThan(4)
    // Ce n'est pas un vol : ses mains s'épuisent.
    expect(s.suivi[a(5.8)]!.vy).toBeLessThan(-12)
    expect(s.suivi.at(-1)!.coups).toBeGreaterThan(0)
  })
})

describe.each([60, 144])('tombée d’un toit, à %i images par seconde', (ips) => {
  const tomber = (y: number, duree: number) => filmer(duree, ({ jeu, jeu: { corps } }, t) => {
    if (t === 0) { corps.y = y; corps.auSol = false }
    jeu.diriger(0, 0)
  }, { ips })
  const penche = ({ elle }: ReturnType<typeof tomber>[number]) => (Math.atan2(Math.hypot(elle.tete.x - elle.bassin.x, elle.tete.z - elle.bassin.z), elle.tete.y - elle.bassin.y) * 180) / Math.PI

  it('de très haut, elle se penche à plat toute seule, puis un petit coup de ses paumes la pose debout', () => {
    const images = tomber(45, 5)
    const sol = images.findIndex(({ auSol, t }) => auSol && t > 0.5)
    expect(sol).toBeGreaterThan(0)
    const tSol = images[sol]!.t
    expect(penche(images.find(({ t }) => t > 0.5)!)).toBeLessThan(40)
    expect(Math.max(...images.filter(({ t }) => t > 1.4 && t < tSol - 0.6).map(penche))).toBeGreaterThan(50)
    // Elle reste à plat jusque près du sol, et arrive sur ses pieds.
    const debout = images.slice(0, sol).filter((image) => penche(image) > 45).at(-1)!
    expect(tSol - debout.t).toBeLessThan(0.55)
    expect(penche(images[sol]!)).toBeLessThan(30)
  })

  it('d’un petit toit, elle tombe debout comme avant', () => {
    const images = tomber(8, 2)
    expect(Math.max(...images.filter(({ auSol }) => !auSol).map(penche))).toBeLessThan(45)
  })
})
