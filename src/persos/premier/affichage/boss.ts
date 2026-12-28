import * as THREE from 'three'
import type { ImagesDeBoss } from '../../../affichage/boss/images'
import type { Moule } from '../../../affichage/moule'
import type { OutilsDeScene } from '../../../affichage/scene-effets'
import type { VueDeMannequin } from '../../../affichage/vue'
import { Acteur } from '../../../cinematique/acteur'
import { borner } from '../../../commun/maths'
import type { CombatDeBoss } from '../../../simulation/boss/combat'
import { type Danger, front } from '../../../simulation/boss/dangers'
import { FRAPPE_APRES } from '../../../simulation/boss/encre'
import type { VoitureLancee } from '../../../simulation/boss/voiture-lancee'
import type { Clone } from '../../../simulation/boss/clone'
import type { Onde } from '../simulation/combat/ondes'
import { EffetsDeSceneDuPremier } from './cinema'
import { CorpsDuPremier } from './corps'
import { EncreDuToit } from './encre-du-toit'
import { Croissant } from './formes/croissant'
import { Etreinte } from './formes/etreinte'
import { Geyser } from './formes/geyser'
import { Pieux } from './formes/pieux'
import { Surgissement } from './formes/surgissement'

/** Ses gestes en boss : tous sont dans son modèle. */
const GESTES = ['Repos', 'Marche', 'Lame en course', 'Garde lame', 'Encaisse', 'Lame taille', 'Lame revers', 'Lame fendoir', 'Charge croissant', 'Lame croissant', 'Charge geyser', 'Lame geyser', 'Charge guillotine', 'Lame ruee', 'Garde tentacules', 'Tentacules en course', 'Tentacules poussent', 'Fouette', 'Fouette revers', 'Claque', 'Pieux', 'Mitraille', 'Harpon', 'Couronne', 'Echasses']
/** Ceux-là tournent en boucle : leur moment est le sien, à l'image. */
const EN_BOUCLE = ['Repos', 'Marche', 'Lame en course', 'Garde lame', 'Garde tentacules', 'Tentacules en course']
/** Il passe d'un geste au suivant en ce temps, en secondes. Un coup reçu le secoue pendant celui-ci. */
const [FONDU, SURSAUT] = [0.11, 0.26]
/** Sa lame de boss est plus grande que la sienne : de cette part de ce qu'elle peut grandir. Et ses pieux, de tant de fois. */
const [GRANDE_LAME, GRANDS_PIEUX] = [0.7, 1.3]
/** Sous ses petits cercles, ils restent bas : il y en a plusieurs à la fois, ils ne doivent pas boucher la vue. */
const PETITS_PIEUX = 0.65
/** Les rayons de son cercle de pics : le grand, puis les petits, sous ce rayon en mètres. */
const [RAYONS, PETITS_RAYONS, PETIT] = [9, 6, 3.5]
/** Ses tentacules, en boss, sont tant de fois plus épaisses que les siennes. */
const GROS_BRAS = 2.3
/** Ce que claque chaque attaque aux tentacules en partant. */
const BRUITS = { arc: 'Fouette', javelot: 'Harpon', saisie: 'Harpon' } as const
/** Le bout d'un bras qui balaie lâche de l'encre tous les tant, en secondes. */
const UNE_GICLEE = 0.04
/** La longueur d'une rangée de pieux d'un seul tenant, en mètres : au-delà, une autre la prolonge. */
const RANGEE = 11
/** Sous le sol, son encre laisse une flaque tous les tant de mètres. */
const UNE_FLAQUE = 0.45
/** Parti, son encre se referme sur lui à ce moment, puis on ne le voit plus, en secondes. */
const [AVALE, DISPARU] = [1.1, 1.3]
const HAUT = new THREE.Vector3(0, 1, 0)

/** Une grosse attaque à l'image : son croissant, ou ses rangées de pieux. */
interface Suivie {
  readonly danger: Danger
  readonly croissant: Croissant | null
  readonly rangees: Geyser[]
  partie: boolean
  /** Arrivée au bout : ses pics ont tous pu sortir. */
  close: boolean
}

/** Il a autant de doubles au plus. */
const DOUBLES = 3
/** Pendant qu'il se dédouble, l'éclair montre ses cheveux blancs ce temps-là, en secondes. */
const TRAHI = 0.45

