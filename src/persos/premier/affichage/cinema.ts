import * as THREE from 'three'
import type { Perso } from '../../../affichage/perso'
import type { EffetsDeScene, Instant, OutilsDeScene, Signe } from '../../../affichage/scene-effets'
import { approcher, palier } from '../../../commun/maths'
import type { Evenement } from '../simulation/evenements'
import { BruitsDuPremier } from '../son/bruits'
import { type CorpsDuPremier, SANS_ENCRE } from './corps'
import { criniere } from './criniere'
import { Coulees } from './coulees'
import { Eclat } from './eclat'
import { Flash } from './flash'
import { Aspire } from './formes/aspire'
import { Cercle } from './formes/cercle'
import { Cocon } from './formes/cocon'
import { Lame } from './formes/lame'
import { Pieux } from './formes/pieux'
import { Porteur } from './formes/porteur'
import { Reflux } from './formes/reflux'
import { Surgissement } from './formes/surgissement'
import { type Cible, Tentacules } from './formes/tentacules'
import { Manches } from './manches'
import { Nappes } from './nappes'

/** Le ressort qui fait sortir sa lame ou ses tentacules, et le temps qu'ils mettent à rentrer : ceux de `formes/metamorphose.ts`. */
const [RAIDEUR, FREIN, RENTRE] = [420, 24, 0.1]
/** Jusqu'où l'encre couvre son bras pendant qu'ils sortent, puis après, et à quelle vitesse elle y grimpe. */
const [TOUT_LE_BRAS, GRIMPE, RESTE] = [0.7, 4.2, 0.45]
const [SANS_LE_BRAS, SORTIES] = [0.62, 0.25]
const LUEUR = { depart: -0.6, vite: 2.6 }
/** En combien de temps sa lame sort à côté de son tentacule, en secondes. */
const SORT_LA_LAME = 0.18
/** L'encre qui tombe de lui quand il apparaît dans sa dernière forme, en secondes. */
const DECOUVRE = 1.3

/**
 * Son encre dans une cinématique : la lame, les tentacules, les éclaboussures, les pieux, comme en combat, mais commandés par le scénario.
 * Les signaux : `forme` (genre : normale, lame, tentacules), `tenue` (genre : noir, capuche, humain), `gicle`, `gouttes`, `mare` (`force` : son rayon,
 * `nombre` : combien de secondes elle reste), `territoire` (sa dernière forme ; genre `deja` : il l'a depuis longtemps ; la forme `mixte` : la lame au bras droit, un tentacule au gauche),
 * `porte` (genre : lequel des trois ; `ou` le milieu de la voiture, `vers` sa longueur, `force` sorti du sol, `nombre` enroulé), `cocon` (genre : monte, bat, eclate ; `nombre` : en combien de secondes il se ferme), `deja` (genre : déjà sorti, comme un combat l'a laissé ; `force` : la grosseur), `aspire` (`nombre` secondes), `surgit`, `coule` (genre : la main, G ou D ; `force` : combien de secondes), `glisse` (`force` : combien de secondes
 * sa traînée le suit), `cercle` (genre : trace, deborde ; `ou` son milieu, `force` son rayon : la pointe de sa lame le dessine), `paroi` (une face où ses coulées s'écrasent), `reflux` (genre : revient, son encre de `force` mètres à la ronde remonte sur lui en `nombre` secondes ; part, elle s'arrache de lui et se jette dans le trou `ou`), `pieux`, `eclair`, `bruit`.
 */
export class EffetsDeSceneDuPremier implements EffetsDeScene {
  private readonly manches: Manches
  private readonly coulees: Coulees
  private readonly nappes: Nappes
  private readonly lame: Lame
  private readonly tentacules: readonly Tentacules[]
  private readonly pieux: Pieux
  private readonly flash: Flash
  private readonly eclats: { eclat: Eclat; ou: THREE.Vector3 }[]
  private readonly bruits: BruitsDuPremier
  private prochain = 0
  private voulue = 'normale'
  private montree = 'normale'
  private pousse = 0
  /** Sa lame, quand elle sort à côté d'un tentacule déjà là : de 0 à 1. */
  private lameSortie = 1
  private elan = 0
  private lueur = 2
  private sol = 0
  private fuite = 0
  private main: 'G' | 'D' = 'G'
  private readonly crins: ReturnType<typeof criniere>
  private readonly cocon: Cocon
  private readonly cercle: Cercle
  /** Les grands tentacules qui portent des voitures : voir le signal `porte`. */
  private readonly porteurs: readonly Porteur[]
  private readonly reflux: Reflux
  private goutte = 0
  private readonly aspire: Aspire
  private readonly surgis: Surgissement[]
  private prochainSurgi = 0
  /** L'encre qui monte vers lui : d'où, et depuis combien de temps sur combien. */
  private monte: { ou: THREE.Vector3; age: number; duree: number } | null = null
  private possede = false
  private depouille = Infinity

