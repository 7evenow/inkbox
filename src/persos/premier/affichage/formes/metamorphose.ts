import * as THREE from 'three'
import type { Camera } from '../../../../affichage/camera'
import type { Mannequins } from '../../../../affichage/mannequins'
import { type Perso, SANS_ENCRE, uniformesFondu } from '../../../../affichage/perso'
import type { Rendu } from '../../../../affichage/rendu'
import { angleCourt, approcher, borner, lisser, palier } from '../../../../commun/maths'
import type { Terrain } from '../../../../simulation/terrain'
import type { NomDeCharge, NomDeCoup } from '../../simulation/combat/coups'
import type { Forme } from '../../simulation/combat/formes'
import { type Etape, lire } from '../../simulation/combat/partition'
import type { Evenement } from '../../simulation/evenements'
import type { Main } from '../bras'
import { Eclat } from '../eclat'
import type { Gouttes } from '../gouttes'
import type { Manches } from '../manches'
import { Aspire } from './aspire'
import { Lame } from './lame'
import { OndesDEncre } from './ondes'
import { Paume } from './paume'
import { Pieux } from './pieux'
import { Poing } from './poing'
import { type Cible, Tentacules } from './tentacules'
import { Tourbillon } from './tourbillon'
import type { GestesDuPremier } from '../gestes'
import type { VueDuPremier } from '../vue'

/** Elle jaillit comme un ressort, un peu trop loin d'abord, et rentre en ce temps, en secondes. */
const [RAIDEUR, FREIN, RENTRE] = [420, 24, 0.1]
/** L'encre couvre son bras jusque-là avant qu'elle en sorte, à cette vitesse, puis y reste jusque-là. En mètres depuis le poignet, et en m/s. */
const [TOUT_LE_BRAS, GRIMPE, RESTE] = [0.7, 4.2, 0.45]
/** Changé en tentacules, on ne voit plus son bras jusque-là, une fois qu'elles en sont sorties de cette part. */
const [SANS_LE_BRAS, SORTIES] = [0.62, 0.25]
/** Quand sa forme crève sa peau, et quand ses tentacules claquent au sol, comme dans animations_formes.py. */
const [LAME_SORT, TENTACULES_SORTENT, CLAQUENT] = [0.36, 0.31, 0.64]
/** La lumière qui court sur le fil de la lame neuve. */
const LUEUR = { depart: -0.6, vite: 2.6 }
/** Pendant un coup, l'axe autour duquel tourne son bras droit : à sa gauche, vers le haut, devant. Le tranchant suit. */
const AXES: Partial<Record<NomDeCoup, THREE.Vector3>> = {
  'Lame taille': new THREE.Vector3(0, 1, 0),
  'Lame revers': new THREE.Vector3(0, -1, 0.35),
  'Lame fendoir': new THREE.Vector3(1, 0, 0),
  'Flaque lame': new THREE.Vector3(1, 0, 0),
  'Lame eclair': new THREE.Vector3(0, -1, 0),
  'Lame ruee': new THREE.Vector3(1, 0, 0),
  'Fouet lame': new THREE.Vector3(-0.7, 0.8, 0),
  'Chute lame': new THREE.Vector3(1, 0, 0),
  'Lame estoc': new THREE.Vector3(1, 0, 0),
  'Lame remonte': new THREE.Vector3(-1, 0.2, 0),
  'Lame hachure': new THREE.Vector3(0.6, 0.8, 0),
  'Lame vrille': new THREE.Vector3(0, 1, 0),
  'Lame moisson': new THREE.Vector3(0, 1, 0),
  'Lame guillotine': new THREE.Vector3(1, 0, 0),
  'Lame croissant': new THREE.Vector3(0, -1, 0.3),
  'Lame geyser': new THREE.Vector3(-1, 0, 0),
  'Lame air taille': new THREE.Vector3(-1, 0.8, 0),
  'Lame air vrille': new THREE.Vector3(0, -1, 0),
  'Lame air roue': new THREE.Vector3(1, 0, 0),
  'Lame plongeon': new THREE.Vector3(1, 0, 0),
  'Riposte croissant': new THREE.Vector3(-1, 0, 0),
  'Riposte cercle': new THREE.Vector3(0, -1, 0),
  'Final tempete': new THREE.Vector3(0, 1, 0),
  'Final couperet': new THREE.Vector3(1, 0, 0),
  'Final demesure': new THREE.Vector3(-1, 0, 0),
  'Final eclair': new THREE.Vector3(0, -1, 0),
}
/** Personne à frapper : elles visent devant lui, à cette distance et à cette hauteur. La pique traverse celui qu'elle touche, de tant. En mètres. */
const [DEVANT, POITRINE, TRAVERSE] = [3.4, 1.1, 1.25]
/** Celui qu'elles tiennent bouge avec elles. Après un autre coup, elles gardent leur but, là où elles l'ont touché. */
const TIENNENT: readonly string[] = ['Attrape', 'Harpon', 'Mitraille', 'Riposte belier', 'Riposte arrache', 'Riposte ras']
/** Dans ce coup, elles le prennent par les deux bouts : le gauche par la poitrine, le droit par les jambes. */
const PAR_LES_DEUX_BOUTS: readonly string[] = ['Final dechire']
const TRAVERSENT: readonly string[] = ['Pique', 'Mitraille', 'Riposte belier']
/** Dans ces coups, chaque bras se plante dans le sol : à cette distance sur le côté, et devant lui, en mètres. S'il part de là, il s'y plante dès le départ et n'en bouge plus. */
const PLANTES: Partial<Record<NomDeCoup, { cote: number; devant: number; dePartir?: boolean }>> = {
  Pieux: { cote: 0.2, devant: 0.72 },
  Couronne: { cote: 0.34, devant: 0.42 },
  'Flaque tentacules': { cote: 0.3, devant: 0.5 },
  Echasses: { cote: 0.8, devant: 1, dePartir: true },
  Fronde: { cote: 1.8, devant: 2.4, dePartir: true },
}
/** Tant qu'il charge, ils se replantent s'il vise ailleurs de plus que cet angle, en radians. */
const SE_REPLANTE = 0.4

