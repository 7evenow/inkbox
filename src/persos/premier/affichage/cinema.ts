import * as THREE from 'three'
import type { Perso } from '../../../affichage/perso'
import type { EffetsDeScene, Instant, OutilsDeScene, Signe } from '../../../affichage/scene-effets'
import { approcher, hasard } from '../../../commun/maths'
import type { Evenement } from '../simulation/evenements'
import { BruitsDuPremier } from '../son/bruits'
import { type CorpsDuPremier, SANS_ENCRE } from './corps'
import { Eclat } from './eclat'
import { Flash } from './flash'
import { Lame } from './formes/lame'
import { Pieux } from './formes/pieux'
import { Tentacules } from './formes/tentacules'
import { Gouttes } from './gouttes'
import { Manches } from './manches'

/** Le ressort qui fait sortir sa lame ou ses tentacules, et le temps qu'ils mettent à rentrer : ceux de `formes/metamorphose.ts`. */
const [RAIDEUR, FREIN, RENTRE] = [420, 24, 0.1]
/** Jusqu'où l'encre couvre son bras pendant qu'ils sortent, puis après, et à quelle vitesse elle y grimpe. */
const [TOUT_LE_BRAS, GRIMPE, RESTE] = [0.7, 4.2, 0.45]
const [SANS_LE_BRAS, SORTIES] = [0.62, 0.25]
const LUEUR = { depart: -0.6, vite: 2.6 }

/**
 * Son encre dans une cinématique : la lame, les tentacules, les éclaboussures, les pieux, comme en combat, mais commandés par le scénario.
 * Les signaux : `forme` (genre : normale, lame, tentacules), `tenue` (genre : noir, capuche, humain), `gicle`, `gouttes`, `tache`, `mare`, `pieux`, `eclair`, `bruit`.
 */
export class EffetsDeSceneDuPremier implements EffetsDeScene {
  private readonly manches: Manches
  private readonly gouttes: Gouttes
  private readonly lame: Lame
  private readonly tentacules: readonly Tentacules[]
  private readonly pieux: Pieux
  private readonly flash: Flash
  private readonly eclats: { eclat: Eclat; ou: THREE.Vector3 }[]
  private readonly bruits: BruitsDuPremier
  private readonly tirage = hasard(61)
  private prochain = 0
  /** Tout en encre, il goutte : un combat s'en passe. */
  private goutte = true
  private voulue = 'normale'
  private montree = 'normale'
  private pousse = 0
  private elan = 0
  private lueur = 2
  private sol = 0
  private fuite = 0

  constructor(
    outils: OutilsDeScene,
    private readonly corps: CorpsDuPremier,
  ) {
    const { loge, son } = outils
    this.manches = new Manches(corps)
    this.gouttes = new Gouttes(loge)
    this.lame = new Lame(loge, corps as Perso)
    this.tentacules = [new Tentacules(loge, corps, 'G'), new Tentacules(loge, corps, 'D')]
    this.pieux = new Pieux(loge)
    this.flash = new Flash(loge)
    this.eclats = [0, 1, 2, 3].map(() => ({ eclat: new Eclat(loge), ou: new THREE.Vector3() }))
    this.bruits = new BruitsDuPremier(son)
    this.bruits.mouille = true
  }

  /** Déjà en forme, sans la voir sortir : pour un combat qui commence là où une scène l'a laissé. Il n'en goutte pas. */
  enForme(genre: 'lame' | 'tentacules'): void {
    this.voulue = this.montree = genre
    this.pousse = 1
    this.lueur = 2
    this.goutte = false
    this.corps.habiller({ noir: true })
  }

  /** Sa lame se gorge d'encre : `charge` de 0 à 1, et elle grandit de `grande`. */
  gorger(charge: number, grande: number): void {
    this.lame.charge = charge
    this.lame.grande = grande
  }

  signal(nom: string, { ou, vers = HAUT, force = 1, nombre = 12, genre = '', son }: Signe): void {
    if (son) this.bruits.reagir(son as unknown as Evenement)
    if (nom === 'forme') {
      if (genre !== this.voulue) this.bruits.reagir({ nom: 'forme', forme: genre, enFrappant: false } as unknown as Evenement)
      this.voulue = genre
    } else if (nom === 'tenue') this.corps.habiller(genre === 'noir' ? { noir: true } : genre === 'capuche' ? { capuche: true } : { noir: false, capuche: false })
    if (!ou) return
    if (nom === 'gicle') this.gicler(ou, vers, force)
    else if (nom === 'gouttes') this.gouttes.eclater([ou.x, ou.y, ou.z], [vers.x, vers.y, vers.z], 5 * force, nombre, this.sol)
    else if (nom === 'tache') this.gouttes.tacher([ou.x, ou.y + 0.012, ou.z], [0, 1, 0], nombre, 12)
    else if (nom === 'mare') {
      // Son encre s'étale au sol : des taches qui se recouvrent, de plus en plus loin.
      for (let i = 0; i < nombre; i++) {
        const angle = this.tirage() * Math.PI * 2
        const loin = Math.sqrt(this.tirage()) * force
        this.gouttes.marquer([ou.x + Math.sin(angle) * loin, ou.y + 0.012 + 0.0005 * i, ou.z + Math.cos(angle) * loin], [0, 1, 0], 0.12 + 0.3 * this.tirage(), 14)
      }
    } else if (nom === 'pieux') {
      // `vers` et `force`, s'ils sont donnés : une paroi de ce côté-là, à cette distance.
      if (genre === 'couronne') this.pieux.enCouronne(ou, OEIL, vers === HAUT ? undefined : { vers, a: force })
      else this.pieux.enBouquet(ou)
      this.gouttes.tacher([ou.x, ou.y, ou.z], [0, 1, 0], 18, 8)
    } else if (nom === 'eclair') this.flash.jaillir(ou, vers, force)
  }