  constructor(
    outils: OutilsDeScene,
    private readonly corps: CorpsDuPremier,
  ) {
    const { loge, son } = outils
    this.manches = new Manches(corps)
    this.coulees = new Coulees(loge)
    this.nappes = new Nappes(loge)
    this.lame = new Lame(loge, corps as Perso)
    this.tentacules = [new Tentacules(loge, corps, 'G'), new Tentacules(loge, corps, 'D')]
    this.pieux = new Pieux(loge)
    this.flash = new Flash(loge)
    this.eclats = [0, 1, 2, 3].map(() => ({ eclat: new Eclat(loge), ou: new THREE.Vector3() }))
    this.bruits = new BruitsDuPremier(son)
    this.bruits.mouille = true
    // Sa crinière se mesure tant qu'il est au repos : avant sa première pose.
    this.crins = criniere(corps as Perso)
    this.cocon = new Cocon(loge)
    this.cercle = new Cercle(loge)
    // Trois pour les voitures, et un fin, pour la prendre par la cheville.
    this.porteurs = [1, 1, 1, 0.24].map((taille) => new Porteur(loge, taille))
    this.aspire = new Aspire(loge)
    this.reflux = new Reflux(loge)
    this.surgis = [0, 1, 2, 3, 4].map(() => new Surgissement(loge))
  }

  /** Déjà en forme, sans la voir sortir : pour un combat qui commence là où une scène l'a laissé. */
  enForme(genre: 'lame' | 'tentacules' | 'mixte'): void {
    this.voulue = this.montree = genre
    this.lameSortie = 1
    this.pousse = 1
    this.lueur = 2
    this.corps.habiller({ noir: true })
    // Ses bras sont déjà couverts : sinon l’encre y regrimpe, et sa manche violette apparaît un instant au raccord.
    this.manches.couvrir('D', RESTE, 1e6)
    if (genre !== 'lame') this.manches.couvrir('G', RESTE, 1e6)
  }

  /** Sa lame se gorge d'encre : `charge` de 0 à 1, et elle grandit de `grande`. */
  gorger(charge: number, grande: number): void {
    this.lame.charge = charge
    this.lame.grande = grande
  }

  /** Ses tentacules grossissent : tant de fois plus épaisses. */
  grossir(combien: number): void {
    for (const tentacule of this.tentacules) tentacule.epaisseur = combien
  }

