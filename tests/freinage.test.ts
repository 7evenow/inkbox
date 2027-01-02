/** Son freinage : il se joue en entier après un arrêt lancé, pas après la marche, et repartir le coupe. */
import { describe, expect, it, vi } from 'vitest'
import { reglagesDeDepart } from '../src/reglages'
import { CorpsCommun } from '../src/affichage/corps-commun'
import { Moule, mouvementsDeBase } from '../src/affichage/moule'
import { deuxieme } from '../src/persos/deuxieme'
import { GestesDuDeuxieme } from '../src/persos/deuxieme/affichage/gestes'
import { VueDuDeuxieme } from '../src/persos/deuxieme/affichage/vue'

// Ses habits peints sont des images : ici, sans navigateur, on fait comme si elles étaient lues.
vi.stubGlobal('self', globalThis)
vi.stubGlobal('createImageBitmap', async () => ({ width: 1, height: 1, close() {} }))
const moule = await Moule.entier(deuxieme.apparence, await mouvementsDeBase())
const DT = 1 / 60

/** Elle file à `vitesse`, puis le joueur lâche. `ensuite` change ce que fait le jeu, image par image. */
function arret(vitesse: number, ensuite: (vue: VueDuDeuxieme, t: number) => void = () => {}) {
  const gestes = new GestesDuDeuxieme(new CorpsCommun(moule))
  const vue = new VueDuDeuxieme()
  const reglages = reglagesDeDepart()
  const piste = () => (gestes as unknown as { piste(nom: string): { part: { valeur: number }; place: number } }).piste('Freinage')
  vue.vz = vue.vitesse = vitesse
  vue.force = 1
  for (let i = 0; i < 60; i++) gestes.avancer(vue, reglages, DT)
  vue.force = 0
  const images: { t: number; part: number; place: number }[] = []
  for (let i = 0; i < 90; i++) {
    const t = i * DT
    vue.vz = vue.vitesse = Math.max(0, vitesse - reglages.course.freinage * t)
    ensuite(vue, t)
    gestes.avancer(vue, reglages, DT)
    images.push({ t, part: piste().part.valeur, place: piste().place })
  }
  return (t: number) => images[Math.round(t / DT)]!
}

describe('son freinage', () => {
  it('se joue en entier après un arrêt lancé : le blocage et la remontée se voient, debout sur place', () => {
    const a = arret(12)
    expect(a(0.45).part).toBeGreaterThan(0.9)
    expect(a(0.45).place).toBeCloseTo(0.45, 1)
    expect(a(0.75).part).toBeGreaterThan(0.9)
    expect(a(1.4).part).toBeLessThan(0.05)
  })

  it('ne se joue pas après la marche, à peine depuis un petit trot, et à moitié depuis sa croisière', () => {
    expect(arret(1.7)(0.3).part).toBeLessThan(0.01)
    expect(arret(4.3)(0.3).part).toBeLessThan(0.2)
    const croisiere = arret(6)(0.3).part
    expect(croisiere).toBeGreaterThan(0.25)
    expect(croisiere).toBeLessThan(0.55)
  })

  it('repartir pendant la remontée le coupe', () => {
    const a = arret(12, (vue, t) => {
      if (t < 0.65) return
      vue.force = 1
      vue.vz = vue.vitesse = 5
    })
    expect(a(0.6).part).toBeGreaterThan(0.9)
    expect(a(1.1).part).toBeLessThan(0.05)
  })

  it('sauter pendant le blocage ou la remontée le coupe tout de suite', () => {
    for (const quand of [0.45, 0.65]) {
      const a = arret(12, (vue, t) => {
        if (t < quand) return
        vue.auSol = false
        vue.vy = 5
      })
      expect(a(quand - 0.05).part).toBeGreaterThan(0.9)
      expect(a(quand + 0.25).part).toBeLessThan(0.1)
    }
  })
})
