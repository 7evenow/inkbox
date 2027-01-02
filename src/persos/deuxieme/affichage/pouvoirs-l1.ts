import * as THREE from 'three'
import type { Camera } from '../../../affichage/camera'
import type { CorpsCommun } from '../../../affichage/corps-commun'
import type { Loge } from '../../../affichage/loge'
import { materiau, type Uniformes } from '../../../affichage/materiau'
import { borner, hasard, melanger } from '../../../commun/maths'
import type { Terrain } from '../../../simulation/terrain'
import type { PouvoirL1 } from '../simulation/combat/pouvoirs-l1'
import type { Evenement } from '../simulation/evenements'
import type { Detonations } from './detonations'
import { LUMINEUSES } from './etoiles'
import type { Gerbes } from './gerbes'
import ASPIRE_COULEURS from './nuanceurs/aspire.frag.glsl?raw'
import ASPIRE from './nuanceurs/aspire.vert.glsl?raw'
import BRUIT from './nuanceurs/bruit3.glsl?raw'
import COEUR_COULEURS from './nuanceurs/coeur.frag.glsl?raw'
import COEUR from './nuanceurs/coeur.vert.glsl?raw'
import DOME_COULEURS from './nuanceurs/dome.frag.glsl?raw'
import DOME from './nuanceurs/dome.vert.glsl?raw'
import RAYON_COULEURS from './nuanceurs/faisceau.frag.glsl?raw'
import RAYON from './nuanceurs/faisceau.vert.glsl?raw'
import type { Paumes } from './paumes'
import { SolFendu } from './sol-fendu'
import { SANS_TRAIT, Volee } from './volee'
import type { VueDuDeuxieme } from './vue'

type Pouvoir = Extract<Evenement, { nom: 'pouvoir' }>

/** Le coeur de lumière entre ses mains, en mètres : quand ça commence, et quand c'est plein. */
const COEURS: Readonly<Record<PouvoirL1, readonly [number, number]>> = { impact: [0.05, 0.19], canon: [0.07, 0.27], déflagration: [0.08, 0.34] }
/** Ce que ses mains aspirent : un trait tous les tant, en secondes, du début à la fin, et d'où il vient, en mètres. Un sur trois est de la poussière, levée du sol. */
const [UN_TOUS_LES, DE_LOIN] = [[0.009, 0.003], [1, 3.2]] as const
/** Ses cheveux y vont aussi, puis le souffle les rabat : avec cette force. Il retombe à cette vivacité. */
const [ASPIRES, RABATTUS, RETOMBE] = [5, 8, 5]
/** L'étoile qui claque, en mètres. */
const ETOILE: Readonly<Record<PouvoirL1, number>> = { impact: 1.5, canon: 1.7, déflagration: 2.1 }
/** Le dôme : combien de temps il vit, en secondes, et son rayon, en mètres. Un autre, plus clair, le suit de peu et ne va pas si loin. */
const [DOME_VIT, DOME_LARGE, SECOND] = [0.85, 6.5, { retard: 0.07, large: 0.62, vit: 0.5 }] as const
/** Le rayon : sa demi-largeur, en mètres, et le temps qu'il met à s'ouvrir et à se rompre, en secondes. */
const [RAYON_LARGE, S_OUVRE, SE_ROMPT] = [1.05, 0.05, 0.18] as const
const TOUR = Math.PI * 2

/** Une forme qu'on montre ou qu'on cache. */
interface Forme {
  readonly montrer: (oui: boolean) => void
  readonly uniformes: Uniformes
}

/**
 * Ses trois pouvoirs de L1. Ça monte : la lumière, la poussière et ses cheveux tombent dans ses mains. Ça part, et le sol en garde la trace.
 * L'impact chasse l'air en un long couloir, le canon est un rayon qui dure, la déflagration un dôme qui s'ouvre autour d'elle.
 */