/** Un double à l'image : son corps à lui, son bras et sa lame. */
interface Double {
  readonly acteur: Acteur
  readonly effets: EffetsDeSceneDuPremier
  clone: Clone | null
  creve: boolean
  phase: number
}

/** Lui, en boss : son corps d'encre et sa lame, comme dans la scène du toit, et ses grandes attaques qui traversent tout. */
export class ImagesDuTraitre implements ImagesDeBoss {
  private readonly acteur: Acteur
  private readonly effets: EffetsDeSceneDuPremier
  private readonly croissants: Croissant[]
  private readonly rangees: Geyser[]
  private suivies: Suivie[] = []
  /** Un bouquet de pieux au milieu de chaque petit cercle. */
  private readonly bouquets: Pieux[]
  private prochainBouquet = 0
  /** Les grands tentacules qui jaillissent du sol. */
  private readonly surgis: Surgissement[]
  private prochainSurgi = 0
  /** La dernière flaque de sa traînée. */
  private readonly trace = new THREE.Vector3()
  private enTentacules = false
  private enDerniereForme = false
  private readonly encre: EncreDuToit
  /** Là où l'encre tient le perso, et si le tentacule est déjà sorti. */
  private prise: { ou: THREE.Vector3; frappe: boolean } | null = null
  private readonly etreinte: Etreinte
  private readonly doubles: Double[]
  private voiture: VoitureLancee | null = null
  /** Juché : ses deux bras redeviennent des tentacules, le temps des échasses. */
  private surEchasses = false
  private blanc = true
  private pluie = 0
  private tirage = 0
  private giclee = 0
  private geste = ''
  private phase = 0
  /** La hauteur du toit. */
  private sol = 0
  private avalee = false
  private sursaut = 0
  private fondu = false
  private readonly cacher: () => void

  constructor(
    private readonly outils: OutilsDeScene,
    moule: Moule,
  ) {
    const { loge } = outils
    this.acteur = new Acteur(loge, { moule, figurant: (prepare) => ({ corps: new CorpsDuPremier(prepare) }) }, { animations: new Map(), infos: {} }, GESTES)
    this.effets = new EffetsDeSceneDuPremier(outils, this.acteur.figurant.corps as CorpsDuPremier)
    this.effets.enForme('lame')
    this.croissants = [0, 1, 2].map(() => new Croissant(loge))
    this.rangees = Array.from({ length: 48 }, () => new Geyser(loge))
    this.bouquets = [0, 1, 2, 3].map(() => new Pieux(loge))
    this.surgis = Array.from({ length: 6 }, () => new Surgissement(loge))
    this.encre = new EncreDuToit(loge)
    this.etreinte = new Etreinte(loge)
    this.doubles = Array.from({ length: DOUBLES }, () => {
      const acteur = new Acteur(loge, { moule, figurant: (prepare) => ({ corps: new CorpsDuPremier(prepare) }) }, { animations: new Map(), infos: {} }, GESTES)
      const effets = new EffetsDeSceneDuPremier(outils, acteur.figurant.corps as CorpsDuPremier)
      effets.enForme('lame')
      acteur.visible = false
      return { acteur, effets, clone: null, creve: false, phase: 0 }
    })
    this.cacher = () => (this.acteur.visible = false)
    this.acteur.visible = true
  }