  signal(nom: string, { ou, vers = HAUT, force = 1, nombre, genre = '', son }: Signe): void {
    if (nom === 'porte') {
      // La cheville : `vers` est là d'où il sort, et son axe va de là jusqu'à elle.
      const cheville = genre === '3'
      const axe = cheville ? AXE_PRIS.subVectors(ou!, vers).setY(0).normalize() : vers
      return this.porteurs[Number(genre)]?.poser(ou!, axe, this.sol, force, nombre ?? 0, 1 / 60, cheville ? vers : undefined)
    }
    if (son) this.bruits.reagir(son as unknown as Evenement)
    if (nom === 'forme') {
      if (genre !== this.voulue) this.bruits.reagir({ nom: 'forme', forme: genre, enFrappant: false } as unknown as Evenement)
      this.voulue = genre
    } else if (nom === 'tenue') this.corps.habiller(genre === 'noir' ? { noir: true } : genre === 'capuche' ? { capuche: true } : { noir: false, capuche: false })
    else if (nom === 'coule') this.verser(genre === 'G' ? 'G' : 'D', force)
    else if (nom === 'glisse') this.nappes.glisser(() => this.corps.place.position, force, 0.75, this.sol)
    if (nom === 'deja' && (genre === 'lame' || genre === 'tentacules' || genre === 'mixte')) {
      this.enForme(genre)
      this.grossir(force)
    }
    if (nom === 'territoire') {
      this.possede = genre !== 'non'
      this.corps.posseder(this.possede)
      this.depouille = genre === 'deja' ? DECOUVRE : 0
    } else if (nom === 'reflux' && genre === 'revient') this.reflux.revenir(this.corps.place.position, force, nombre ?? 3)
    else if (nom === 'reflux' && genre === 'part' && ou) this.reflux.partir(this.corps.place.position, ou)
    else if (nom === 'cocon' && genre === 'bat') this.cocon.battre()
    else if (nom === 'cocon' && genre === 'eclate') this.cocon.eclater()
    else if (nom === 'cercle' && genre === 'deborde') this.cercle.deborder()
    if (!ou) return
    // `ou` : un point de sa face ; `vers` : de quel côté elle regarde ; `force` : sa demi-largeur.
    if (nom === 'cercle') this.cercle.tracer(ou, force)
    else if (nom === 'cocon') this.cocon.monter(ou, nombre ?? 3)
    else if (nom === 'aspire') this.monte = { ou, age: 0, duree: nombre ?? 3 }
    else if (nom === 'surgit') this.surgis[this.prochainSurgi++ % this.surgis.length]!.jaillir(ou)
    else if (nom === 'paroi') this.coulees.paroi = { ou, vers, large: force }
    else if (nom === 'gicle') {
      this.gicler(ou, vers, force)
      this.coulees.gicler(ou, vers, force, Math.round(6 * force), this.sol)
    } else if (nom === 'gouttes') this.coulees.gicler(ou, vers, force, Math.ceil((nombre ?? 12) / 3), this.sol)
    else if (nom === 'mare') this.nappes.etaler(ou, force, nombre)
    else if (nom === 'pieux') {
      if (genre === 'couronne') this.pieux.enCouronne(ou, OEIL, vers === HAUT ? undefined : { vers, a: force })
      else this.pieux.enBouquet(ou)
      this.nappes.etaler(ou, 0.8, 4)
    } else if (nom === 'eclair') this.flash.jaillir(ou, vers, force)
  }

  private verser(main: 'G' | 'D', duree: number): void {
    const os = this.corps.os(`main${main}`)
    // Trois filets, qui partent du bout de ses doigts et s'écartent de lui.
    const dehors = new THREE.Vector3(main === 'G' ? 1 : -1, 0, 0).applyQuaternion(this.corps.place.quaternion)
    for (let i = 0; i < 3; i++) {
      const ou = new THREE.Vector3()
      const ecart = dehors.clone().multiplyScalar(0.35 + 0.65 * i)
      this.coulees.verser(() => ou.set(0, -0.05 - 0.02 * i, (i - 1) * 0.03).applyQuaternion(this.corps.place.quaternion).addScaledVector(dehors, 0.03).add(OU.setFromMatrixPosition(os.matrixWorld)), duree * (1 - 0.18 * i), this.sol, 0.034 - 0.007 * i, ecart)
    }
  }