  avancer({ anim, place, bras, cible, sol, oeil, dt }: Instant): void {
    this.sol = sol
    OEIL.copy(oeil.position)
    // L'ancienne forme rentre d'abord, la suivante pousse ensuite.
    if (this.montree === this.voulue && this.montree !== 'normale') this.jaillir(dt)
    else this.pousse = approcher(this.pousse, 0, dt / RENTRE)
    if (this.pousse <= 0 && this.montree !== this.voulue) {
      this.montree = this.voulue
      this.elan = 0
      this.lueur = LUEUR.depart
      this.lame.effacer()
      for (const tentacule of this.tentacules) tentacule.effacer()
      if (this.montree !== 'normale') for (const main of this.montree === 'lame' ? (['D'] as const) : (['G', 'D'] as const)) {
        const ici = OU.setFromMatrixPosition(this.corps.os(`main${main}`).matrixWorld)
        SENS.set(main === 'G' ? 1 : -1, 0.2, 0).applyAxisAngle(HAUT, this.corps.place.rotation.y)
        this.gicler(ici, SENS, 0.36)
        this.gouttes.eclater([ici.x, ici.y, ici.z], [SENS.x, SENS.y, SENS.z], 4, 10, sol)
      }
    }
    if (this.montree !== 'normale') {
      this.manches.couvrir('D', this.pousse < 0.9 ? TOUT_LE_BRAS : RESTE, GRIMPE)
      if (this.montree === 'tentacules') this.manches.couvrir('G', this.pousse < 0.9 ? TOUT_LE_BRAS : RESTE, GRIMPE)
    }
    this.lueur += dt * LUEUR.vite
    this.lame.avancer(this.montree === 'lame' ? this.pousse : 0, this.lueur, dt)
    const geste = bras ?? { anim, place }
    if (this.montree === 'tentacules') this.tentacules.forEach((tentacule) => tentacule.avancer(geste.anim, geste.place, cible, sol, Math.max(0, this.pousse), dt))
    const [gauche, droit] = this.tentacules.map(({ sorties }) => (sorties > SORTIES ? SANS_LE_BRAS : SANS_ENCRE)) as [number, number]
    this.corps.uniformes.uSansBras.value.set(gauche, droit)
    this.manches.avancer(dt)
    // Tant qu'il est tout en encre, elle goutte de lui.
    if (this.goutte && this.corps.tenue.noir && (this.fuite -= dt) <= 0) {
      this.fuite = 0.07
      const ici = OU.setFromMatrixPosition(this.corps.os(this.tirage() < 0.5 ? 'mainG' : 'mainD').matrixWorld)
      this.gouttes.semer([ici.x, ici.y, ici.z], [0, -0.5, 0], sol)
    }
    this.pieux.avancer(dt)
    for (const { eclat, ou } of this.eclats) eclat.avancer(ou.x, ou.y, ou.z, dt)
    this.flash.avancer(oeil, dt)
    this.gouttes.avancer(dt, oeil.position)
  }

  fermer(): void {
    this.bruits.fermer()
    this.corps.habiller({ noir: false, capuche: false })
  }

  private jaillir(dt: number): void {
    // Par petits pas : le ressort est raide, et une image peut être longue.
    const pas = Math.max(1, Math.ceil(dt * 240))
    for (let i = 0; i < pas; i++) {
      this.elan += ((1 - this.pousse) * RAIDEUR - this.elan * FREIN) * (dt / pas)
      this.pousse += this.elan * (dt / pas)
    }
  }

  private gicler(ou: THREE.Vector3, sens: THREE.Vector3, taille: number): void {
    const suivant = this.eclats[this.prochain]!
    this.prochain = (this.prochain + 1) % this.eclats.length
    suivant.ou.copy(ou)
    suivant.eclat.jaillir(sens, taille, 0.26, taille > 1.5 ? 0.45 : 1)
  }
}

const HAUT = new THREE.Vector3(0, 1, 0)
const [OU, SENS, OEIL] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