export class PouvoirsL1 {
  private readonly uTemps = { value: 0 }
  private readonly coeur: Forme
  private readonly domes: readonly Forme[]
  private readonly rayon: Forme
  private readonly aspires: Volee
  private readonly sol: SolFendu
  private readonly tirage = hasard(131)
  private readonly attente: Pouvoir[] = []
  /** Le temps avant le prochain trait aspiré, et avant la prochaine bouffée du rayon. */
  private avantUn = 0
  private avantUneBouffee = 0
  /** Depuis que le dôme s'est ouvert, et que le rayon est parti, puis s'est rompu, en secondes. */
  private ageDuDome = Infinity
  private ageDuRayon = Infinity
  private rompu = Infinity
  private readonly centre = new THREE.Vector3()
  /** Ce qui retombe encore en scintillant, tout autour : combien de temps. */
  private scintille = 0
  private avantUneEtincelle = 0

  constructor(
    loge: Loge,
    private readonly corps: CorpsCommun,
    private readonly terrain: Terrain,
    private readonly gerbes: Gerbes,
    private readonly detonations: Detonations,
    private readonly paumes: Paumes,
    private readonly luire: (ou: THREE.Vector3, portee: number, force: number, duree: number) => void,
    private readonly allumer: (ou: THREE.Vector3, portee: number, force: number) => void,
  ) {
    const carre = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(12), 3))
    carre.setAttribute('coin', new THREE.Float32BufferAttribute([-1, -1, 1, -1, 1, 1, -1, 1], 2)).setIndex([0, 1, 2, 0, 2, 3])
    const { ordre, ...lumineuses } = LUMINEUSES
    const poser = (forme: THREE.BufferGeometry, sommets: string, couleurs: string[], siens: Uniformes): Forme => {
      const uniformes = { uTemps: this.uTemps, ...siens }
      const faces = { side: THREE.DoubleSide }
      const changer = loge.ajouter({ aplats: materiau(sommets, couleurs, uniformes, { ...faces, ...lumineuses }), encre: materiau(sommets, SANS_TRAIT, uniformes, faces), ordre })
      let visible = false
      return {
        uniformes,
        montrer: (oui) => {
          if (oui === visible) return
          visible = oui
          // Elle rend sa forme en se cachant : chaque fois, une copie.
          changer(oui ? forme.clone() : null)
        },
      }
    }
    this.coeur = poser(carre, COEUR, [COEUR_COULEURS], { uCoeur: { value: new THREE.Vector4() }, uPlein: { value: 0 } })
    const bulle = new THREE.SphereGeometry(1, 56, 18, 0, TOUR, 0, Math.PI / 2)
    this.domes = [0, 1].map((dedans) => poser(bulle, DOME, [BRUIT, DOME_COULEURS], { uDome: { value: new THREE.Vector4() }, uVie: { value: new THREE.Vector3(0, 0, dedans) } }))
    this.rayon = poser(tubes(), RAYON, [BRUIT, RAYON_COULEURS], { uOu: { value: new THREE.Vector3() }, uSens: { value: new THREE.Vector3(0, 0, 1) }, uRayon: { value: new THREE.Vector4() } })
    this.aspires = new Volee(loge, carre, { depart: 3, centre: 3, vie: 4, sorte: 1 }, 160, { sommets: [ASPIRE], aplats: [ASPIRE_COULEURS], encre: [SANS_TRAIT] }, {}, {}, LUMINEUSES)
    this.sol = new SolFendu(loge, terrain)
  }

  oublier(): void {
    this.attente.length = 0
    this.ageDuDome = this.ageDuRayon = this.rompu = Infinity
    this.scintille = 0
    this.corps.bourrasque.set(0, 0, 0)
    this.aspires.vider()
    this.sol.vider()
    for (const forme of [this.coeur, this.rayon, ...this.domes]) forme.montrer(false)
  }

  reagir(evenement: Pouvoir, camera: Camera): void {
    if (evenement.moment === 'claque') camera.secouer(0.5)
    if (evenement.moment === 'part') camera.secouer(evenement.lequel === 'déflagration' ? 2.2 : 1.8)
    this.attente.push(evenement)
  }

  /** Une fois sa pose choisie. */
  avancer(vue: VueDuDeuxieme, dt: number): void {
    this.uTemps.value += dt
    this.aspires.avancer(dt)
    this.sol.avancer(dt)
    for (const evenement of this.attente) {
      if (evenement.moment === 'claque') this.claquer(evenement)
      else if (evenement.moment === 'part') this.partir(evenement, vue)
    }
    this.attente.length = 0
    this.monter(vue, dt)
    this.ouvrirLeDome(dt)
    this.tenirLeRayon(vue, dt)
    this.scintiller(dt)
  }

  /** Entre ses mains, ou au creux de celle qui frappe. */
  private entreSesMains(lequel: PouvoirL1, ou: THREE.Vector3): THREE.Vector3 {
    this.paumes.trouver(-1, ou)
    return lequel === 'impact' ? ou : ou.add(this.paumes.trouver(1, AUTRE)).multiplyScalar(0.5)
  }

  /** Ça monte : tout tombe dans ses mains. */
  private monter({ pouvoir, x, y, z }: VueDuDeuxieme, dt: number): void {
    const monte = pouvoir && !pouvoir.claque ? pouvoir.monte : 0
    this.coeur.montrer(monte > 0)
    const { bourrasque } = this.corps
    if (!pouvoir || monte <= 0) {
      bourrasque.multiplyScalar(Math.exp(-RETOMBE * dt))
      if (bourrasque.lengthSq() < 0.01) bourrasque.set(0, 0, 0)
      return
    }
    const { lequel } = pouvoir
    this.entreSesMains(lequel, OU)
    const rayon = melanger(...COEURS[lequel], monte ** 0.7) * (0.94 + 0.06 * Math.sin(this.uTemps.value * 50))
    ;(this.coeur.uniformes.uCoeur!.value as THREE.Vector4).set(OU.x, OU.y, OU.z, rayon)
    this.coeur.uniformes.uPlein!.value = monte
    this.allumer(OU, 5 + 5 * monte, 0.4 + 0.6 * monte)
    LA.set(OU.x - x, 0, OU.z - z)
    if (LA.lengthSq() > 1e-4) bourrasque.lerp(LA.normalize().multiplyScalar(ASPIRES), 1 - Math.exp(-14 * dt))
    const sol = this.terrain.sol(x, z, 0, y + 0.3)?.hauteur ?? null
    this.avantUn = Math.max(this.avantUn, -0.04) - dt
    while (this.avantUn <= 0) {
      this.avantUn += melanger(...UN_TOUS_LES, monte)
      const poussiere = sol !== null && this.tirage() < 0.36
      const [angle, loin] = [this.tirage() * TOUR, this.entre(...DE_LOIN)]
      if (poussiere) LA.set(OU.x + Math.cos(angle) * loin, sol + 0.05, OU.z + Math.sin(angle) * loin)
      else LA.set(Math.cos(angle), this.entre(-0.35, 1.1), Math.sin(angle)).normalize().multiplyScalar(loin).add(OU)
      const duree = this.entre(0.14, 0.26)
      const { temps } = this.aspires
      this.aspires.naitre(temps + duree, LA.toArray(), OU.toArray(), [temps, duree, poussiere ? this.entre(0.02, 0.045) : this.entre(0.012, 0.03), this.entre(0.5, 1.6)], [poussiere ? 1 : 0])
    }
  }

  /** L'image suspendue : une seule étoile, immense. */
  private claquer({ lequel }: Pouvoir): void {
    const { etoiles } = this.gerbes
    this.entreSesMains(lequel, OU)
    etoiles.naitre(OU, RIEN, ETOILE[lequel], 0.15, { penche: 0, large: 0.85, creux: 0.46 })
    etoiles.naitre(OU, RIEN, ETOILE[lequel] * 0.55, 0.12, { penche: 0.78, large: 0.95, creux: 0.5 })
    etoiles.cercler(OU, HAUT, 1.1, 0.14)
    this.luire(OU, 10, 1, 0.16)
  }

  private partir(evenement: Pouvoir, vue: VueDuDeuxieme): void {
    const { lequel, x, y, z, dx, dy, dz } = evenement
    SENS.set(dx, dy, dz)
    this.entreSesMains(lequel, OU)
    const { bourrasque } = this.corps
    if (lequel === 'déflagration') {
      bourrasque.set(Math.sin(vue.cap), 0, Math.cos(vue.cap)).multiplyScalar(-RABATTUS)
      this.eclater(PIEDS.set(x, this.terrain.sol(x, z, 0, y + 0.3)?.hauteur ?? y, z))
    } else {
      bourrasque.set(-dx, 0, -dz).multiplyScalar(RABATTUS)
      if (lequel === 'canon') this.tirer(vue)
      else this.traverser(PIEDS.set(x, y, z))
    }
  }

  /** L'impact : tout ressort de l'autre côté de lui, en un long couloir d'air et d'éclats. */
  private traverser(pieds: THREE.Vector3): void {
    const { gerbes: { etoiles, debris }, detonations, detonations: { ondes } } = this
    const dos = DOS.copy(pieds).addScaledVector(SENS, 1.35).setY(pieds.y + 1.05)
    etoiles.naitre(dos, RIEN, 1.9, 0.18, { penche: 0.2, large: 0.9, creux: 0.5 })
    // L'air se déchire en portes, l'une après l'autre, de plus en plus larges.
    for (let i = 0; i < 7; i++) {
      const loin = 0.3 + i * 1.35
      ondes.cercler(LA.copy(dos).addScaledVector(SENS, loin), SENS, 1 + 0.2 * i, 0.3, loin / 55)
      if (i % 2 === 0) detonations.tordre(LA, 1.7 + 0.25 * i)
      detonations.raser(LA, 1 + 0.12 * i, SENS)
    }
    detonations.herisser(dos, SENS, 10, [0.9, 1.5], [1, 2.1], 0.09, [0.1, 0.18])
    for (let i = 0; i < 46; i++) {
      // De longs traits filent dedans, et des éclats d'étoile.
      this.autour(SENS, this.entre(0.02, 0.2), this.tirage() * TOUR, VERS).multiplyScalar(this.entre(3, 10))
      if (i % 3) etoiles.trait(dos, VERS, this.entre(0.03, 0.075), this.entre(0.18, 0.4), { retard: this.entre(0, 0.07) })
      else etoiles.naitre(dos, VERS, this.entre(0.14, 0.4), this.entre(0.3, 0.6), { penche: this.entre(-0.3, 0.3), large: 0.75, creux: 0.45 }, { retard: this.entre(0, 0.08) })
    }
    const sol = this.terrain.sol(dos.x, dos.z, 0, pieds.y + 0.4)
    if (sol) {
      this.sol.couloir(LA.copy(pieds).addScaledVector(SENS, 0.9).setY(sol.hauteur), SENS, 8.5, 55)
      for (let i = 0; i < 26; i++) {
        LA.copy(pieds).addScaledVector(SENS, this.entre(1, 8)).setY(sol.hauteur + 0.1)
        VERS.copy(SENS).multiplyScalar(this.entre(2, 7)).add(AUTRE.set(SENS.z, 0, -SENS.x).multiplyScalar(this.entre(-3, 3))).setY(this.entre(2, 5.5))
        debris.naitre(LA, VERS, this.entre(0.07, 0.2), this.entre(0.8, 1.5), { retard: LA.distanceTo(pieds) / 55 })
      }
      detonations.soulever(LA.copy(pieds).setY(sol.hauteur), 0.4, 4, 1, 0.4, AUTRE.copy(SENS).negate())
    }
    this.luire(LA.copy(dos).addScaledVector(SENS, 1.5), 16, 1.1, 0.4)
  }

  /** Le canon : le rayon part, et ses semelles creusent le sol. */
  private tirer(vue: VueDuDeuxieme): void {
    this.ageDuRayon = 0
    this.rompu = Infinity
    this.avantUneBouffee = 0
    const { detonations } = this
    detonations.herisser(OU, SENS, 12, [1, 1.6], [1, 2.2], 0.1, [0.09, 0.17])
    for (const [loin, rayon] of [[0.2, 1.5], [2.6, 2.1]] as const) detonations.ondes.cercler(LA.copy(OU).addScaledVector(SENS, loin), SENS, rayon, 0.26, loin / 60)
    detonations.tordre(OU, 3)
    this.luire(OU, 14, 0.9, 0.35)
    if (!vue.auSol) return
    for (const pied of [1, -1]) {
      this.paumes.duPied(pied, LA).setY(vue.y)
      this.sol.sillon(LA, AUTRE.copy(SENS).setY(0).normalize().negate(), 2.5, 0.5)
    }
    detonations.soulever(PIEDS.set(vue.x, vue.y, vue.z), 0.5, 8, 1.6, 0.6)
    LA.copy(OU).setY(vue.y)
    this.sol.couloir(LA.addScaledVector(SENS, 0.9).setY(vue.y), SENS, 14, 95)
  }

  private tenirLeRayon(vue: VueDuDeuxieme, dt: number): void {
    const lache = vue.pouvoir?.lequel === 'canon' ? vue.pouvoir.lache : null
    const avant = this.ageDuRayon
    this.ageDuRayon += dt
    if (!lache && this.rompu === Infinity && avant < Infinity) this.rompu = 0
    this.rompu += dt
    const vit = avant < Infinity && (lache !== null || this.rompu < SE_ROMPT)
    this.rayon.montrer(vit)
    if (!vit) {
      this.ageDuRayon = Infinity
      return
    }
    const { uOu, uSens, uRayon } = this.rayon.uniformes
    const taille = uRayon!.value as THREE.Vector4
    if (!lache) {
      // Il s'amincit en un fil, et sa queue file rejoindre son bout.
      const part = this.rompu / SE_ROMPT
      taille.set(taille.x, RAYON_LARGE, (1 - part) ** 1.5, taille.x * part ** 2)
      return
    }
    SENS.set(lache.dx, lache.dy, lache.dz)
    this.entreSesMains('canon', OU)
    ;(uOu!.value as THREE.Vector3).copy(OU)
    ;(uSens!.value as THREE.Vector3).copy(SENS)
    const force = Math.min(1, this.ageDuRayon / S_OUVRE)
    taille.set(Math.max(0.6, lache.front + 0.1), RAYON_LARGE * (1 + 0.5 * Math.exp(-this.ageDuRayon * 14)), force, 0)
    for (const part of [0.06, 0.35, 0.8]) this.allumer(LA.copy(OU).addScaledVector(SENS, lache.front * part), 8, 0.55)
    this.avantUneBouffee -= dt
    if (this.avantUneBouffee > 0) return
    this.avantUneBouffee = 0.035
    this.souffler(vue, lache.front, lache.bute)
  }

  /** Tant qu'il dure : l'air claque le long de lui, la poussière s'écarte, et ses pieds raclent. */
  private souffler(vue: VueDuDeuxieme, front: number, bute: boolean): void {
    const { gerbes: { etoiles, debris }, detonations } = this
    etoiles.naitre(OU, RIEN, this.entre(0.75, 1.15), 0.06, { penche: this.entre(-0.4, 0.4), large: 0.9, creux: 0.46 })
    const loin = this.entre(0.1, 1) * Math.min(front, 14)
    detonations.ondes.cercler(LA.copy(OU).addScaledVector(SENS, loin), SENS, this.entre(1.5, 1.9), 0.13)
    detonations.raser(LA, this.entre(0.9, 1.4), SENS)
    for (let i = 0; i < 5; i++) {
      this.autour(SENS, 1.57, this.tirage() * TOUR, VERS)
      LA.copy(OU).addScaledVector(SENS, this.entre(0.5, Math.min(front, 12))).addScaledVector(VERS, RAYON_LARGE * 0.9)
      VERS.multiplyScalar(this.entre(0.3, 1)).addScaledVector(SENS, this.entre(1.2, 3))
      if (i < 3) etoiles.trait(LA, VERS, this.entre(0.025, 0.06), this.entre(0.14, 0.28))
      else etoiles.naitre(LA, VERS, this.entre(0.1, 0.28), this.entre(0.25, 0.5), { penche: this.entre(-0.3, 0.3), large: 0.75, creux: 0.45 })
    }
    if (vue.auSol) {
      PIEDS.set(vue.x, vue.y, vue.z)
      detonations.soulever(PIEDS, 0.35, 2, this.entre(0.6, 1), 0.45, AUTRE.copy(SENS).negate())
      debris.naitre(PIEDS.setY(vue.y + 0.08), VERS.copy(SENS).multiplyScalar(-this.entre(1, 3)).add(AUTRE.set(this.entre(-1.5, 1.5), this.entre(2, 4), this.entre(-1.5, 1.5))), this.entre(0.05, 0.13), 0.9)
    }
    if (!bute) return
    // Là où il s'écrase, il s'ouvre en couronne.
    LA.copy(OU).addScaledVector(SENS, front - 0.15)
    AUTRE.copy(SENS).negate()
    detonations.herisser(LA, AUTRE, 6, [0.8, 1.5], [1.2, 2.6], 0.11, [0.09, 0.17])
    detonations.ondes.cercler(LA, AUTRE, this.entre(1.6, 2.4), 0.24)
    this.gerbes.frapper(LA, SENS, 1.1, 5)
    this.allumer(LA, 13, 1)
  }

  /** La déflagration : le dôme s'ouvre, le sol saute tout autour, et tout retombe en scintillant. */
  private eclater(pieds: THREE.Vector3): void {
    const { gerbes: { etoiles, debris }, detonations, detonations: { ondes } } = this
    this.centre.copy(pieds)
    this.ageDuDome = 0
    for (const { uniformes } of this.domes) (uniformes.uVie!.value as THREE.Vector3).y = this.tirage()
    const la = DOS.copy(pieds).setY(pieds.y + 1.7)
    // Des lances de lumière de toutes les longueurs, et des éclats qui partent plus loin que le dôme.
    detonations.herisser(la, HAUT, 11, [0.15, 0.9], [2.6, 5.5], 0.15, [0.14, 0.26])
    detonations.herisser(la, HAUT, 15, [0.95, 1.65], [3, 6.5], 0.17, [0.14, 0.28])
    for (let i = 0; i < 64; i++) {
      this.autour(HAUT, this.entre(0.1, 1.6), this.tirage() * TOUR, VERS).multiplyScalar(this.entre(4, 9))
      if (i % 2) etoiles.trait(la, VERS, this.entre(0.035, 0.09), this.entre(0.25, 0.5), { retard: this.entre(0, 0.06) })
      else etoiles.naitre(la, VERS, this.entre(0.16, 0.5), this.entre(0.45, 0.95), { penche: this.entre(-0.3, 0.3), large: 0.75, creux: 0.45 }, { retard: this.entre(0, 0.1), elan: TOMBE })
    }
    LA.copy(pieds).setY(pieds.y + 0.08)
    for (const [rayon, duree, retard] of [[3.6, 0.4, 0], [2.4, 0.4, 0.1]] as const) ondes.cercler(LA, HAUT, rayon, duree, retard)
    for (const rayon of [7.5, 4.5]) detonations.tordre(la, rayon)
    // La poussière court au pied du dôme, puis un second souffle la relève.
    detonations.soulever(LA.copy(pieds), 3.2, 20, 1.25, 0.6)
    detonations.soulever(LA.copy(pieds), 5.2, 26, 1.5, 0.85)
    for (let i = 0; i < 48; i++) {
      const [angle, loin, retard] = [(i / 48) * TOUR + this.entre(0, 0.2), this.entre(0.6, 5), this.entre(0, 0.05)]
      LA.set(Math.cos(angle), 0, Math.sin(angle))
      VERS.copy(LA).multiplyScalar(this.entre(2.5, 8)).setY(this.entre(3, 8.5))
      debris.naitre(LA.multiplyScalar(loin).add(pieds).setY(pieds.y + 0.1), VERS, this.entre(0.08, 0.3), this.entre(1, 2), { retard: retard + loin / 40 })
    }
    this.sol.cratere(pieds, 5.6)
    this.scintille = 1.5
    this.luire(la, 30, 1.25, 0.6)
  }

  private ouvrirLeDome(dt: number): void {
    const age = this.ageDuDome
    this.ageDuDome += dt
    this.domes.forEach(({ montrer, uniformes }, i) => {
      const [retard, large, vit] = i ? [SECOND.retard, SECOND.large, SECOND.vit] : [0, 1, DOME_VIT]
      const part = (age - retard) / vit
      montrer(part >= 0 && part < 1)
      if (!(part >= 0 && part < 1)) return
      // Il claque presque à sa taille, puis enfle encore en se déchirant.
      const ouvre = 1 - (1 - borner((age - retard) / 0.26, 0, 1)) ** 3
      const { x, y, z } = this.centre
      ;(uniformes.uDome!.value as THREE.Vector4).set(x, y - 0.02, z, DOME_LARGE * large * (0.12 + 0.8 * ouvre + 0.08 * part))
      ;(uniformes.uVie!.value as THREE.Vector3).x = part
    })
  }

  /** Après le dôme, des étincelles montent encore, et retombent lentement. */
  private scintiller(dt: number): void {
    if (this.scintille <= 0) return
    this.scintille -= dt
    this.avantUneEtincelle -= dt
    while (this.avantUneEtincelle <= 0) {
      this.avantUneEtincelle += melanger(0.06, 0.012, borner(this.scintille / 1.5, 0, 1))
      const [angle, loin] = [this.tirage() * TOUR, 6 * Math.sqrt(this.tirage())]
      LA.set(Math.cos(angle) * loin, this.entre(0.3, 3.4) * (1 - loin / 9), Math.sin(angle) * loin).add(this.centre)
      this.gerbes.etoiles.naitre(LA, RIEN, this.entre(0.07, 0.22), this.entre(0.4, 0.9), { penche: this.entre(-0.3, 0.3), large: 0.75, creux: 0.45 }, { elan: MONTE })
    }
  }

  /** Une direction à cet angle de `sens`, et à celui-ci autour de lui. */
  private autour(sens: THREE.Vector3, ouvre: number, tour: number, vers: THREE.Vector3): THREE.Vector3 {
    UN.set(sens.z, 0, -sens.x)
    if (UN.lengthSq() < 0.01) UN.set(1, 0, 0)
    UN.normalize()
    DEUX.crossVectors(sens, UN)
    return vers.copy(sens).multiplyScalar(Math.cos(ouvre)).addScaledVector(UN, Math.sin(ouvre) * Math.cos(tour)).addScaledVector(DEUX, Math.sin(ouvre) * Math.sin(tour))
  }

  private entre(a: number, b: number): number {
    return melanger(a, b, this.tirage())
  }
}