/** Il charge : son arme grossit de cette part, puis d'un coup, comme un ressort, à fond. Lâchée, elle garde sa taille jusqu'à cette part du coup, après avoir touché. */
const GONFLE = { peu_a_peu: 0.72, raideur: 330, frein: 17, garde: 0.24 }
/** Dans ce finisher, sa lame n'en finit pas de grandir, par à-coups, puis rentre : à quelle part du geste, et combien de fois ce qu'elle prend chargée à fond. Interrompu, elle rentre à cette vivacité. */
const GEANTE: Partial<Record<NomDeCoup, readonly Etape[]>> = {
  'Final demesure': [[0.12, [0]], [0.2, [1.6], 'vif'], [0.24, [1.4]], [0.3, [3.4], 'vif'], [0.34, [3.1]], [0.42, [5.4], 'vif'], [0.48, [5]], [0.68, [5]], [0.81, [0], 'doux']],
}
const RETRECIT = 16
/** Dans cette charge, son arme est plantée dans le sol : l'encre y descend. Dans celle-là, il ne tient qu'à elle : rien n'y monte. */
const PLANTEE: NomDeCharge = 'Charge geyser'
const TENDUE: NomDeCharge = 'Charge fronde'
/** Ces coups-là fendent le sol en deux devant lui, à cette touche. Celui-là y laisse l'empreinte d'une main. */
const FENDENT: Partial<Record<NomDeCoup, number>> = { 'Lame guillotine': 0, 'Final couperet': 1, 'Final demesure': 0 }
const ECRASE: NomDeCoup = 'Paume'
/** Ce coup-là le lance comme une pierre. */
const LANCE: NomDeCoup = 'Fronde'
/** Dans le cyclone : quand le vent d'encre se lève, puis se défait. Comme dans animations_lourds_tentacules.py. */
const [SE_LEVE, SE_DEFAIT] = [[0.06, 0.5], [0.6, 0.8]] as const

