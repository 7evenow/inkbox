import * as THREE from 'three'
import { Moule, mouvementsDeBase } from '../../src/affichage/moule'
import { Perso } from '../../src/affichage/perso'
import { Rendu, sansEclair } from '../../src/affichage/rendu'
import { Voitures } from '../../src/affichage/rue/voitures'
import { FICHES_DU_DEUXIEME } from '../../src/persos/deuxieme/reglages'
import { Souplesse } from '../../src/persos/deuxieme/affichage/souplesse'
import { saPrise } from '../../src/persos/deuxieme/affichage/vue'
import { Deuxieme } from '../../src/persos/deuxieme/simulation/deuxieme'
import type { Maniere } from '../../src/persos/deuxieme/simulation/voiture'
import { PERSOS } from '../../src/persos/tous'
import { type Reglages, reglagesDeDepart, valeursDeDepart } from '../../src/reglages'
import { PAS } from '../../src/simulation/horloge'
import { Jeu } from '../../src/simulation/jeu'
import type { Rue } from '../../src/simulation/rue/rue'
import type { Voiture } from '../../src/simulation/rue/voitures'
import type { Element, Ville } from '../../src/ville/elements'
import { enX, enZ } from '../../src/ville/grand-quartier/plan'
import { salleEssai } from '../../src/ville/salle-essai'
import type { Oeil } from './oeil'

export const ARRETS: readonly (readonly [Maniere, string])[] = [
  ['face', 'Devant : elle l’arrête net'],
  ['moteur', 'Au-dessus : elle crève le moteur'],
  ['arriere', 'Derrière : elle la retient'],
  ['flanc', 'Sur le côté : tête-à-queue'],
]
/** D’où elle part, vu de la voiture : devant son milieu, vers sa gauche, et en hauteur. En mètres. */
const DEPARTS: Readonly<Record<Maniere, readonly [devant: number, cote: number, haut: number]>> = { face: [15, 1.5, 0], moteur: [-6, 0, 5], arriere: [-8, 0, 0], flanc: [0, 5, 0] }
/** On la voit attendre avant, et se relever après, ce temps-là, en secondes. Une image tous les tant de pas. */
const [AVANT, APRES, PAR_IMAGE] = [0.4, 0.8, 2]

interface Image {
  readonly x: number
  readonly y: number
  readonly z: number
  readonly cap: number
  readonly geste: string
  readonly place: number
  readonly voiture: Voiture
}

/**
 * Joue l’arrêt dans la vraie simulation, sans rien dessiner, et garde chaque image.
 * Tout est ramené à la voiture au moment de l’appui : elle est à l’origine et roule vers +z.
 */
function enregistrer(maniere: Maniere): Image[] {
  const jeu = new Jeu(salleEssai(), reglagesDeDepart(), new Deuxieme(valeursDeDepart(FICHES_DU_DEUXIEME)))
  const { hasards, poursuite } = jeu.rue!
  jeu.corps.placer(enX(-85), 0.2, enZ(20), 0)
  for (let i = 0; i < 40 / PAS && !hasards.enCours; i++) {
    jeu.pas()
    hasards.oublier()
    if (i > 3 / PAS && poursuite.commencer(jeu)) hasards.enCours = poursuite
  }
  const voiture = poursuite.voiture!
  // Une ligne droite, lancée.
  for (let i = 0; i < 30 / PAS; i++) {
    jeu.corps.placer(voiture.x + 20, 30, voiture.z, 0)
    jeu.pas()
    const { place, vitesse, travers, decale, trajet: { virage, points } } = voiture
    if (vitesse > 11 && Math.abs(travers) < 0.05 && Math.abs(decale) < 0.2 && virage && place < virage[0] - 30 && points.length > 0) break
  }
  const [devant, cote, haut] = DEPARTS[maniere]
  const attendre = (): void => {
    const [sin, cos] = [Math.sin(voiture.cap), Math.cos(voiture.cap)]
    const vers = voiture.cap + (devant > 0 ? Math.PI : 0)
    jeu.corps.placer(voiture.x + sin * devant + cos * cote, haut, voiture.z + cos * devant - sin * cote, vers)
    if (haut > 0) jeu.corps.quitterLeSol()
    jeu.regarder(vers, 0)
  }
  const brutes: Image[] = []
  let dernier = { geste: ARRET_DEBOUT, place: 1 }
  const garder = (): void => {
    const { corps: { x, y, z, cap }, pouvoirs: { prise } } = jeu
    if (prise) dernier = saPrise(prise)
    brutes.push({ x, y, z, cap, geste: dernier.geste, place: dernier.place, voiture: { ...voiture, avant: { ...voiture.avant } } })
  }
  for (let i = 0; i < AVANT / PAS; i++) {
    attendre()
    jeu.pas()
    if (i % PAR_IMAGE === 0) garder()
  }
  attendre()
  const origine = { x: voiture.x, z: voiture.z, cap: voiture.cap }
  jeu.presser('arreter')
  let [commence, reste] = [false, APRES]
  for (let i = 0; i < 8 / PAS && reste > 0; i++) {
    jeu.pas()
    jeu.relever()
    commence ||= jeu.pouvoirs.prise !== null
    if (commence && !jeu.pouvoirs.prise) reste -= PAS
    if (i % PAR_IMAGE === 0) garder()
  }
  if (!commence) throw new Error(`L’arrêt « ${maniere} » n’a pas démarré`)
  // Avant l’appui, elle se tient au début de son geste, debout.
  const debout = brutes.find((_, i) => i > (AVANT / PAS) / PAR_IMAGE)!.geste
  const [sin, cos] = [Math.sin(origine.cap), Math.cos(origine.cap)]
  const ramener = <T extends { x: number; z: number; cap: number }>(lieu: T): T => {
    const [dx, dz] = [lieu.x - origine.x, lieu.z - origine.z]
    return { ...lieu, x: dx * cos - dz * sin, z: dx * sin + dz * cos, cap: lieu.cap - origine.cap }
  }
  return brutes.map((image) => ({
    ...ramener(image),
    geste: image.geste === ARRET_DEBOUT ? debout : image.geste,
    voiture: { ...ramener(image.voiture), attente: 0, avant: ramener(image.voiture.avant) },
  }))
}
const ARRET_DEBOUT = 'debout'

