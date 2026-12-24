import * as THREE from 'three'
import { angleCourt, borner, lisser, melanger, palier, Ressort } from '../commun/maths'
import type { Reglages } from '../reglages'
import type { Solide, Terrain } from '../simulation/terrain'
import type { Vue } from './vue'

/** Hauteur du regard au repos, en radians : un peu au-dessus de lui. */
const TANGAGE_REPOS = 0.2
const TANGAGE_MIN = -0.6
const TANGAGE_MAX = 1.35
/** La caméra ne tourne seule qu'après ce délai sans toucher au regard, puis monte doucement en force. */
const DELAI_RETOUR = 0.9
const RAMPE_RETOUR = 1.1
/** Distance gardée devant un mur. */
const MARGE_MUR = 0.28
/** Au plus près, quand un mur est juste derrière lui. */
const DISTANCE_MIN = 0.7

/** Comment montrer le perso. Les commandes n'en tiennent pas compte : seule l'image change. */
export interface Cadrage {
  /** Angle ajouté autour de lui, en radians : π le montre de face. */
  tour: number
  /** Angle ajouté en hauteur : négatif, on le regarde d'en bas. */
  hausse: number
  /** 1 : distance normale. 0,5 : deux fois plus près. */
  zoom: number
  /** Où il se place dans l'écran, à droite et au-dessus du centre, en parts d'écran. */
  x: number
  y: number
}
export const CADRAGE_DE_JEU: Readonly<Cadrage> = { tour: 0, hausse: 0, zoom: 1, x: 0, y: 0 }
/** Vitesse à laquelle un nouveau cadrage se met en place. */
const REACTION_CADRAGE = 7

/** Un poteau mince ou un mur invisible ne gênent pas la caméra. */
const gene = ({ element: { fin, role } }: Solide): boolean => !fin && role !== 'invisible' && role !== 'limite'

/** Suit le perso sans à-coup : des ressorts sans rebond, et jamais dans un mur. */
export class Camera {
  readonly oeil = new THREE.PerspectiveCamera(62, 1, 0.12, 700)
  /** Le cadrage voulu : la caméra s'y rend en douceur. */
  cadrage: Readonly<Cadrage> = CADRAGE_DE_JEU
  /** Direction du regard autour de lui, en radians. 0 regarde vers +z. */
  lacet = 0
  tangage = TANGAGE_REPOS
  private readonly x = new Ressort()
  private readonly y = new Ressort()
  private readonly z = new Ressort()
  private vitesseX = 0
  private vitesseZ = 0
  /** Recul voulu, qui suit la vitesse, et recul permis par les murs : séparés pour ne pas trembler. */
  private recul = 0
  private permis = Infinity
  /** Hauteur du point visé au-dessus de ses pieds : elle baisse quand il glisse. */
  private hauteur = 1.4
  private champ = 62
  private depuisRegard = Infinity
  private cadre: Cadrage = { ...CADRAGE_DE_JEU }
  private readonly cible = new THREE.Vector3()

  constructor(private readonly terrain: Terrain) {}

  /** Tourne le regard, en radians. */
  regarder(lacet: number, tangage: number): void {
    if (lacet === 0 && tangage === 0) return
    this.lacet += lacet
    this.tangage = borner(this.tangage + tangage, TANGAGE_MIN, TANGAGE_MAX)
    this.depuisRegard = 0
  }

  /** Se place d'un coup derrière lui, après un retour au départ. */
  poser(vue: Vue, reglages: Reglages): void {
    this.lacet = vue.cap
    this.tangage = TANGAGE_REPOS
    this.x.poser(vue.x)
    this.hauteur = reglages.camera.hauteur
    this.y.poser(vue.y + this.hauteur)
    this.z.poser(vue.z)
    this.vitesseX = this.vitesseZ = 0
    this.cadre = { ...this.cadrage }
    this.recul = this.reculVoulu(reglages, 0)
    this.permis = Infinity
    this.depuisRegard = Infinity
  }

  /** Passe derrière lui. Les commandes répondent tout de suite ; l'image, elle, tourne en douceur. */
  passerDerriere(cap: number): void {
    this.cadre.tour = angleCourt(this.cadre.tour + this.lacet - cap)
    this.cadre.hausse += this.tangage - TANGAGE_REPOS
    this.lacet = cap
    this.tangage = TANGAGE_REPOS
  }

  /** Se rend au cadrage voulu, même quand le jeu est au ralenti. */
  cadrer(dt: number): void {
    for (const nom of ['tour', 'hausse', 'zoom', 'x', 'y'] as const) {
      this.cadre[nom] = lisser(this.cadre[nom], this.cadrage[nom], REACTION_CADRAGE, dt)
    }
  }