  avancer(combat: CombatDeBoss, lui: VueDeMannequin, oeil: THREE.PerspectiveCamera, dt: number, elle: (os: string) => THREE.Vector3): void {
    const { definition: { arene }, boss, depuisLaFin } = combat
    this.sol = arene.y
    if (depuisLaFin !== null) this.partir(depuisLaFin, lui)
    else if (this.avalee) {
      this.avalee = false
      this.acteur.visible = true
    }
    this.jouer(combat, lui, dt)
    for (const bouquet of this.bouquets) bouquet.avancer(dt)
    for (const surgi of this.surgis) surgi.avancer(dt)
    this.changer(combat, lui)
    if (this.enDerniereForme) this.echasses(combat)
    this.encre.avancer(combat.encre, arene, dt)
    this.agripper(combat)
    this.etreinte.avancer(combat.encre?.prise ? elle : null, arene.y, lui.cap, dt)
    this.dedoubler(combat, oeil, dt)
    this.pleuvoir(combat, oeil, dt)
    this.suivreLaVoiture(combat)
    this.seFondre(boss.fondu, lui)
    // Un coup l'atteint : son encre gicle.
    if (boss.sursaut > this.sursaut + 0.05) this.effets.signal('gicle', { ou: new THREE.Vector3(lui.x, lui.y + 1.15, lui.z), vers: new THREE.Vector3(-Math.sin(lui.cap), 0.4, -Math.cos(lui.cap)), force: boss.ouvert ? 0.55 : 0.3 })
    this.sursaut = boss.sursaut
    const { anim, place } = this.moment(boss.sursaut, lui, dt)
    const charge = anim.startsWith('Charge') ? place : 0
    this.effets.gorger(charge, GRANDE_LAME + (anim.startsWith('Charge') ? place : anim === 'Lame croissant' || anim === 'Lame geyser' ? borner(1 - 2 * place, 0, 1) : 0))
    if (!this.acteur.visible) return this.effets.absent(oeil, arene.y, dt)
    const { bras } = combat
    const [gauche, droit] = (bras?.vers ?? []).map((vers) => vers && { vise: new THREE.Vector3(vers.x, vers.y, vers.z), debout: HAUT })
    this.effets.avancer({ anim, place, bras: bras && { anim: bras.geste, place: bras.place }, cible: null, sol: arene.y, oeil, dt }, bras ? [gauche ?? null, droit ?? null] : undefined)
    this.gicler(combat, dt)
  }

  /** À la seconde phase, sa lame rentre et ses tentacules percent. */
  private changer(combat: CombatDeBoss, lui: VueDeMannequin): void {
    if (combat.phase >= 2) return this.changerEncore(combat, lui)
    if (this.enTentacules || combat.phase === 0 || (lui.geste !== 'Tentacules poussent' && combat.boss.hors)) return
    this.enTentacules = true
    this.effets.signal('forme', { genre: 'tentacules' })
    this.effets.grossir(GROS_BRAS)
    this.effets.signal('mare', { ou: new THREE.Vector3(lui.x, lui.y, lui.z), force: 1.8, nombre: 4 })
    this.effets.signal('pieux', { ou: new THREE.Vector3(lui.x, lui.y, lui.z), genre: 'couronne' })
    this.effets.signal('eclair', { ou: new THREE.Vector3(lui.x, lui.y + 1.2, lui.z), vers: HAUT, force: 2 })
    this.outils.secouer(0.9)
  }

  /** Sa dernière forme, celle de la mue : la crinière et les griffes, la lame à droite, un tentacule à gauche. */
  private changerEncore(combat: CombatDeBoss, lui: VueDeMannequin): void {
    // Sans la scène, il disparaît d'abord dans son encre : c'est là qu'il change.
    if (this.enDerniereForme || (combat.boss.hors && !combat.boss.fondu && lui.geste !== 'Couronne')) return
    if (combat.boss.fondu) return
    this.enDerniereForme = true
    this.effets.signal('territoire', { genre: 'oui' })
    this.effets.signal('forme', { genre: 'mixte' })
    this.effets.grossir(GROS_BRAS)
    this.effets.signal('mare', { ou: new THREE.Vector3(lui.x, lui.y, lui.z), force: 2.4, nombre: 4 })
    this.outils.secouer(0.6)
  }

  /** L'encre le tient : des pointes autour de ses chevilles, puis un tentacule qui jaillit là. */
  private agripper({ encre }: CombatDeBoss): void {
    const prise = encre?.prise
    if (!prise) {
      this.prise = null
      return
    }
    if (!this.prise) {
      this.prise = { ou: new THREE.Vector3(prise.x, this.sol, prise.z), frappe: false }
      this.effets.signal('mare', { ou: this.prise.ou, force: 1.1, nombre: 3 })
      this.effets.signal('gouttes', { ou: this.prise.ou, vers: HAUT, force: 1.3, nombre: 24 })
      this.effets.signal('bruit', { son: { nom: 'lâché', plein: true, coup: 'Fouette' } })
      this.outils.secouer(0.5)
    }
    if (this.prise.frappe || prise.depuis < FRAPPE_APRES - 0.3) return
    this.prise.frappe = true
    this.surgis[this.prochainSurgi++ % this.surgis.length]!.jaillir(this.prise.ou)
  }

  /** Juché, ses deux bras le portent ; redescendu, il retrouve sa lame. */
  private echasses({ bras }: CombatDeBoss): void {
    const juche = bras?.geste === 'Boss echasses'
    if (juche === this.surEchasses) return
    this.surEchasses = juche
    this.effets.signal('forme', { genre: juche ? 'tentacules' : 'mixte' })
  }