/** Son bras droit devient une lame, ou ses deux bras des tentacules. Quand ses mains servent à autre chose, tout rentre un instant. */
export class Metamorphose {
  private readonly lame: Lame
  private readonly tentacules: readonly Tentacules[]
  private readonly pieux: Pieux
  private readonly ondes: OndesDEncre
  private readonly aspire: Aspire
  private readonly paume: Paume
  private readonly poing: Poing
  private readonly tourbillon: Tourbillon
  /** Combien son arme est gorgée d'encre, de 0 à 1, et à quelle vitesse elle grossit. */
  private gorgee = 0
  private gonfle = 0
  private readonly eclats: { eclat: Eclat; ou: THREE.Vector3 }[]
  private eclat = 0
  /** La forme à l'image, en retard sur celle du jeu : l'ancienne rentre d'abord. */
  private montree: Forme = 'normale'
  private pousse = 0
  private elan = 0
  private lueur = 2
  /** Elle vient d'être choisie, et n'est pas encore sortie. Et ses tentacules n'ont pas encore claqué au sol. */
  private neuve = false
  private levees = false
  /** Son coup lourd vient d'être chargé à fond. */
  private pleine = false
  /** Le coup qui vient de faire sortir ses pieux du sol. */
  private perce: NomDeCoup | null = null
  /** Sa lame vient de s'abattre dans le sol, ou sa main géante. */
  private fendu = false
  private ecrase = false
  /** L'élastique vient de lâcher : il s'envole. */
  private lance = false
  private readonly cible = uneCible()
  private readonly plantes: Readonly<Record<Main, ReturnType<typeof uneCible>>> = { G: uneCible(), D: uneCible() }
  /** Vers où il était tourné quand ses bras se sont plantés. */
  private plantesVers = 0
  /** Où en était son geste à l'image d'avant : plus loin qu'à celle-ci, c'est un nouveau coup. */
  private avant = Infinity

  constructor(
    rendu: Rendu,
    private readonly perso: Perso,
    private readonly mannequins: Mannequins,
    private readonly gouttes: Gouttes,
    private readonly manches: Manches,
    private readonly terrain: Terrain,
  ) {
    this.lame = new Lame(rendu, perso)
    this.tentacules = [new Tentacules(rendu, perso, 'G'), new Tentacules(rendu, perso, 'D')]
    this.pieux = new Pieux(rendu)
    this.ondes = new OndesDEncre(rendu, gouttes, terrain)
    this.aspire = new Aspire(rendu)
    this.paume = new Paume(rendu)
    this.poing = new Poing(rendu, perso, manches)
    this.tourbillon = new Tourbillon(rendu)
    this.eclats = [0, 1].map(() => ({ eclat: new Eclat(rendu), ou: new THREE.Vector3() }))
  }

  reagir(evenement: Evenement): void {
    if (evenement.nom === 'forme') this.neuve = evenement.forme !== 'normale'
    else if (evenement.nom === 'chargé') this.pleine = true
    else if (evenement.nom === 'touché' && (evenement.coup === 'Pieux' || evenement.coup === 'Couronne')) this.perce = evenement.coup
    else if (evenement.nom === 'lâché') this.lance = evenement.coup === LANCE
    else if (evenement.nom === 'sol fendu') this.fendu = this.ecrase = true
    else if (evenement.nom === 'touché' || evenement.nom === 'paré') {
      this.fendu ||= FENDENT[evenement.coup] === (evenement.nom === 'touché' ? evenement.rang : 0)
      this.ecrase ||= evenement.coup === ECRASE
    }
    else if (evenement.nom === 'retour') this.effacer()
  }

  /** Ce qui frappe à la place de sa main, et sa direction. Faux s'il a sa main. */
  prendre(bout: THREE.Vector3, long: THREE.Vector3, main: Main = 'D'): boolean {
    if (main === 'G' && this.poing.sorti) {
      bout.copy(this.poing.milieu)
      long.copy(HAUT)
      return true
    }
    if (this.pousse <= 0) return false
    if (this.montree === 'lame') {
      if (main === 'G') return false
      const { pointe, milieu } = this.lame
      bout.addVectors(pointe, milieu).multiplyScalar(0.5)
      long.subVectors(pointe, milieu).normalize()
      return true
    }
    bout.copy(this.tentacules[main === 'G' ? 0 : 1]!.bout)
    long.set(0, 1, 0)
    return true
  }