  /** `chacun` : ce que vise le bras gauche, puis le droit, quand ils ne visent pas la même chose. */
  avancer({ anim, place, bras, cible, sol, oeil, dt }: Instant, chacun?: readonly [Cible | null, Cible | null]): void {
    this.sol = sol
    OEIL.copy(oeil.position)
    // De ses deux tentacules à sa dernière forme : le gauche reste, seul le droit cède sa place à la lame.
    if (this.montree === 'tentacules' && this.voulue === 'mixte') {
      this.montree = 'mixte'
      this.lameSortie = 0
      this.lueur = LUEUR.depart
      this.tentacules[1]!.effacer()
      const ici = OU.setFromMatrixPosition(this.corps.os('mainD').matrixWorld)
      SENS.set(-1, 0.2, 0).applyAxisAngle(HAUT, this.corps.place.rotation.y)
      this.coulees.gicler(ici, SENS, 0.7, 7, sol)
    }
    this.lameSortie = Math.min(1, this.lameSortie + dt / SORT_LA_LAME)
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
        this.coulees.gicler(ici, SENS, 0.5, 5, sol)
        this.verser(main, 0.4)
      }
    }
    if (this.montree !== 'normale') {
      this.manches.couvrir('D', this.pousse < 0.9 ? TOUT_LE_BRAS : RESTE, GRIMPE)
      if (this.montree !== 'lame') this.manches.couvrir('G', this.pousse < 0.9 ? TOUT_LE_BRAS : RESTE, GRIMPE)
    }
    this.lueur += dt * LUEUR.vite
    this.lame.avancer(this.montree === 'lame' ? this.pousse : this.montree === 'mixte' ? this.pousse * (1 - (1 - this.lameSortie) ** 3) : 0, this.lueur, dt)
    const geste = bras ?? { anim, place }
    // Dans sa dernière forme, seul le bras gauche est un tentacule : l'autre porte la lame.
    const tendus = this.montree === 'tentacules' ? this.tentacules : this.montree === 'mixte' ? this.tentacules.slice(0, 1) : []
    tendus.forEach((tentacule, i) => tentacule.avancer(geste.anim, geste.place, chacun ? chacun[i]! : cible, sol, Math.max(0, this.pousse), dt))
    const [gauche, droit] = this.tentacules.map(({ sorties }) => (sorties > SORTIES ? SANS_LE_BRAS : SANS_ENCRE)) as [number, number]
    this.corps.uniformes.uSansBras.value.set(gauche, droit)
    this.avancerLaMue(dt)
    this.cercle.avancer(this.montree === 'mixte' || this.montree === 'lame' ? this.lame.pointe : null, this.corps.place.position, dt)
    // Là où le trait s'écrit, l'encre gicle.
    if (this.cercle.ecrit && (this.goutte -= dt) <= 0) {
      this.goutte = 0.07
      this.coulees.gicler(this.cercle.tete, HAUT, 0.9, 4, sol)
    }
    this.manches.avancer(dt)
    // Tant qu'il est tout en encre, elle coule de ses mains, l'une après l'autre.
    if (this.corps.tenue.noir && (this.fuite -= dt) <= 0) {
      this.fuite = 0.45
      this.main = this.main === 'G' ? 'D' : 'G'
      this.verser(this.main, 0.3)
    }
    this.retomber(oeil, dt)
  }

  /** Lui n'est plus là : ses bras et sa lame disparaissent, et ce qu'il a lancé finit de retomber. */
  absent(oeil: THREE.PerspectiveCamera, sol: number, dt: number): void {
    this.sol = sol
    this.lame.effacer()
    for (const tentacule of this.tentacules) tentacule.effacer()
    this.retomber(oeil, dt)
  }

  private retomber(oeil: THREE.PerspectiveCamera, dt: number): void {
    this.pieux.avancer(dt)
    for (const { eclat, ou } of this.eclats) eclat.avancer(ou.x, ou.y, ou.z, dt)
    this.flash.avancer(oeil, dt)
    this.cocon.avancer(dt)
    for (const surgi of this.surgis) surgi.avancer(dt)
    this.coulees.avancer(dt, oeil.position)
    this.nappes.avancer(dt)
    this.reflux.avancer(dt)
  }

  fermer(): void {
    this.bruits.fermer()
    this.corps.posseder(false)
    this.corps.uniformes.uPossede.value = this.corps.uniformes.uNoirceur.value = 0
    this.corps.habiller({ noir: false, capuche: false })
  }

  /** La crinière vit, l'encre qui le couvrait retombe, et celle du sol monte vers lui. */
  private avancerLaMue(dt: number): void {
    if (this.possede) this.crins.avancer(dt)
    else this.crins.oublier()
    if (this.depouille !== Infinity) {
      this.depouille += dt
      this.corps.uniformes.uNoirceur.value = 1 - palier(0, DECOUVRE, this.depouille)
      this.corps.uniformes.uPossede.value = this.possede ? 1 : 0
    }
    const monte = this.monte
    if (!monte) return
    monte.age += dt
    if (monte.age >= monte.duree) {
      this.monte = null
      return this.aspire.effacer()
    }
    VERS_LUI.copy(monte.ou).setY(monte.ou.y + 0.9)
    this.aspire.monter(monte.ou, VERS_LUI, Math.min(1, (1.6 * monte.age) / monte.duree), dt)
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
const VERS_LUI = new THREE.Vector3()
const [OU, SENS, OEIL] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
const AXE_PRIS = new THREE.Vector3()