  /** Ses doubles. Tous en encre noire : seul l'éclair montre la crinière blanche du vrai. */
  private dedoubler(combat: CombatDeBoss, oeil: THREE.PerspectiveCamera, dt: number): void {
    const { clones } = combat
    for (const [i, double] of this.doubles.entries()) {
      const clone = clones[i] ?? null
      if (clone !== double.clone) {
        double.clone = clone
        if (clone) {
          double.effets.signal('forme', { genre: 'mixte' })
          double.effets.grossir(GROS_BRAS)
        }
      }
      const la = clone !== null && clone.creve === null
      if (clone && la === double.creve) {
        // Il paraît ou se défait dans une gerbe d'encre.
        const ou = new THREE.Vector3(clone.x, this.sol, clone.z)
        this.effets.signal('gouttes', { ou: ou.clone().setY(this.sol + 1), vers: HAUT, force: 1.6, nombre: 30 })
        this.effets.signal('mare', { ou, force: 1.4, nombre: 4 })
      }
      double.creve = !la && clone !== null
      double.acteur.visible = la
      if (!la) {
        double.effets.absent(oeil, this.sol, dt)
        continue
      }
      const anim = clone.geste || 'Garde lame'
      let place = clone.placeDuGeste
      if (EN_BOUCLE.includes(anim)) place = double.phase = (double.phase + dt / double.acteur.allure(anim).duree) % 1
      const corps = double.acteur.figurant.corps
      corps.place.position.set(clone.x, clone.y, clone.z)
      corps.place.rotation.y = clone.cap
      double.acteur.jouer({ anim, place, fondu: FONDU }, null, null, dt, anim === 'Lame ruee' ? null : clone.y)
      double.effets.avancer({ anim, place, bras: null, cible: null, sol: this.sol, oeil, dt })
    }
    // Le vrai se fond parmi eux, jusqu'au prochain éclair.
    const blanc = !clones.length || combat.foudre < TRAHI
    if (this.enDerniereForme && blanc !== this.blanc) {
      this.blanc = blanc
      const corps = this.acteur.figurant.corps as CorpsDuPremier
      corps.posseder(blanc)
      corps.uniformes.uPossede.value = blanc ? 1 : 0
    }
  }

  /** Sa pluie d'encre frappe le toit autour d'elle. */
  private pleuvoir(combat: CombatDeBoss, oeil: THREE.PerspectiveCamera, dt: number): void {
    if (!combat.orage) return
    for (this.pluie += dt; this.pluie > 0.09; this.pluie -= 0.09) {
      const n = ++this.tirage
      const loin = 2 + (n * 7.31) % 11
      const angle = n * 2.399
      const ou = new THREE.Vector3(oeil.position.x + Math.sin(angle) * loin, this.sol, oeil.position.z + Math.cos(angle) * loin)
      this.effets.signal('gouttes', { ou: ou.setY(this.sol + 0.05), vers: HAUT, force: 0.5, nombre: 6 })
    }
  }

  /** Sa voiture partie en vol n'est plus là : elle s'est écrasée, sur le sol ou sur lui. */
  private suivreLaVoiture({ voiture }: CombatDeBoss): void {
    const avant = this.voiture
    this.voiture = voiture
    if (!avant || voiture === avant || avant.etat === 'levee') return
    const ou = new THREE.Vector3(avant.ou.x, this.sol, avant.ou.z)
    this.effets.signal('mare', { ou, force: 2.2, nombre: 5 })
    this.effets.signal('gouttes', { ou, vers: HAUT, force: 1.8, nombre: 30 })
    this.effets.signal('pieux', { ou })
    this.effets.signal('eclair', { ou: new THREE.Vector3(avant.ou.x, avant.ou.y + 0.6, avant.ou.z), vers: HAUT, force: 2.6 })
    this.effets.signal('bruit', { son: { nom: 'lâché', plein: true, coup: 'Lame geyser' } })
    this.outils.secouer(0.9)
  }

