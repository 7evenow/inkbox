import * as THREE from 'three'
import { Camera } from '../../src/affichage/camera'
import type { Mannequins } from '../../src/affichage/mannequins'
import { Moule, mouvementsDeBase } from '../../src/affichage/moule'
import { Rendu, sansEclair } from '../../src/affichage/rendu'
import { Voitures } from '../../src/affichage/rue/voitures'
import { FICHES_DU_DEUXIEME } from '../../src/persos/deuxieme/reglages'
import { PresenceDuDeuxieme } from '../../src/persos/deuxieme/affichage/presence'
import { VueDuDeuxieme } from '../../src/persos/deuxieme/affichage/vue'
import { Deuxieme } from '../../src/persos/deuxieme/simulation/deuxieme'
import type { Maniere } from '../../src/persos/deuxieme/simulation/voiture'
import { PERSOS } from '../../src/persos/tous'
import { type Reglages, reglagesDeDepart, valeursDeDepart } from '../../src/reglages'
import { Son } from '../../src/son/son'
import type { Signal } from '../../src/simulation/evenements'
import type { Evenement } from '../../src/persos/deuxieme/simulation/evenements'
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

/** Une image de l’arrêt : ce que l’écran sait d’elle, ce qui vient d’arriver, et la voiture. */
interface Image {
  readonly vue: VueDuDeuxieme
  readonly evenements: readonly Signal[]
  readonly voiture: Voiture
}

interface Enregistrement {
  readonly jeu: Jeu<Deuxieme>
  readonly images: readonly Image[]
  /** Où roule la voiture au moment de l’appui, et dans quelle direction. */
  readonly origine: { readonly x: number; readonly z: number; readonly cap: number }
}

/** Joue l’arrêt dans la vraie simulation, sans rien dessiner, et garde chaque image. */
function enregistrer(maniere: Maniere): Enregistrement {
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
  const vue = new VueDuDeuxieme()
  const images: Image[] = []
  const pas = (i: number): void => {
    vue.retenir(jeu)
    jeu.pas()
    if (i % PAR_IMAGE !== 0) return
    vue.placer(jeu, 1)
    images.push({ vue: Object.assign(Object.create(VueDuDeuxieme.prototype) as VueDuDeuxieme, vue), evenements: [...jeu.relever()], voiture: { ...voiture, attente: 0, avant: { ...voiture } } })
  }
  jeu.relever()
  for (let i = 0; i < AVANT / PAS; i++) {
    attendre()
    pas(i)
  }
  attendre()
  const origine = { x: voiture.x, z: voiture.z, cap: voiture.cap }
  jeu.presser('arreter')
  let [commence, reste] = [false, APRES]
  for (let i = 0; i < 8 / PAS && reste > 0; i++) {
    pas(i)
    commence ||= jeu.pouvoirs.prise !== null
    if (commence && !jeu.pouvoirs.prise) reste -= PAS
  }
  if (!commence) throw new Error(`L’arrêt « ${maniere} » n’a pas démarré`)
  return { jeu, images, origine }
}

/** Un sol clair, barré en travers de la route tous les quatre mètres : on voit tout avancer. */
function sol({ x, z, cap }: Enregistrement['origine']): Ville {
  const selonZ = Math.abs(Math.cos(cap)) > 0.7
  return {
    nom: 'Studio, la rue',
    elements: [
      { forme: 'boite', x, y: -1, z, largeur: 240, hauteur: 1, profondeur: 240, matiere: 'sol' },
      ...Array.from({ length: 50 }, (_, i): Element => {
        const loin = (i - 25) * 4
        return { forme: 'boite', x: x + (selonZ ? 0 : loin), y: 0, z: z + (selonZ ? loin : 0), largeur: selonZ ? 7 : 0.12, hauteur: 0.006, profondeur: selonZ ? 0.12 : 7, matiere: 'beton' }
      }),
    ],
    peintures: [],
    depart: { x, y: 0, z, cap: 0 },
    fond: -100,
    brume: -200,
  }
}

const IMAGE_S = PAS * PAR_IMAGE

