import { approcher, melanger, palier } from '../commun/maths'
import type { Reglages } from '../reglages'
import type { Evenement } from '../simulation/jeu'
import { avanceA, hauteurA, type Trait } from '../simulation/pouvoirs/dash'
import type { Solide, Terrain } from '../simulation/terrain'
import { Filets } from './filets'
import type { Gouttes } from './gouttes'
import { Mots, type Regard } from './mots'
import { type Perso, uniformesFondu } from './perso'
import type { Rendu } from './rendu'
import type { Vue } from './vue'

/** Il disparaît, et se reforme, en ce temps-là, en secondes. */
const FONDU = 0.045
/** Ses couleurs lui reviennent entre ces deux moments, après la sortie. */
const [ENCORE_NOIR, EN_COULEURS] = [0.03, 0.24]
/** D'un ennemi à l'autre, il est déjà lui-même, en couleurs, ce temps-là avant de frapper. En secondes. */
const AVANT_DE_FRAPPER = 0.075
/** En disparaissant, il s'étire dans le sens de sa course, et s'aplatit un peu. */
const [ALLONGE, APLATI] = [0.8, 0.12]
/** Le milieu de son corps, au-dessus de ses pieds. */
const MILIEU = 0.85
/** Le mot s'écrit à cette distance du départ, à cet écart du chemin, un peu plus haut que le milieu de son corps. */
const MOT = { devant: 2.6, cote: 0.75, haut: 0.6 }
/** Il faut cette place à côté du chemin pour l'écrire. */
const PLACE_DU_MOT = 2.6

const seVoit = ({ element: { fin, role } }: Solide): boolean => !fin && role !== 'limite' && role !== 'invisible'

/** Le dash à l'image : il fond en encre, disparaît, et se reforme plus loin. */
export class EffetDuDash {
  private readonly filets: Filets
  private readonly mots: Mots
  private enCours = false
  /** C'est celui d'un coup spécial. */
  private bond = false
  private depuis = Infinity
  private apres = Infinity
  private vide = 0
  private sol = 0

  constructor(
    rendu: Rendu,
    private readonly perso: Perso,
    private readonly terrain: Terrain,
    private readonly gouttes: Gouttes,
  ) {
    this.filets = new Filets(rendu)
    this.mots = new Mots(rendu)
  }

  reagir(evenement: Evenement, vue: Vue, regard: Regard): void {
    if (evenement.nom === 'dash') this.partir(vue, regard)
    else if (evenement.nom === 'bond' && evenement.encre) this.partir(vue, null)
    else if (evenement.nom === 'retour') this.effacer()
  }

  /** À appeler après avoir placé le perso : pendant qu'il disparaît, il reste là où il était. */
  avancer(vue: Vue, reglages: Reglages, dt: number): void {
    const { trait } = vue
    this.depuis += dt
    this.apres += dt
    const fait = vue.faitDuTrait
    const { distance, duree } = reglages.pouvoirs
    const reste = ((trait.longueur - fait) * duree) / distance
    if (this.enCours && vue.mouvement !== 'dash' && !vue.enBond) this.arriver(vue)

    this.vide = approcher(this.vide, this.enCours && reste > (this.bond ? AVANT_DE_FRAPPER : FONDU) ? 1 : 0, dt / FONDU)
    const { place } = this.perso
    if (this.enCours && this.depuis < (this.bond ? FONDU / 2 : FONDU)) place.position.set(trait.x, hauteurA(trait, 0), trait.z)
    const plat = Math.cos(trait.pente) ** 2
    place.scale.set(1, 1 + melanger(ALLONGE, -APLATI, plat) * this.vide, 1 + melanger(-APLATI, ALLONGE, plat) * this.vide)
    uniformesFondu.uVide.value = this.vide
    uniformesFondu.uNoirceur.value = this.bond ? this.vide : this.enCours ? palier(0, FONDU / 2, this.depuis) : 1 - palier(ENCORE_NOIR, EN_COULEURS, this.apres)

    this.filets.avancer(this.enCours ? fait : trait.longueur, dt)
    this.mots.avancer(reglages.dessin.mots, dt)
  }