  /** Le bras qui balaie sème de l'encre à son bout. */
  private gicler({ dangers, bras }: CombatDeBoss, dt: number): void {
    if ((this.giclee -= dt) > 0 || !bras || !dangers.some((danger) => danger.genre === 'arc' && front(danger) > 0)) return
    this.giclee = UNE_GICLEE
    for (const vers of bras.vers) if (vers) this.effets.signal('gouttes', { ou: new THREE.Vector3(vers.x, vers.y, vers.z), vers: HAUT, force: 0.6, nombre: 6 })
  }

  fermer(): void {
    for (const { effets } of this.doubles) effets.fermer()
    this.effets.fermer()
    this.outils.loge.fermer()
  }

  /** Sa pose à cette image. */
  private moment(sursaut: number, lui: VueDeMannequin, dt: number): { anim: string; place: number } {
    let anim = lui.geste || 'Repos'
    let place = lui.placeDuGeste
    if (sursaut > 0 && lui.etat !== 'attaque') {
      anim = 'Encaisse'
      place = borner(1 - sursaut / SURSAUT, 0, 0.7)
    } else if (EN_BOUCLE.includes(anim)) {
      const { duree, vitesse } = this.acteur.allure(anim)
      // Ses pieds vont à l'allure de ses pas.
      const allure = vitesse > 0 ? Math.hypot(lui.avance, lui.cote) / vitesse : 1
      this.phase = (this.phase + (dt * allure) / duree) % 1
      place = this.phase
    }
    const corps = this.acteur.figurant.corps
    // Juché, ses pieds ne cherchent pas le sol.
    const juche = lui.y > this.sol + 0.3
    corps.place.position.set(lui.x, lui.y, lui.z)
    corps.place.rotation.y = lui.cap
    const fondu = this.geste === '' ? 0 : FONDU
    this.geste = anim
    this.acteur.jouer({ anim, place, fondu }, null, null, dt, anim === 'Lame ruee' || juche ? null : lui.y)
    return { anim, place }
  }

  /** Il entre dans le sol, ou en ressort : une gerbe d'encre. Entre les deux, sa traînée dit par où il passe. */
  private seFondre(fondu: boolean, lui: VueDeMannequin): void {
    const ou = new THREE.Vector3(lui.x, this.sol, lui.z)
    if (fondu !== this.fondu) {
      this.fondu = fondu
      this.effets.signal('mare', { ou, force: 1.6, nombre: 4 })
      this.effets.signal('gouttes', { ou, vers: HAUT, force: 1.4, nombre: 24 })
      this.acteur.visible = !fondu
      this.trace.copy(ou)
      return
    }
    if (!fondu || ou.distanceTo(this.trace) < UNE_FLAQUE) return
    this.trace.copy(ou)
    this.effets.signal('mare', { ou, force: 1.05, nombre: 3 })
    this.effets.signal('gouttes', { ou, vers: HAUT, force: 0.7, nombre: 9 })
  }

  /** Il s'en va : son encre jaillit en pieux autour de lui, et se referme. */
  private partir(depuis: number, lui: VueDeMannequin): void {
    if (depuis >= AVALE && !this.avalee) {
      this.avalee = true
      this.effets.signal('pieux', { ou: new THREE.Vector3(lui.x, lui.y, lui.z) })
      this.effets.signal('eclair', { ou: new THREE.Vector3(lui.x, lui.y + 1, lui.z), vers: HAUT, force: 2.4 })
      this.outils.secouer(0.6)
    }
    if (depuis >= DISPARU) this.cacher()
  }

  private jouer(combat: CombatDeBoss, lui: VueDeMannequin, dt: number): void {
    for (const danger of combat.dangers) {
      if (danger === combat.cercleDeLaVoiture) continue
      if (this.suivies.some((suivie) => suivie.danger === danger)) continue
      const enCroissant = danger.genre === 'vague' || danger.genre === 'ruee'
      const libre = this.croissants.find((croissant) => !this.suivies.some((suivie) => suivie.croissant === croissant))
      this.suivies.push({ danger, croissant: enCroissant ? (libre ?? this.croissants[0]!) : null, rangees: [], partie: false, close: false })
    }
    this.suivies = this.suivies.filter((suivie) => {
      const { danger } = suivie
      const vivante = combat.dangers.includes(danger)
      const fait = front(danger)
      if (!suivie.partie && vivante && fait >= 0) this.lancer(suivie, lui)
      if (!suivie.partie) return vivante
      const { croissant, rangees } = suivie
      if (croissant) {
        if (vivante && fait <= danger.long) croissant.avancer(fait, dt)
        else croissant.effacer()
        return vivante
      }
      // Finie entre deux images, le bout n'a pas encore crevé le sol : une dernière fois jusque-là.
      const jusque = vivante ? fait : !suivie.close && front(danger) > danger.long ? danger.long : null
      suivie.close ||= !vivante
      for (const rangee of rangees) rangee.avancer(jusque, () => danger.y, dt)
      return vivante || rangees.some((rangee) => rangee.onde !== null)
    })
  }