  /** À appeler une fois sa pose et celles des mannequins choisies. */
  avancer(vue: VueDuPremier, gestes: GestesDuPremier, camera: Camera, dt: number): void {
    const { nom, place } = gestes.enCours
    const disparu = vue.liquide || vue.mouvement === 'dash'
    if (disparu) this.rentrer(vue.forme)
    const sort = this.montree === vue.forme && !gestes.mainsOccupees && !(nom === 'Lame pousse' && place < LAME_SORT) && !(nom === 'Tentacules poussent' && place < TENTACULES_SORTENT)
    if (sort && this.montree !== 'normale') this.jaillir(vue, camera, dt)
    else this.pousse = approcher(this.pousse, 0, dt / RENTRE)
    if (this.pousse <= 0 && this.montree !== vue.forme) this.rentrer(vue.forme)

    this.encrer(vue.forme, nom.includes('pousse'))
    this.lueur += dt * LUEUR.vite
    this.lame.axe = (['coup', 'finisher'].includes(vue.mouvement) && AXES[vue.frappe.nom]) || null
    this.lame.charge = vue.mouvement === 'coup' ? vue.frappe.charge : 0
    this.gorger(vue, dt)
    this.lame.avancer(this.montree === 'lame' ? this.pousse : 0, this.lueur, dt)
    this.paume.avancer(vue, this.gorgee, (x, z) => this.solSous(vue, x, z), dt)
    this.poing.avancer(vue, dt)
    this.fouetter(vue, nom, place, dt)
    this.tourner(vue, dt)
    if (this.pleine) this.luire(vue, camera)
    this.aspirer(vue, dt)
    if (this.fendu) this.fendre(vue)
    if (this.ecrase) this.imprimer(vue, camera)
    if (this.lance) this.decoller(vue)
    this.ondes.avancer(vue, camera, dt)
    if (this.perce) this.percer(this.perce, vue, camera)
    this.pieux.avancer(dt)
    if (nom === 'Tentacules poussent' && place >= CLAQUENT && this.levees) this.claquer(vue, camera)
    for (const { eclat, ou } of this.eclats) eclat.avancer(ou.x, ou.y, ou.z, dt)
  }

  effacer(): void {
    this.rentrer('normale')
    this.neuve = this.fendu = this.ecrase = this.lance = false
    this.perce = null
    this.pieux.effacer()
    this.ondes.effacer()
    this.aspire.effacer()
    this.paume.effacer()
    this.poing.effacer()
    this.tourbillon.effacer()
    for (const { eclat } of this.eclats) eclat.effacer()
  }

  /** L'encre s'accumule dans son arme tant qu'il charge. Elle la quitte une fois le coup porté. */
  private gorger({ mouvement, frappe: { nom, charge, retenu, place, contacts } }: VueDuPremier, dt: number): void {
    const garde = mouvement === 'coup' && charge > 0 && (retenu !== null || place < contacts[0]! + GONFLE.garde)
    const voulu = !garde ? 0 : charge >= 1 ? 1 : charge * GONFLE.peu_a_peu
    const pas = Math.max(1, Math.ceil(dt * 240))
    for (let i = 0; i < pas; i++) {
      this.gonfle += ((voulu - this.gorgee) * GONFLE.raideur - this.gonfle * GONFLE.frein) * (dt / pas)
      this.gorgee += this.gonfle * (dt / pas)
    }
    const tailles = mouvement === 'finisher' && GEANTE[nom]
    this.lame.geante = tailles ? lire(tailles, place)[0]! : lisser(this.lame.geante, 0, RETRECIT, dt)
    this.lame.grande = Math.max(0, this.gorgee)
    for (const tentacule of this.tentacules) tentacule.gorgee = Math.max(0, this.gorgee)
  }

