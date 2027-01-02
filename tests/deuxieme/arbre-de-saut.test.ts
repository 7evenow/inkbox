/** L'arbre de ses sauts : peu d'animations, et le jeu assemble. */
import * as THREE from 'three'
import { describe, expect, it, vi } from 'vitest'
import { Calque } from '../../src/affichage/animations'
import { CorpsCommun } from '../../src/affichage/corps-commun'
import { Moule, mouvementsDeBase } from '../../src/affichage/moule'
import { deuxieme } from '../../src/persos/deuxieme'
import { GestesDuDeuxieme } from '../../src/persos/deuxieme/affichage/gestes'
import { VueDuDeuxieme } from '../../src/persos/deuxieme/affichage/vue'
import type { Evenement } from '../../src/persos/deuxieme/simulation/evenements'
import { reglagesDeDepart } from '../../src/reglages'

// Ses habits peints sont des images : ici, sans navigateur, on fait comme si elles étaient lues.
vi.stubGlobal('self', globalThis)
vi.stubGlobal('createImageBitmap', async () => ({ width: 1, height: 1, close() {} }))
const moule = await Moule.entier(deuxieme.apparence, await mouvementsDeBase())
const DT = 1 / 60
const JAMBES = ['bassin', 'cuisseG', 'cuisseD', 'molletG', 'molletD', 'piedG', 'piedD']
const BRAS = ['brasG', 'brasD', 'avantbrasG', 'avantbrasD']

type Pose = Map<string, THREE.Quaternion>
const ecart = (a: Pose, b: Pose, os: readonly string[]): number => Math.max(...os.map((nom) => THREE.MathUtils.radToDeg(a.get(nom)!.angleTo(b.get(nom)!))))

function acteur() {
  const corps = new CorpsCommun(moule)
  const gestes = new GestesDuDeuxieme(corps)
  const vue = new VueDuDeuxieme()
  const reglages = reglagesDeDepart()
  const pose = (): Pose => new Map(moule.squelette.bones.map(({ name }) => [name, corps.os(name).quaternion.clone()]))
  const pas = (images = 1) => { for (let i = 0; i < images; i++) gestes.avancer(vue, reglages, DT) }
  const courir = (vitesse: number, force = 1) => { vue.vz = vue.vitesse = vitesse; vue.force = force }
  const reagir = (evenement: object) => gestes.reagir(evenement as Evenement, vue)
  /** Ce que montre l'arbre, au geste près. */
  const montre = () => (gestes as unknown as { sautMontre: string | null }).sautMontre
  /** Un saut entier : `impulsion` et `gravite` font sa hauteur. Renvoie ses gestes, et la pose de chaque image. */
  const sauter = (impulsion: number, gravite: number, genre = 'simple') => {
    const [vus, poses]: [string[], Pose[]] = [[], []]
    Object.assign(vue, { auSol: false, mouvement: 'saut', vy: impulsion, arme: 0 })
    reagir({ nom: 'saut', genre, bonds: 0 })
    for (let y = 0; y >= 0; y += vue.vy * DT) {
      vue.vy -= gravite * DT
      if (vue.vy < 0) vue.mouvement = 'chute'
      vue.avantLeSol = vue.vy < 0 ? y / -vue.vy : Infinity
      vue.retombeDans = 1
      pas()
      if (montre() !== vus.at(-1)) vus.push(montre()!)
      poses.push(pose())
    }
    const choc = -vue.vy
    Object.assign(vue, { auSol: true, mouvement: 'course', vy: 0, avantLeSol: Infinity, retombeDans: 0 })
    reagir({ nom: 'reception', choc, amortie: false, aSaFacon: false })
    pas()
    vus.push(montre()!)
    return { vus, poses }
  }
  return { corps, gestes, vue, pose, pas, courir, reagir, montre, sauter }
}

describe('un calque', () => {
  it('dose chaque os, et ne touche pas les autres', () => {
    const corps = new CorpsCommun(moule)
    const lire = () => new Map(['brasG', 'torse', 'cuisseG'].map((nom) => [nom, corps.os(nom).quaternion.clone()]))
    const avant = lire()
    const poids: Record<string, number> = { brasG: 1, torse: 0.5 }
    const calque = new Calque(corps, 'Charge place tenue', (os) => poids[os] ?? 0)
    calque.poser(0.5, 0)
    expect(ecart(avant, lire(), ['brasG', 'torse', 'cuisseG'])).toBeLessThan(0.01)
    calque.poser(0.5, 1)
    const moitie = lire()
    const entier = new CorpsCommun(moule)
    new Calque(entier, 'Charge place tenue', () => true).poser(0.5, 1)
    const plein = new Map(['brasG', 'torse'].map((nom) => [nom, entier.os(nom).quaternion.clone()]))
    expect(ecart(moitie, plein, ['brasG'])).toBeLessThan(0.1)
    expect(ecart(moitie, avant, ['torse'])).toBeCloseTo(ecart(plein, avant, ['torse']) / 2, 0)
    expect(ecart(moitie, avant, ['cuisseG'])).toBeLessThan(0.01)
  })
})

