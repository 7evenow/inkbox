import { approcher, palier } from '../commun/maths'
import type { Reglages } from '../reglages'
import type { Evenement } from '../simulation/jeu'
import { hauteurA } from '../simulation/pouvoirs/dash'
import type { Solide, Terrain } from '../simulation/terrain'
import { Filets } from './filets'
import { Gouttes } from './gouttes'
import { Mots } from './mots'
import { type Perso, uniformesFondu } from './perso'
import type { Rendu } from './rendu'
import type { Vue } from './vue'

/** Il disparaît, et se reforme, en ce temps-là, en secondes. */
const FONDU = 0.045
/** Ses couleurs lui reviennent entre ces deux moments, après la sortie. */
const [ENCORE_NOIR, EN_COULEURS] = [0.03, 0.24]
/** En disparaissant, il s'étire dans le sens de sa course, et s'aplatit un peu. */
const [ALLONGE, APLATI] = [0.8, 0.12]
/** Le milieu de son corps, au-dessus de ses pieds. */
const MILIEU = 0.85
/** Le mot s'écrit à cette distance du départ, à cet écart du chemin, au-dessus de ses pieds. */
const MOT = { devant: 2.6, cote: 0.75, haut: 1.45 }
/** Il faut cette place à côté du chemin pour l'écrire. */
const PLACE_DU_MOT = 2.6

const seVoit = ({ element: { fin, role } }: Solide): boolean => !fin && role !== 'limite' && role !== 'invisible'

/** Le dash à l'image : il fond en encre, disparaît, et se reforme plus loin. */
export class EffetDuDash {
  private readonly filets: Filets
  private readonly gouttes: Gouttes
  private readonly mots: Mots
  private enCours = false
  private depuis = Infinity
  private apres = Infinity
  private vide = 0
  private sol = 0

  constructor(
    rendu: Rendu,
    private readonly perso: Perso,
    private readonly terrain: Terrain,
  ) {
    this.filets = new Filets(rendu)
    this.gouttes = new Gouttes(rendu)
    this.mots = new Mots(rendu)
  }

  /** `lacet` : la direction dans laquelle regarde le joueur. */
  reagir(evenement: Evenement, vue: Vue, lacet: number): void {
    if (evenement.nom === 'dash') this.partir(vue, lacet)
    else if (evenement.nom === 'retour') this.effacer()
  }

  /** À appeler après avoir placé le perso : pendant qu'il disparaît, il reste là où il était. */
  avancer(vue: Vue, reglages: Reglages, dt: number): void {
    const { trait } = vue
    this.depuis += dt
    this.apres += dt
    const fait = Math.min(trait.longueur, Math.hypot(vue.x - trait.x, vue.z - trait.z))
    const { distance, duree } = reglages.pouvoirs
    const reste = ((trait.longueur - fait) * duree) / distance
    if (this.enCours && vue.mouvement !== 'dash') this.arriver(vue)

    this.vide = approcher(this.vide, this.enCours && reste > FONDU ? 1 : 0, dt / FONDU)
    const { place } = this.perso
    if (this.enCours && this.depuis < FONDU) place.position.set(trait.x, hauteurA(trait, 0), trait.z)
    place.scale.set(1, 1 - APLATI * this.vide, 1 + ALLONGE * this.vide)
    uniformesFondu.uVide.value = this.vide
    uniformesFondu.uNoirceur.value = this.enCours ? palier(0, FONDU / 2, this.depuis) : 1 - palier(ENCORE_NOIR, EN_COULEURS, this.apres)

    this.filets.avancer(this.enCours ? fait : trait.longueur, dt)
    this.gouttes.avancer(dt)
    this.mots.avancer(reglages.dessin.mots, dt)
  }

  private partir({ trait }: Vue, lacet: number): void {
    const { x, z, dx, dz, longueur } = trait
    const [pieds, bout] = [hauteurA(trait, 0), hauteurA(trait, longueur)]
    this.enCours = true
    this.depuis = 0
    this.sol = this.terrain.sol(x, z, 0.2, pieds + 0.3)?.hauteur ?? -Infinity
    uniformesFondu.uSens.value.set(dx, 0, dz)
    this.filets.jaillir(trait)
    this.gouttes.eclater([x, pieds + MILIEU, z], dx, dz, 3, 10, this.sol)
    this.percer(x, pieds + MILIEU, z, dx, dz, longueur)
    this.percer(x + dx * longueur, bout + MILIEU, z + dz * longueur, -dx, -dz, longueur)

    const devant = Math.min(MOT.devant, longueur)
    const [mx, my, mz] = [x + dx * devant, hauteurA(trait, devant) + MOT.haut, z + dz * devant]
    const cote = this.placeSurLeCote(mx, my, mz, lacet, 1) >= this.placeSurLeCote(mx, my, mz, lacet, -1) ? 1 : -1
    this.mots.crier(mx - Math.cos(lacet) * cote * MOT.cote, my, mz + Math.sin(lacet) * cote * MOT.cote, lacet, cote)
  }

  private arriver(vue: Vue): void {
    const { dx, dz } = vue.trait
    this.enCours = false
    this.apres = 0
    const sol = this.terrain.sol(vue.x, vue.z, 0.2, vue.y + 0.3)?.hauteur ?? -Infinity
    this.gouttes.eclater([vue.x, vue.y + MILIEU, vue.z], dx, dz, vue.vitesse * 0.8, 8, sol)
  }

  /** Une éclaboussure sur la face du premier mur qu'il traverse. */
  private percer(x: number, y: number, z: number, dx: number, dz: number, longueur: number): void {
    const impact = this.terrain.rayon(x, y, z, dx, 0, dz, longueur, seVoit)
    if (!impact || Math.abs(impact.ny) > 0.5) return
    const { distance, nx, nz } = impact
    this.gouttes.tacher([x + dx * distance, y, z + dz * distance], [nx, 0, nz], 11)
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
    this.gouttes.effacer()
    this.mots.effacer()
  }
}