  /** `regard` : null, sans le mot. */
  private partir({ trait }: Vue, regard: Regard | null): void {
    const { x, z, dx, dz, pente, longueur } = trait
    this.enCours = true
    this.bond = regard === null
    this.depuis = 0
    this.sol = this.terrain.sol(x, z, 0.2, hauteurA(trait, 0) + 0.3)?.hauteur ?? -Infinity
    const sens = [dx * Math.cos(pente), Math.sin(pente), dz * Math.cos(pente)] as const
    uniformesFondu.uSens.value.set(...sens)
    this.filets.jaillir(trait)
    const [depart, arrivee] = [this.milieuA(trait, 0), this.milieuA(trait, longueur)]
    this.gouttes.eclater(depart, sens, 3, 10, this.sol)
    this.percer(depart, arrivee)
    this.percer(arrivee, depart)

    if (!regard) return
    const devant = Math.min(MOT.devant, longueur)
    const { lacet, tangage } = regard
    const [sin, cos] = [Math.sin(lacet), Math.cos(lacet)]
    let [mx, my, mz] = this.milieuA(trait, devant)
    // Plus haut dans l'image : droit au-dessus s'il regarde devant, plus loin s'il regarde ses pieds.
    mx += sin * Math.sin(tangage) * MOT.haut
    my += Math.cos(tangage) * MOT.haut
    mz += cos * Math.sin(tangage) * MOT.haut
    const cote = this.placeSurLeCote(mx, my, mz, lacet, 1) >= this.placeSurLeCote(mx, my, mz, lacet, -1) ? 1 : -1
    this.mots.crier(mx - cos * cote * MOT.cote, my, mz + sin * cote * MOT.cote, regard, cote)
  }

  private arriver(vue: Vue): void {
    this.enCours = false
    this.apres = 0
    const sol = this.terrain.sol(vue.x, vue.z, 0.2, vue.y + 0.3)?.hauteur ?? -Infinity
    const allure = Math.hypot(vue.vx, vue.vy, vue.vz) || 1
    this.gouttes.eclater([vue.x, vue.y + MILIEU, vue.z], [vue.vx / allure, vue.vy / allure, vue.vz / allure], allure * 0.8, 8, sol)
  }

  /** Le milieu de son corps, à cette distance le long du chemin. */
  private milieuA(trait: Readonly<Trait>, longueur: number): [number, number, number] {
    const avance = avanceA(trait, longueur)
    return [trait.x + trait.dx * avance, hauteurA(trait, longueur) + MILIEU, trait.z + trait.dz * avance]
  }

  /** Une éclaboussure sur la première face qu'il traverse, en allant de l'un à l'autre. */
  private percer([x, y, z]: readonly [number, number, number], bout: readonly [number, number, number]): void {
    const [ex, ey, ez] = [bout[0] - x, bout[1] - y, bout[2] - z]
    const longueur = Math.hypot(ex, ey, ez)
    const [dx, dy, dz] = [ex / longueur, ey / longueur, ez / longueur]
    const impact = this.terrain.rayon(x, y, z, dx, dy, dz, longueur, seVoit)
    if (!impact) return
    const { distance, nx, ny, nz } = impact
    this.gouttes.tacher([x + dx * distance, y + dy * distance, z + dz * distance], [nx, ny, nz], 11)
  }

  /** La place libre à droite (1) ou à gauche (-1) de l'écran, jusqu'à celle qu'il faut au mot. */
  private placeSurLeCote(x: number, y: number, z: number, lacet: number, cote: number): number {
    return this.terrain.rayon(x, y, z, -Math.cos(lacet) * cote, 0, Math.sin(lacet) * cote, PLACE_DU_MOT, seVoit)?.distance ?? PLACE_DU_MOT
  }

  private effacer(): void {
    this.enCours = false
    this.depuis = this.apres = Infinity
    this.vide = 0
    this.filets.effacer()
    this.mots.effacer()
  }
}