/** Trois tubes l'un dans l'autre, le plus grand d’abord : son coeur se dessine par-dessus. Serrés près de ses mains, où il s'ouvre. */
function tubes(): THREE.BufferGeometry {
  const [autour, long] = [20, 44]
  const [places, coques, faces]: [number[], number[], number[]] = [[], [], []]
  for (const coque of [2, 1, 0]) {
    const debut = coques.length
    for (let j = 0; j <= long; j++) {
      for (let i = 0; i <= autour; i++) {
        const a = (i / autour) * TOUR
        places.push(Math.cos(a), Math.sin(a), (j / long) ** 1.7)
        coques.push(coque)
      }
    }
    for (let j = 0; j < long; j++) {
      for (let i = 0; i < autour; i++) {
        const [a, b] = [debut + j * (autour + 1) + i, debut + (j + 1) * (autour + 1) + i]
        faces.push(a, a + 1, b, b, a + 1, b + 1)
      }
    }
  }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(places, 3)).setAttribute('coque', new THREE.Float32BufferAttribute(coques, 1)).setIndex(faces)
}

const vecteur = () => new THREE.Vector3()
const [OU, LA, VERS, SENS, AUTRE, PIEDS, DOS, UN, DEUX] = [vecteur(), vecteur(), vecteur(), vecteur(), vecteur(), vecteur(), vecteur(), vecteur(), vecteur()]
const RIEN = new THREE.Vector3()
const HAUT = new THREE.Vector3(0, 1, 0)
/** Ce qui retombe, et ce qui flotte encore, en m/s. */
const [TOMBE, MONTE] = [new THREE.Vector3(0, -1.2, 0), new THREE.Vector3(0, 0.45, 0)]