  /** L'encre du sol monte jusqu'à son arme. Plantée, c'est elle qui coule dans le sol. */
  private aspirer(vue: VueDuPremier, dt: number): void {
    const { mouvement, frappe: { charge, retenu }, x, y, z, cap } = vue
    if (mouvement !== 'coup' || !retenu || retenu === TENDUE || !this.prendre(OU, SENS)) return this.aspire.effacer()
    const part = borner(charge, 0, 1)
    if (retenu !== PLANTEE) return this.aspire.monter(SENS.set(x, y, z), OU, part, dt)
    // Là où sa lame entre dans le sol. Pas encore plantée, l'encre attend.
    if (SENS.y > -0.2 || OU.y > y + 0.2) return this.aspire.effacer()
    this.aspire.ramper(OU.addScaledVector(SENS, (y - OU.y) / SENS.y), cap, part, dt)
  }

  /** Sa lame s'est abattue jusque dans le sol : il s'ouvre en deux devant lui. */
  private fendre(vue: VueDuPremier): void {
    this.fendu = false
    if (vue.frappe.nom in FENDENT) this.ondes.fendre(vue)
  }

  /** Sa main géante s'est abattue : l'encre gicle tout autour, et le sol en garde l'empreinte. */
  private imprimer({ y, frappe: { nom, charge } }: VueDuPremier, camera: Camera): void {
    this.ecrase = false
    if (nom !== ECRASE || !this.paume.sortie) return
    const plein = charge >= 1
    const ou = this.paume.empreinte
    this.eclabousser(OU.copy(ou).setY(ou.y + 0.02), HAUT, plein ? 2.6 : 1.5, 0.24)
    this.gouttes.eclater([ou.x, ou.y + 0.15, ou.z], [0, 1, 0], plein ? 6 : 4, plein ? 24 : 14, y)
    this.paume.marquer((point, taille) => this.gouttes.marquer([point.x, ou.y + 0.012, point.z], [0, 1, 0], taille))
    camera.secouer(1)
  }

  /** Lancé par ses tentacules, il laisse une gerbe derrière lui, et ils s'arrachent du sol. */
  private decoller({ x, y, z, cap }: VueDuPremier): void {
    this.lance = false
    this.eclabousser(OU.set(x, y + 0.02, z), SENS.set(-Math.sin(cap), 0.7, -Math.cos(cap)), 1.1)
    this.gouttes.tacher([x, y + 0.02, z], [0, 1, 0], 12)
    for (const main of ['G', 'D'] as const) {
      const { vise } = this.plantes[main]
      this.gouttes.tacher([vise.x, vise.y + 0.02, vise.z], [0, 1, 0], 6)
      this.gouttes.eclater([vise.x, vise.y + 0.05, vise.z], [0, 1, 0], 4, 8, vise.y)
    }
  }

  /** Le vent d'encre du cyclone se lève autour de lui, puis se défait quand il jette tout le monde. */
  private tourner({ mouvement, frappe: { nom, retenu, place }, x, y, z }: VueDuPremier, dt: number): void {
    if (mouvement !== 'coup' || nom !== 'Cyclone' || retenu) return this.tourbillon.effacer()
    this.tourbillon.avancer(x, y, z, palier(SE_LEVE[0], SE_LEVE[1], place), palier(SE_DEFAIT[0], SE_DEFAIT[1], place), dt)
  }

  /** Tout a disparu : la suivante peut pousser. */
  private rentrer(suivante: Forme): void {
    this.montree = suivante
    this.pousse = this.elan = 0
    this.lame.effacer()
    for (const tentacule of this.tentacules) tentacule.effacer()
  }

  private jaillir({ y }: VueDuPremier, camera: Camera, dt: number): void {
    // Par petits pas : le ressort est raide, et une image peut être longue.
    const pas = Math.max(1, Math.ceil(dt * 240))
    for (let i = 0; i < pas; i++) {
      this.elan += ((1 - this.pousse) * RAIDEUR - this.elan * FREIN) * (dt / pas)
      this.pousse += this.elan * (dt / pas)
    }
    if (!this.neuve) return
    this.neuve = false
    this.lueur = LUEUR.depart
    this.levees = this.montree === 'tentacules'
    for (const main of this.montree === 'lame' ? (['D'] as const) : (['G', 'D'] as const)) {
      const ou = OU.setFromMatrixPosition(this.perso.os(`main${main}`).matrixWorld)
      // Petites : plus grandes, elles cacheraient son épaule.
      SENS.set(main === 'G' ? 1 : -1, 0.2, 0).applyAxisAngle(HAUT, this.perso.place.rotation.y)
      this.eclabousser(ou, SENS, 0.36)
      this.gouttes.eclater([ou.x, ou.y, ou.z], [SENS.x, SENS.y, SENS.z], 4, 10, y)
    }
    camera.secouer(0.35)
  }