  /** Sa grosse attaque part. */
  private lancer(suivie: Suivie, lui: VueDeMannequin): void {
    suivie.partie = true
    const { genre, x, y, z, dx, dz, long, large } = suivie.danger
    const semer = (ax: number, az: number, travers: number, taille = GRANDS_PIEUX) => {
      for (let de = 0; de < long; de += RANGEE) {
        const rangee = this.rangees.find((libre) => libre.onde === null && !this.suivies.some((autre) => autre.rangees.includes(libre)))
        if (!rangee) break
        rangee.partir({ x, y, z, dx: ax, dz: az, large: travers, fait: Math.max(0.6, de), loin: Math.min(long, de + RANGEE), pleine: true, taille })
        suivie.rangees.push(rangee)
      }
    }
    // Ses bras, eux, sont déjà à l'image : il ne reste que le claquement.
    if (genre === 'arc' || genre === 'javelot' || genre === 'saisie') {
      this.effets.signal('bruit', { son: { nom: 'lâché', plein: true, coup: BRUITS[genre] } })
      this.outils.secouer(genre === 'arc' ? 0.6 : 0.35)
      return
    }
    if (genre === 'cercle' && suivie.danger.surgit) {
      const ou = new THREE.Vector3(x, y, z)
      this.surgis[this.prochainSurgi++ % this.surgis.length]!.jaillir(ou)
      this.effets.signal('mare', { ou, force: 0.8, nombre: 2 })
      this.effets.signal('bruit', { son: { nom: 'lâché', plein: true, coup: 'Fouette' } })
      this.outils.secouer(0.35)
      return
    }
    if (genre === 'cercle') {
      const petit = long < PETIT
      const rayons = petit ? PETITS_RAYONS : RAYONS
      // D'un petit au suivant, ils ne sortent pas tous du même côté.
      const tourne = petit ? this.prochainBouquet * 0.4 : 0
      for (let i = 0; i < rayons; i++) semer(Math.sin((i / rayons) * 2 * Math.PI + tourne), Math.cos((i / rayons) * 2 * Math.PI + tourne), petit ? 1.2 : 1.6, petit ? PETITS_PIEUX : GRANDS_PIEUX)
      if (petit) this.bouquets[this.prochainBouquet++ % this.bouquets.length]!.enBouquet(new THREE.Vector3(x, y, z))
      this.effets.signal('mare', { ou: new THREE.Vector3(x, y, z), force: petit ? 0.7 : 1.6, nombre: petit ? 2 : 3 })
      this.effets.signal('bruit', { son: { nom: 'lâché', plein: true, coup: 'Lame geyser' } })
      this.outils.secouer(petit ? 0.35 : 0.7)
      return
    }
    if (genre === 'pieux') {
      semer(dx, dz, large)
      this.effets.signal('mare', { ou: new THREE.Vector3(lui.x + dx * 0.8, y, lui.z + dz * 0.8), force: 1.1, nombre: 3 })
      this.outils.secouer(0.5)
    } else {
      // Sa ruée laisse sa trace d'encre derrière lui.
      if (genre === 'ruee') this.effets.signal('glisse', { force: long / suivie.danger.vite + 0.1 })
      // La ruée n'a pas de croissant qui part : c'est lui, sa lame devant.
      suivie.croissant!.partir({ x, y: genre === 'ruee' ? y - 0.25 : y, z, dx, dz, large: large * 0.56, loin: long, pleine: true } as Onde)
      this.outils.secouer(genre === 'ruee' ? 0.65 : 0.4)
    }
    const coup = genre === 'pieux' ? 'Lame geyser' : 'Lame croissant'
    this.effets.signal('bruit', { son: { nom: 'lâché', plein: true, coup } })
    this.effets.signal('eclair', { ou: new THREE.Vector3(lui.x + dx, lui.y + 0.9, lui.z + dz), vers: HAUT, force: 1.2 })
  }
}