/** Un sol clair, barré tous les quatre mètres : on voit tout avancer. */
const SOL: Ville = {
  nom: 'Studio, la rue',
  elements: [
    { forme: 'boite', x: 0, y: -1, z: 0, largeur: 120, hauteur: 1, profondeur: 240, matiere: 'sol' },
    ...Array.from({ length: 50 }, (_, i): Element => ({ forme: 'boite', x: 0, y: 0, z: (i - 25) * 4, largeur: 7, hauteur: 0.006, profondeur: 0.12, matiere: 'beton' })),
  ],
  peintures: [],
  depart: { x: 0, y: 0, z: 0, cap: 0 },
  fond: -100,
  brume: -200,
}

/** Elle et la voiture, sans les explosions : ce que fait son corps, à n’importe quel instant. */
export class RueDArret {
  private readonly corps: Perso
  private readonly souple: Souplesse
  private readonly voitures: Voitures
  private readonly repos: { os: THREE.Object3D; place: THREE.Vector3; tour: THREE.Quaternion }[] = []
  private readonly enregistres = new Map<Maniere, Image[]>()
  private images: Image[] = []
  private avant = -1
  /** Sur elle, un peu vers la voiture : là où regarde la caméra. */
  readonly centre = new THREE.Vector3()

  private constructor(
    readonly toile: HTMLCanvasElement,
    private readonly moule: Moule,
    private readonly rendu: Rendu,
  ) {
    this.corps = new Perso(moule)
    this.souple = new Souplesse(this.corps)
    this.corps.modele.traverse((os) => this.repos.push({ os, place: os.position.clone(), tour: os.quaternion.clone() }))
    const loge = rendu.ouvrir()
    loge.habiter(this.corps)
    this.voitures = new Voitures(loge, 1)
  }

  static async ouvrir(toile: HTMLCanvasElement): Promise<RueDArret> {
    const moule = await Moule.lire(PERSOS.deuxieme.apparence, await mouvementsDeBase())
    return new RueDArret(toile, moule, new Rendu(toile, SOL, 'haute'))
  }

  /** Renvoie la durée de cet arrêt, en secondes. */
  choisir(maniere: Maniere): number {
    let images = this.enregistres.get(maniere)
    if (!images) this.enregistres.set(maniere, (images = enregistrer(maniere)))
    this.images = images
    this.avant = -1
    this.souple.oublier()
    return (images.length - 1) * PAS * PAR_IMAGE
  }

  prendre(temps: number, oeil: Oeil): void {
    const rang = Math.max(0, Math.min(this.images.length - 1, Math.round(temps / (PAS * PAR_IMAGE))))
    const { x, y, z, cap, geste, place, voiture } = this.images[rang]!
    for (const { os, place: ici, tour } of this.repos) {
      os.position.copy(ici)
      os.quaternion.copy(tour)
    }
    const animation = this.moule.animations.get(geste)!
    for (const piste of animation.tracks) {
      const [os = '', quoi] = piste.name.split('.')
      const cible = this.corps.modele.getObjectByName(os)?.[quoi as 'quaternion' | 'position' | 'scale']
      const lecture = (piste as unknown as { createInterpolant(): { evaluate(t: number): number[] } }).createInterpolant()
      cible?.fromArray(lecture.evaluate(place * animation.duration))
    }
    this.corps.place.position.set(x, y, z)
    this.corps.place.rotation.set(0, cap, 0)
    this.corps.place.updateMatrixWorld(true)
    const suit = rang >= this.avant && rang - this.avant < 6
    this.souple.avancer(suit ? (rang - this.avant) * PAS * PAR_IMAGE : 1 / 60)
    // Le capot se lève avec un ressort : après un saut dans le temps, on le laisse finir.
    const rue = { voitures: { toutes: [voiture] } } as unknown as Rue
    for (let i = suit ? 1 : 40; i > 0; i--) this.voitures.placer(rue, oeil.camera.position, 1, suit ? (rang - this.avant) * PAS * PAR_IMAGE : 1 / 60)
    this.avant = rang
    // Elle d’abord : la voiture n’écarte la caméra que d’un peu, même quand elle est loin.
    const [dx, dz] = [voiture.x - x, voiture.z - z]
    const part = Math.min(0.5, 1.7 / (Math.hypot(dx, dz) || 1))
    this.centre.set(x + dx * part, y * 0.6, z + dz * part)
  }

  redimensionner(oeil: Oeil): void {
    const { clientWidth, clientHeight } = this.toile
    if (clientWidth === 0 || clientHeight === 0) return
    this.rendu.redimensionner(clientWidth, clientHeight, Math.min(devicePixelRatio, 2))
    oeil.camera.aspect = clientWidth / clientHeight
  }

  dessiner(oeil: Oeil, reglages: Reglages): void {
    this.rendu.dessiner(oeil.camera, { place: this.corps.place.position, entoure: false, eclair: AUCUN }, reglages, 0)
  }
}
const AUCUN = sansEclair()