  /** À fond : un éclat court sur le fil, et l'encre en trop gicle de son arme. */
  private luire({ y }: VueDuPremier, camera: Camera): void {
    this.pleine = false
    this.lueur = LUEUR.depart
    if (!this.prendre(OU, SENS)) return
    this.eclabousser(OU, SENS, 0.5)
    this.gouttes.eclater([OU.x, OU.y, OU.z], [0, 1, 0], 4, 12, y)
    camera.secouer(0.4)
  }

  /** Ses bras ressortent du sol : sous celui qu'il frappe, ou tout autour de lui. */
  private percer(coup: NomDeCoup, vue: VueDuPremier, camera: Camera): void {
    this.perce = null
    const autre = vue.mannequins[vue.frappe.cible]
    const { x, z } = coup === 'Couronne' || !autre ? vue : autre
    const ou = OU.set(x, this.solSous(vue, x, z), z)
    if (coup === 'Couronne') this.pieux.enCouronne(ou, camera.oeil.position)
    else this.pieux.enBouquet(ou)
    // Autour de lui, elle reste basse : elle ne doit pas le cacher.
    if (coup === 'Couronne') this.eclabousser(ou.setY(ou.y + 0.02), HAUT, 1.8, 0.3)
    else this.eclabousser(ou.setY(ou.y + 0.02), HAUT, 1)
    this.gouttes.tacher([ou.x, ou.y, ou.z], [0, 1, 0], 18)
    this.gouttes.eclater([ou.x, ou.y + 0.1, ou.z], [0, 1, 0], 7, 20, ou.y)
    camera.secouer(1)
  }

  private solSous({ y }: VueDuPremier, x: number, z: number): number {
    return this.terrain.sol(x, z, 0.2, y + 0.5)?.hauteur ?? y
  }

  private claquer({ y }: VueDuPremier, camera: Camera): void {
    this.levees = false
    for (const { bout } of this.tentacules) {
      this.eclabousser(OU.set(bout.x, y + 0.02, bout.z), HAUT, 0.32)
      this.gouttes.tacher([bout.x, y + 0.02, bout.z], [0, 1, 0], 7)
      this.gouttes.eclater([bout.x, y + 0.02, bout.z], [0, 1, 0], 4, 12, y)
    }
    camera.secouer(0.7)
  }

  private eclabousser(ou: THREE.Vector3, sens: THREE.Vector3, taille: number, aplati = 1): void {
    const suivant = this.eclats[this.eclat]!
    this.eclat = (this.eclat + 1) % this.eclats.length
    suivant.ou.copy(ou)
    suivant.eclat.jaillir(sens, taille, 0.22, aplati)
  }

  /** Son bras reste couvert d'encre, même quand tout est rentré. Remplacé par des tentacules, il ne se voit plus. */
  private encrer(forme: Forme, naissante: boolean): void {
    if (forme !== 'normale') {
      this.manches.couvrir('D', naissante ? TOUT_LE_BRAS : RESTE, GRIMPE)
      if (forme === 'tentacules') this.manches.couvrir('G', naissante ? TOUT_LE_BRAS : RESTE, GRIMPE)
    }
    const [gauche, droit] = this.tentacules.map(({ sorties }) => (sorties > SORTIES ? SANS_LE_BRAS : SANS_ENCRE)) as [number, number]
    uniformesFondu.uSansBras.value.set(gauche, droit)
  }