/** Elle et la voiture, avec la vraie présence du jeu : ses gestes et ses explosions, à n’importe quel instant. */
export class RueDArret {
  private readonly presence: PresenceDuDeuxieme
  private readonly voitures: Voitures
  private readonly enregistres = new Map<Maniere, Enregistrement>()
  private images: readonly Image[] = []
  private avant = -1
  private effets = true
  /** La direction de la voiture : les angles se comptent à partir d’elle. */
  cap = 0
  /** Sur elle, un peu vers la voiture : là où regarde la caméra. */
  readonly centre = new THREE.Vector3()

  private constructor(
    readonly toile: HTMLCanvasElement,
    moule: Moule,
    private readonly rendu: Rendu,
    premier: Enregistrement,
  ) {
    this.enregistres.set('face', premier)
    const loge = rendu.ouvrir()
    const { jeu } = premier
    this.presence = new PresenceDuDeuxieme({ jeu, moule, loge, camera: new Camera(jeu.terrain), mannequins: {} as Mannequins, son: new Son() })
    this.voitures = new Voitures(rendu.ouvrir(), 1)
  }

  static async ouvrir(toile: HTMLCanvasElement): Promise<RueDArret> {
    const moule = await Moule.entier(PERSOS.deuxieme.apparence, await mouvementsDeBase())
    const premier = enregistrer('face')
    return new RueDArret(toile, moule, new Rendu(toile, sol(premier.origine), 'haute'), premier)
  }

  /** Renvoie la durée de cet arrêt, en secondes. */
  choisir(maniere: Maniere): number {
    let ici = this.enregistres.get(maniere)
    if (!ici) this.enregistres.set(maniere, (ici = enregistrer(maniere)))
    this.images = ici.images
    this.cap = ici.origine.cap
    this.avant = -1
    return (this.images.length - 1) * IMAGE_S
  }

  montrerLesEffets(oui: boolean): void {
    this.effets = oui
    this.avant = -1
  }

  prendre(temps: number, oeil: Oeil): void {
    const rang = Math.max(0, Math.min(this.images.length - 1, Math.round(temps / IMAGE_S)))
    // En arrière, tout est rejoué depuis le début : les explosions ne se remontent pas.
    if (rang < this.avant) this.avant = -1
    for (let i = this.avant + 1; i <= rang; i++) this.jouer(i, oeil)
    this.avant = rang
    const { vue, voiture } = this.images[rang]!
    // Elle d’abord : la voiture n’écarte la caméra que d’un peu, même quand elle est loin.
    const [dx, dz] = [voiture.x - vue.x, voiture.z - vue.z]
    const part = Math.min(0.5, 1.7 / (Math.hypot(dx, dz) || 1))
    this.centre.set(vue.x + dx * part, 0, vue.z + dz * part)
  }

  private jouer(i: number, oeil: Oeil): void {
    const { presence, effets } = this
    const { vue: image, evenements, voiture } = this.images[i]!
    const vue = Object.assign(presence.parties.vue, image)
    const { gestes } = presence.parties
    if (i === 0) {
      presence.reagir({ nom: 'retour' })
      gestes.entrer(vue)
    }
    this.rendu.eclats.eteindre()
    for (const evenement of evenements) {
      if (effets) presence.reagir(evenement as Evenement)
      else gestes.reagir(evenement as Evenement, vue)
    }
    presence.bouger(IMAGE_S)
    presence.suivre(IMAGE_S, IMAGE_S)
    const rue = { voitures: { toutes: [voiture] } } as unknown as Rue
    // Au début, le capot est refermé d’un coup.
    for (let n = i === 0 ? 40 : 1; n > 0; n--) this.voitures.placer(rue, oeil.camera.position, 1, IMAGE_S)
  }

  redimensionner(oeil: Oeil): void {
    const { clientWidth, clientHeight } = this.toile
    if (clientWidth === 0 || clientHeight === 0) return
    this.rendu.redimensionner(clientWidth, clientHeight, Math.min(devicePixelRatio, 2))
    oeil.camera.aspect = clientWidth / clientHeight
  }

  dessiner(oeil: Oeil, reglages: Reglages, temps: number): void {
    this.rendu.dessiner(oeil.camera, { place: this.presence.parties.corps.place.position, entoure: false, eclair: AUCUN }, reglages, temps)
  }
}
const AUCUN = sansEclair()