describe('charger en courant', () => {
  it('ne change rien à ses jambes, et prend ses bras', () => {
    const [temoin, elle] = [acteur(), acteur()]
    for (const un of [temoin, elle]) { un.courir(8.8); un.pas(60) }
    for (let i = 0; i < 90; i++) {
      elle.vue.arme = Math.min(1, i / 40)
      for (const un of [temoin, elle]) un.pas()
      expect(ecart(temoin.pose(), elle.pose(), JAMBES)).toBeLessThan(0.01)
    }
    expect(ecart(temoin.pose(), elle.pose(), BRAS)).toBeGreaterThan(20)
  })

  it('arrêtée, elle tient sur ses deux pieds : ses jambes ne courent plus', () => {
    const elle = acteur()
    elle.courir(8.8)
    elle.pas(30)
    elle.vue.arme = 1
    elle.pas(30)
    elle.courir(0, 0)
    elle.vue.mouvement = 'accroupi'
    elle.pas(40)
    const posee = elle.pose()
    for (let i = 0; i < 60; i++) {
      elle.pas()
      expect(ecart(posee, elle.pose(), JAMBES)).toBeLessThan(6)
    }
  })
})

describe('ses sauts', () => {
  it('enchaînés en courant, changent de jambe à chaque fois', () => {
    const elle = acteur()
    elle.courir(8.8)
    elle.pas(60)
    const departs = [0, 3, 9, 16, 17, 19].map((attente) => {
      elle.pas(attente)
      return elle.sauter(9.3, 27).vus[0]!.endsWith('(miroir)')
    })
    for (let i = 1; i < departs.length; i++) expect(departs[i], `saut ${i + 1}`).toBe(!departs[i - 1])
  })

  it('sa réception vient de son élan à l’arrivée, pas de son départ', () => {
    const elle = acteur()
    elle.courir(0, 0)
    elle.pas(30)
    expect(elle.sauter(9.3, 27).vus.at(-1)).toBe('Saut guide reception')
    elle.pas(60)
    elle.courir(8.8)
    elle.pas(60)
    expect(elle.sauter(9.3, 27).vus.at(-1)).toMatch(/^Saut guide course reception/)
  })

  it('courts ou très hauts, ses bras et ses jambes ne se figent jamais', () => {
    for (const [impulsion, gravite, genre] of [[9.3, 27, 'simple'], [26, 27, 'super'], [20, 12, 'super']] as const) {
      const elle = acteur()
      elle.courir(8.8)
      elle.pas(60)
      const { poses } = elle.sauter(impulsion, gravite, genre)
      for (let i = 6; i < poses.length; i += 6) expect(ecart(poses[i - 6]!, poses[i]!, [...BRAS, ...JAMBES]), `image ${i}`).toBeGreaterThan(0.8)
    }
  })

  it('dans une vraie chute, un bras se lève et l’autre descend, jamais les deux en V', () => {
    const mains = (vy: number) => {
      const elle = acteur()
      Object.assign(elle.vue, { auSol: false, mouvement: 'chute', vy, retombeDans: 3 })
      elle.pas(90)
      elle.corps.place.updateMatrixWorld(true)
      const [g, d] = ['mainG', 'mainD'].map((nom) => elle.corps.os(nom).getWorldPosition(new THREE.Vector3())) as [THREE.Vector3, THREE.Vector3]
      return { ecart: Math.abs(g.y - d.y), haut: Math.max(g.y, d.y), tete: elle.corps.os('tete').getWorldPosition(new THREE.Vector3()).y }
    }
    const [saut, chute] = [mains(-5), mains(-20)]
    expect(chute.ecart).toBeGreaterThan(0.15)
    for (const { haut, tete } of [saut, chute]) expect(haut).toBeLessThan(tete + 0.05)
  })

  it('d’une image à l’autre, aucun membre ne saute : ni au départ, ni en l’air, ni au sol', () => {
    const elle = acteur()
    elle.courir(8.8)
    elle.pas(60)
    let avant = elle.pose()
    let pire = 0
    const reglage = elle.gestes.avancer.bind(elle.gestes)
    elle.gestes.avancer = (...tout) => {
      reglage(...tout)
      const ici = elle.pose()
      pire = Math.max(pire, ecart(avant, ici, [...BRAS, ...JAMBES]))
      avant = ici
    }
    for (const attente of [0, 4, 30, 12]) { elle.pas(attente); elle.sauter(9.3, 27) }
    elle.pas(40)
    expect(pire).toBeLessThan(45)
  })
})