  private fouetter(vue: VueDuPremier, nom: string, place: number, dt: number): void {
    if (this.montree !== 'tentacules') return
    const cible = ['coup', 'écrasement', 'finisher'].includes(vue.mouvement) ? this.viser(vue) : null
    const sol = this.terrain.sol(vue.x, vue.z, 0.2, vue.y + 0.5)?.hauteur ?? vue.y - 50
    const part = vue.frappe.place < this.avant
    this.avant = cible ? vue.frappe.place : Infinity
    this.tentacules.forEach((tentacule, n) => tentacule.avancer(nom, place, cible && this.planter(vue, n === 0 ? 'G' : 'D', cible, part), sol, Math.max(0, this.pousse), dt))
  }

  /** Le point du sol où ce bras se plante, si son coup le veut. Sinon, la même cible que l'autre. `part` : son coup vient de partir. */
  private planter(vue: VueDuPremier, main: Main, cible: Cible, part: boolean): Cible {
    if (this.paume.sortie) return this.paume.prises[main]
    if (main === 'D' && PAR_LES_DEUX_BOUTS.includes(vue.frappe.nom)) return this.viserLesJambes(vue.frappe.cible) ?? cible
    const plante = PLANTES[vue.frappe.nom]
    if (!plante) return cible
    const { vise, debout } = this.plantes[main]
    const ailleurs = vue.frappe.retenu !== null && Math.abs(angleCourt(vue.cap - this.plantesVers)) > SE_REPLANTE
    if (!part && !ailleurs && (plante.dePartir || vue.frappe.touche)) return this.plantes[main]
    // Le gauche se plante d'abord : le droit suit au même instant.
    if (main === 'D') this.plantesVers = vue.cap
    const cote = main === 'G' ? plante.cote : -plante.cote
    const [sin, cos] = [Math.sin(vue.cap), Math.cos(vue.cap)]
    const [x, z] = [vue.x + sin * plante.devant + cos * cote, vue.z + cos * plante.devant - sin * cote]
    vise.set(x, this.solSous(vue, x, z), z)
    debout.copy(HAUT)
    return this.plantes[main]
  }

  /** Autour de ses deux cuisses. */
  private viserLesJambes(cible: number): Cible | null {
    if (cible < 0) return null
    const { vise, debout } = this.plantes.D
    const corps = this.mannequins.jambesDe(cible)
    vise.setFromMatrixPosition(corps.os('molletG').matrixWorld).add(OU.setFromMatrixPosition(corps.os('molletD').matrixWorld)).multiplyScalar(0.5)
    debout.setFromMatrixPosition(corps.os('bassin').matrixWorld).sub(vise)
    vise.addScaledVector(debout, 0.5)
    debout.normalize()
    return this.plantes.D
  }

  private viser({ x, y, z, cap, mouvement, frappe, mannequins }: VueDuPremier): Cible {
    const { vise, debout } = this.cible
    if (frappe.touche && mouvement !== 'finisher' && !TIENNENT.includes(frappe.nom)) return this.cible
    const quelquUn = mannequins[frappe.cible]
    if (!quelquUn) {
      debout.copy(HAUT)
      vise.set(x + Math.sin(cap) * DEVANT, y + POITRINE, z + Math.cos(cap) * DEVANT)
      return this.cible
    }
    const corps = this.mannequins.corpsDe(frappe.cible)
    vise.setFromMatrixPosition(corps.os('torse').matrixWorld)
    debout.setFromMatrixPosition(corps.os('tete').matrixWorld).sub(vise).normalize()
    vise.addScaledVector(debout, -0.05)
    if (!TRAVERSENT.includes(frappe.nom)) return this.cible
    const loin = Math.hypot(vise.x - x, vise.z - z) || 1
    vise.set(vise.x + ((vise.x - x) / loin) * TRAVERSE, Math.max(vise.y, quelquUn.y + 1) + 0.12, vise.z + ((vise.z - z) / loin) * TRAVERSE)
    return this.cible
  }
}

const HAUT = new THREE.Vector3(0, 1, 0)
const uneCible = (): { vise: THREE.Vector3; debout: THREE.Vector3 } => ({ vise: new THREE.Vector3(), debout: new THREE.Vector3(0, 1, 0) })
const [OU, SENS] = [new THREE.Vector3(), new THREE.Vector3()]