  avancer(vue: Vue, reglages: Reglages, dt: number): void {
    const regles = reglages.camera
    this.revenirDerriere(vue, reglages, dt)

    // Le point visé suit le perso, avec sa vitesse : à vitesse régulière, aucun retard.
    this.vitesseX = lisser(this.vitesseX, vue.vx, 15, dt)
    this.vitesseZ = lisser(this.vitesseZ, vue.vz, 15, dt)
    this.x.avancer(vue.x, regles.suivi, dt, this.vitesseX)
    this.z.avancer(vue.z, regles.suivi, dt, this.vitesseZ)
    // Dans les grandes chutes, elle anticipe pour ne pas se laisser distancer.
    const chute = vue.auSol ? 0 : palier(9, 16, -vue.vy)
    this.hauteur = lisser(this.hauteur, melanger(regles.hauteur, regles.hauteurBasse, vue.bas), 9, dt)
    this.y.avancer(vue.y + this.hauteur, regles.suiviHauteur * (1 + 0.45 * chute), dt, vue.vy * chute)
    this.retenirLaCible(vue, this.hauteur)

    const vitesse = Math.hypot(this.vitesseX, this.vitesseZ)
    this.recul = lisser(this.recul, this.reculVoulu(reglages, vitesse), 3.4, dt)

    const lacet = this.lacet + this.cadre.tour
    const tangage = this.tangage + this.cadre.hausse
    const cp = Math.cos(tangage)
    const dx = -Math.sin(lacet) * cp
    const dy = Math.sin(tangage)
    const dz = -Math.cos(lacet) * cp
    const libre = this.mesurerLeRecul(lacet, dx, dy, dz)
    this.permis = lisser(Math.min(this.permis, this.recul), libre, libre < this.permis ? 26 : 7, dt)
    const distance = Math.max(DISTANCE_MIN, Math.min(this.recul, this.permis))

    const elan = Math.min(18, regles.champVitesse * Math.max(0, vitesse - 7))
    this.champ = lisser(this.champ, regles.champ + (this.portrait ? 8 : 0) + elan, 5, dt)
    this.oeil.fov = this.champ
    const { aspect } = this.oeil
    this.oeil.setViewOffset(aspect, 1, -this.cadre.x * aspect, this.cadre.y, aspect, 1)
    this.oeil.position.set(this.cible.x + dx * distance, this.cible.y + dy * distance, this.cible.z + dz * distance)
    this.oeil.lookAt(this.cible)
    this.oeil.updateMatrixWorld()
  }

  private get portrait(): boolean {
    return this.oeil.aspect < 0.8
  }

  private reculVoulu({ camera }: Reglages, vitesse: number): number {
    return (camera.distance * (this.portrait ? 1.33 : 1) + Math.min(3, camera.recul * vitesse)) * this.cadre.zoom
  }

  /** Sans regard du joueur, la caméra se replace doucement derrière la course. */
  private revenirDerriere(vue: Vue, reglages: Reglages, dt: number): void {
    this.depuisRegard += dt
    if (vue.vitesse < 1.5 || reglages.camera.retour === 0) return
    const rampe = borner((this.depuisRegard - DELAI_RETOUR) / RAMPE_RETOUR, 0, 1)
    if (rampe === 0) return
    const ecart = angleCourt(Math.atan2(vue.vx, vue.vz) - this.lacet)
    const allure = Math.min(1, vue.vitesse / Math.max(1, reglages.course.croisiere))
    // Le sinus la laisse tranquille quand il court droit vers elle.
    this.lacet += reglages.camera.retour * Math.sin(ecart) * allure * rampe * dt
    this.tangage = lisser(this.tangage, TANGAGE_REPOS, 0.8 * rampe * allure, dt)
  }

  /** Le point visé traîne un peu derrière lui : on l'empêche de passer dans un mur. */
  private retenirLaCible(vue: Vue, hauteur: number): void {
    this.cible.set(this.x.valeur, this.y.valeur, this.z.valeur)
    const ox = vue.x
    const oy = vue.y + Math.min(hauteur, 1.2)
    const oz = vue.z
    const ecart = Math.hypot(this.cible.x - ox, this.cible.y - oy, this.cible.z - oz)
    if (ecart < 0.05) return
    const dx = (this.cible.x - ox) / ecart
    const dy = (this.cible.y - oy) / ecart
    const dz = (this.cible.z - oz) / ecart
    const impact = this.terrain.rayon(ox, oy, oz, dx, dy, dz, ecart + 0.1, gene)
    if (!impact) return
    const libre = Math.max(0, impact.distance - 0.1)
    this.cible.set(ox + dx * libre, oy + dy * libre, oz + dz * libre)
  }

  /** Jusqu'où reculer sans entrer dans un mur : cinq rayons, pour garder tout l'écran dégagé. */
  private mesurerLeRecul(lacet: number, dx: number, dy: number, dz: number): number {
    const cx = Math.cos(lacet)
    const cz = -Math.sin(lacet)
    let libre = this.recul
    for (const [cote, haut] of ECARTS) {
      const ox = this.cible.x + cx * cote
      const oy = this.cible.y + haut
      const oz = this.cible.z + cz * cote
      const impact = this.terrain.rayon(ox, oy, oz, dx, dy, dz, this.recul + MARGE_MUR, gene)
      if (impact) libre = Math.min(libre, impact.distance - MARGE_MUR)
    }
    return Math.max(DISTANCE_MIN, libre)
  }
}

const ECARTS = [
  [0, 0],
  [0.2, 0.12],
  [-0.2, 0.12],
  [0.2, -0.12],
  [-0.2, -0.12],
] as const
